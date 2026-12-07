import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";
import { swapShowcaseRegistry } from "./vite/swap-showcase-registry.ts";
import { vercelFunctionsDev } from "./vite/vercel-functions-dev.ts";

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
    vercelFunctionsDev(),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  preview: { headers: deployedHeaders },
  test: {
    // 테스트 정책은 app에만 적용한다. devtools는 앱 밖에서 개발을 돕는 코드다(docs/testing/test-policy.md#적용-범위).
    // E2E는 Playwright가 실행하므로 어느 프로젝트에도 넣지 않는다.
    projects: [
      {
        extends: true,
        test: {
          name: "app",
          include: ["src/**/*.test.{ts,tsx}", "server/**/*.test.ts"],
          environment: "jsdom",
          setupFiles: ["./src/shared/test/setup.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "devtools",
          include: [
            ".githooks/**/*.test.ts",
            ".github/scripts/**/*.test.ts",
            "vite/**/*.test.ts",
          ],
          environment: "node",
        },
      },
    ],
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
  },
}));
