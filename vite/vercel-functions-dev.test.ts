// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { vercelFunctionsDev } from "./vercel-functions-dev.ts";

// 배포처럼 루트 api/에 fetch 핸들러 파일을 둔 프로젝트를 임시 디렉토리에 만든다.
// 파일 수정 반영을 확인하려고 저장소 밖에 만든다.
const ECHO = `export default {
  async fetch(request) {
    const url = new URL(request.url);
    return Response.json(
      {
        method: request.method,
        path: url.pathname,
        query: url.searchParams.get("q"),
        contentType: request.headers.get("content-type"),
        body: await request.text(),
        fromFile: process.env.FIXTURE_FROM_FILE ?? null,
        preset: process.env.FIXTURE_PRESET ?? null,
      },
      { status: 201, headers: { "x-echo": "yes" } },
    );
  },
};
`;
const THROW = `export default {
  fetch() {
    throw new Error("function failed with secret detail");
  },
};
`;
const NOT_A_FUNCTION = `export default {
  fetch() {
    return new Response("must not run");
  },
};
`;
const versionSource = (version: string) => `export default {
  fetch() {
    return new Response("${version}");
  },
};
`;

let root: string;
let server: ViteDevServer;
let origin: string;

const startServer = async (mode: string) => {
  const viteServer = await createServer({
    root,
    mode,
    configFile: false,
    logLevel: "silent",
    plugins: [vercelFunctionsDev()],
    server: { port: 0, strictPort: false },
  });
  await viteServer.listen();
  const { port } = viteServer.httpServer?.address() as AddressInfo;
  return { viteServer, origin: `http://localhost:${port}` };
};

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "vercel-functions-dev-"));
  mkdirSync(path.join(root, "api", "nested"), { recursive: true });
  writeFileSync(
    path.join(root, "index.html"),
    "<!doctype html><title>app</title>",
  );
  writeFileSync(path.join(root, "api", "echo.ts"), ECHO);
  writeFileSync(path.join(root, "api", "throws.ts"), THROW);
  writeFileSync(path.join(root, "api", "version.ts"), versionSource("v1"));
  writeFileSync(path.join(root, "api", "echo.test.ts"), NOT_A_FUNCTION);
  writeFileSync(path.join(root, "api", "nested", "echo.ts"), NOT_A_FUNCTION);
  writeFileSync(
    path.join(root, ".env.local"),
    "FIXTURE_FROM_FILE=from-env-local\nFIXTURE_PRESET=from-env-local\n",
  );
  process.env.FIXTURE_PRESET = "from-shell";
  ({ viteServer: server, origin } = await startServer("development"));
});

afterAll(async () => {
  await server?.close();
  delete process.env.FIXTURE_FROM_FILE;
  delete process.env.FIXTURE_PRESET;
  rmSync(root, { recursive: true, force: true });
});

describe("개발 서버의 /api/<이름> 요청", () => {
  it("api/<이름>.ts의 fetch 핸들러가 메서드·쿼리·헤더·본문을 받고, 상태·헤더·본문을 그대로 돌려준다", async () => {
    const response = await fetch(`${origin}/api/echo?q=8.8.8.8`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ hello: "world" }),
    });

    expect(response.status).toBe(201);
    expect(response.headers.get("x-echo")).toBe("yes");
    expect(await response.json()).toMatchObject({
      method: "POST",
      path: "/api/echo",
      query: "8.8.8.8",
      contentType: "application/json",
      body: '{"hello":"world"}',
    });
  });

  it(".env.local의 값을 함수가 읽고, 이미 설정된 환경 변수가 우선한다", async () => {
    const response = await fetch(`${origin}/api/echo`);

    expect(await response.json()).toMatchObject({
      fromFile: "from-env-local",
      preset: "from-shell",
    });
  });

  it("함수 파일이 없으면 빈 본문의 404를 돌려준다", async () => {
    const response = await fetch(`${origin}/api/missing`);

    expect(response.status).toBe(404);
    expect(await response.text()).toBe("");
  });

  it("이름에 점이나 하위 경로가 있으면 파일이 있어도 실행하지 않고 404를 돌려준다", async () => {
    const dotted = await fetch(`${origin}/api/echo.test`);
    const nested = await fetch(`${origin}/api/nested/echo`);

    expect(dotted.status).toBe(404);
    expect(await dotted.text()).toBe("");
    expect(nested.status).toBe(404);
    expect(await nested.text()).toBe("");
  });

  it("함수가 예외를 던지면 오류 내용 없이 빈 본문의 500을 돌려준다", async () => {
    const response = await fetch(`${origin}/api/throws`);

    expect(response.status).toBe(500);
    expect(await response.text()).toBe("");
  });

  it("함수 파일을 고치면 서버를 다시 켜지 않아도 다음 요청에 반영된다", async () => {
    expect(await (await fetch(`${origin}/api/version`)).text()).toBe("v1");

    writeFileSync(path.join(root, "api", "version.ts"), versionSource("v2"));

    await expect
      .poll(async () => (await fetch(`${origin}/api/version`)).text(), {
        timeout: 10_000,
      })
      .toBe("v2");
  });

  it("/api/ 밖의 요청은 Vite가 그대로 처리한다", async () => {
    const response = await fetch(`${origin}/`);

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("<title>app</title>");
  });
});

describe("플러그인이 켜지는 조건", () => {
  const isApplied = (command: "serve" | "build", mode: string) => {
    const { apply } = vercelFunctionsDev();
    if (typeof apply !== "function")
      throw new Error("apply must be a function");
    return apply({}, { command, mode });
  };

  it("개발 서버에서만 켜지고, 빌드와 Vitest(mode test)에서는 꺼진다", () => {
    expect(isApplied("serve", "development")).toBe(true);
    expect(isApplied("build", "production")).toBe(false);
    expect(isApplied("serve", "test")).toBe(false);
  });
});
