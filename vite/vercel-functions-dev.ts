import { existsSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { Readable } from "node:stream";
import {
  isRunnableDevEnvironment,
  loadEnv,
  type Plugin,
  type ViteDevServer,
} from "vite";

// 배포(Vercel)는 루트 api/의 파일을 함수로 실행하지만 Vite 개발 서버는 실행하지 않는다.
// 개발 서버에서도 /api/<이름> 요청을 api/<이름>.ts의 default export { fetch }로 처리한다.
// vercel dev, Nitro, MSW를 쓰지 않은 이유는 adr/0019-local-functions-vite-dev-middleware.md에 있다.

type FetchHandler = {
  fetch: (request: Request) => Response | Promise<Response>;
};

// 점과 하위 경로를 막아 api/ 밖의 파일이나 *.test.ts를 실행하지 않는다.
const FUNCTION_PATH = /^\/api\/([a-z0-9-]+)$/;

const isFetchHandler = (value: unknown): value is FetchHandler =>
  typeof value === "object" &&
  value !== null &&
  "fetch" in value &&
  typeof value.fetch === "function";

const toRequest = (req: IncomingMessage, url: URL): Request => {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    headers.set(key, Array.isArray(value) ? value.join(", ") : value);
  }
  const method = req.method ?? "GET";
  const hasBody = method !== "GET" && method !== "HEAD";
  return new Request(url, {
    method,
    headers,
    body: hasBody ? (Readable.toWeb(req) as ReadableStream) : undefined,
    // Node의 fetch는 스트림 본문에 duplex를 요구한다.
    ...(hasBody ? { duplex: "half" } : {}),
  } as RequestInit);
};

const sendResponse = async (res: ServerResponse, response: Response) => {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    if (key !== "set-cookie") res.setHeader(key, value);
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length > 0) res.setHeader("set-cookie", cookies);
  res.end(Buffer.from(await response.arrayBuffer()));
};

const handle = async (
  server: ViteDevServer,
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
) => {
  const name = FUNCTION_PATH.exec(url.pathname)?.[1];
  const file = name && path.join(server.config.root, "api", `${name}.ts`);
  if (!file || !existsSync(file)) {
    res.statusCode = 404;
    res.end();
    return;
  }

  const ssr = server.environments.ssr;
  if (!isRunnableDevEnvironment(ssr)) {
    throw new Error("The ssr environment cannot run modules.");
  }
  // runner는 파일이 바뀌면 모듈을 다시 읽으므로 서버를 다시 켜지 않아도 된다.
  const module = await ssr.runner.import<{ default?: unknown }>(file);
  if (!isFetchHandler(module.default)) {
    throw new Error(`${file} must export default { fetch }.`);
  }
  await sendResponse(res, await module.default.fetch(toRequest(req, url)));
};

export const vercelFunctionsDev = (): Plugin => ({
  name: "vercel-functions-dev",
  // Vitest도 command "serve"로 Vite를 띄우므로 mode로 구분한다.
  apply: (_, { command, mode }) => command === "serve" && mode !== "test",
  configureServer(server) {
    // Vercel처럼 함수가 모든 환경 변수를 받는다. 셸에서 이미 정한 값이 우선한다.
    // 접두사 없는 값은 process.env에만 들어가고 클라이언트 번들에는 들어가지 않는다.
    const { mode, envDir, root } = server.config;
    for (const [key, value] of Object.entries(
      loadEnv(mode, envDir === false ? root : envDir, ""),
    )) {
      process.env[key] ??= value;
    }

    server.middlewares.use((req, res, next) => {
      const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
      if (!url.pathname.startsWith("/api/")) {
        next();
        return;
      }
      handle(server, req, res, url).catch((error: unknown) => {
        // 오류 내용은 터미널에만 남기고 응답에는 넣지 않는다.
        server.config.logger.error(
          error instanceof Error
            ? (error.stack ?? error.message)
            : String(error),
        );
        if (!res.headersSent) res.statusCode = 500;
        res.end();
      });
    });
  },
});
