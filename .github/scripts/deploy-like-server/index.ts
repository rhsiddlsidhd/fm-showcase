// 성능 측정(Lighthouse)에서 빌드 결과를 배포(Vercel)와 같은 전송 조건으로 응답하는 서버.
// 사용법: node .github/scripts/deploy-like-server/index.ts <빌드 디렉토리> <키 파일> <인증서 파일> [포트]
//
// vite preview는 HTTP/1.1과 gzip으로 응답하지만, 배포는 HTTP/2와 brotli로 응답한다.
// Lighthouse 시뮬레이션은 연결 수와 전송 크기로 시간을 계산하므로, 전송 조건이 다르면
// 배포보다 느린 값이 나온다. 브라우저는 HTTP/2를 TLS에서만 쓰므로 HTTPS로 연다.
import { existsSync, readFileSync, statSync } from "node:fs";
import { createSecureServer } from "node:http2";
import { extname, join, normalize } from "node:path";
import { brotliCompressSync } from "node:zlib";

const [rootArg, keyPath, certPath, portArg] = process.argv.slice(2);
if (!rootArg || !keyPath || !certPath) {
  console.error("빌드 디렉토리, 키 파일, 인증서 파일을 인자로 넘긴다");
  process.exit(1);
}
const root = normalize(rootArg);
const port = Number(portArg ?? 4180);
const lookupFixture = readFileSync(
  new URL(
    "../../../src/pages/ip-address-tracker/api/fixtures/lookup-ipv4.json",
    import.meta.url,
  ),
);

const contentTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};
// 이미 압축된 형식(woff2, webp 등)은 다시 압축하지 않는다.
const compressible = new Set([".html", ".js", ".css", ".json", ".svg"]);

// 배포의 응답 헤더를 그대로 붙인다(vite.config.ts의 preview.headers와 같은 출처).
type VercelConfig = {
  headers?: { source: string; headers: { key: string; value: string }[] }[];
};
const vercelConfig = JSON.parse(
  readFileSync(new URL("../../../vercel.json", import.meta.url), "utf8"),
) as VercelConfig;
const deployedHeaders = Object.fromEntries(
  (vercelConfig.headers ?? [])
    .filter((rule) => rule.source === "/(.*)")
    .flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])),
);

const brotliCache = new Map<string, ReturnType<typeof brotliCompressSync>>();

// 파일이 없는 경로는 index.html로 보낸다(vercel.json의 rewrites).
const resolveFile = (pathname: string) => {
  const candidate = normalize(join(root, decodeURIComponent(pathname)));
  if (
    candidate.startsWith(root) &&
    existsSync(candidate) &&
    statSync(candidate).isFile()
  ) {
    return candidate;
  }
  return join(root, "index.html");
};

createSecureServer(
  {
    key: readFileSync(keyPath),
    cert: readFileSync(certPath),
    allowHTTP1: true,
  },
  (request, response) => {
    const { pathname } = new URL(request.url, "https://localhost");
    if (pathname === "/api/ip-geolocation") {
      response
        .writeHead(200, { "content-type": "application/json" })
        .end(lookupFixture);
      return;
    }
    const file = resolveFile(pathname);
    const extension = extname(file);
    const headers: Record<string, string> = {
      ...deployedHeaders,
      "content-type": contentTypes[extension] ?? "application/octet-stream",
    };
    const acceptsBrotli = /\bbr\b/.test(
      String(request.headers["accept-encoding"] ?? ""),
    );
    const raw = readFileSync(file);
    if (!acceptsBrotli || !compressible.has(extension)) {
      response.writeHead(200, headers).end(raw);
      return;
    }
    const compressed = brotliCache.get(file) ?? brotliCompressSync(raw);
    brotliCache.set(file, compressed);
    headers["content-encoding"] = "br";
    response.writeHead(200, headers).end(compressed);
  },
).listen(port, () => {
  console.log(`deploy-like server listening on https://localhost:${port}`);
});
