import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { normalizePath, type Plugin } from "vite";
import { configDefaults, defineConfig } from "vitest/config";

// Vite가 해석한 id는 슬래시 경로라, Windows의 역슬래시 경로와 맞추려고 정규화한다.
const registryPath = normalizePath(
  fileURLToPath(
    new URL("./src/pages/showcase/model/challenges.ts", import.meta.url),
  ),
);
const fixtureRegistryPath = fileURLToPath(
  new URL("./e2e/fixtures/showcase-registry.ts", import.meta.url),
);

// E2E 전용 빌드(mode e2e)에서만 운영 등록 목록을 가상 데이터로 바꾼다.
// 페이지는 같은 슬라이스 안이라 상대 경로로 가져오므로,
// import 문자열이 아니라 해석된 파일 경로로 맞춘다.
const swapShowcaseRegistry = (): Plugin => ({
  name: "e2e-showcase-registry",
  enforce: "pre",
  async resolveId(source, importer, options) {
    const resolved = await this.resolve(source, importer, {
      ...options,
      skipSelf: true,
    });
    return resolved?.id === registryPath ? fixtureRegistryPath : null;
  },
});

// 첫 화면인 쇼케이스는 지연 로드하지만, 진입 JS를 받은 뒤에야 페이지 청크를 요청하면 왕복이 하나 더 생긴다.
// 빌드한 index.html에 쇼케이스 청크와 그 정적 의존 청크의 modulepreload를 넣어 진입 JS와 함께 받게 한다.
// 코드는 진입 청크에 합치지 않으므로 다른 라우트가 처음 실행하는 JS는 늘지 않는다.
const SHOWCASE_PAGE = "src/pages/showcase/index.tsx";
const preloadShowcaseChunks = (): Plugin => ({
  name: "preload-showcase-chunks",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler(html, { bundle }) {
      if (!bundle) return html;
      const chunks = Object.values(bundle).flatMap((output) =>
        output.type === "chunk" ? [output] : [],
      );
      const page = chunks.find((chunk) =>
        normalizePath(chunk.facadeModuleId ?? "").endsWith(SHOWCASE_PAGE),
      );
      if (!page) return html;
      const files: string[] = [];
      const visit = (fileName: string) => {
        const chunk = chunks.find(
          (candidate) => candidate.fileName === fileName,
        );
        if (!chunk || chunk.isEntry || files.includes(fileName)) return;
        files.push(fileName);
        chunk.imports.forEach(visit);
      };
      visit(page.fileName);
      return {
        html,
        tags: files.map((fileName) => ({
          tag: "link",
          attrs: {
            rel: "modulepreload",
            crossorigin: true,
            href: `/${fileName}`,
          },
          injectTo: "head" as const,
        })),
      };
    },
  },
});

// 배포(Vercel)의 응답 헤더를 preview 서버에도 그대로 붙인다.
// E2E가 빌드 결과를 preview로 띄우므로, 보안 정책 때문에 화면이 깨지면 E2E가 잡는다.
type VercelConfig = {
  headers?: { source: string; headers: { key: string; value: string }[] }[];
};
const vercelConfig = JSON.parse(
  readFileSync(new URL("./vercel.json", import.meta.url), "utf8"),
) as VercelConfig;
const deployedHeaders = Object.fromEntries(
  (vercelConfig.headers ?? [])
    .filter((rule) => rule.source === "/(.*)")
    .flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])),
);

export default defineConfig(({ mode }) => ({
  plugins: [
    ...(mode === "e2e" ? [swapShowcaseRegistry()] : []),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    preloadShowcaseChunks(),
  ],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  preview: { headers: deployedHeaders },
  test: {
    environment: "jsdom",
    // E2E는 Playwright가 실행한다.
    exclude: [...configDefaults.exclude, "e2e/**"],
    // 이 경로가 바뀌면 --changed 가 관련 테스트 대신 전체를 돌린다. import 로 추적되지 않는
    // 의존이라서다. 패턴은 절대 경로와 대조하므로 **/ 로 시작한다(docs/git/hooks.md).
    forceRerunTriggers: [
      ...configDefaults.forceRerunTriggers,
      "**/.githooks/**",
      "**/public/**",
      "**/src/shared/test/fixtures/**",
      "**/package-lock.json",
    ],
    globals: true,
    // jsdom 통합 테스트는 하나에 1초 안팎이지만, 여러 파일을 병렬로 돌리면 기본값(5초)을 넘긴다.
    // 멈춘 테스트는 여전히 이 시간 안에 실패한다.
    testTimeout: 15_000,
    setupFiles: ["./src/shared/test/setup.ts"],
  },
}));
