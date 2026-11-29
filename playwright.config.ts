import { defineConfig, devices } from "@playwright/test";

// E2E는 빌드된 앱을 검증한다 (docs/testing/test-boundaries.md#e2e-경계).
// production은 운영 등록 목록 그대로, fixture는 mode e2e 빌드의 가상 데이터로 본다.
const engines = [
  { engine: "chromium", device: "Desktop Chrome" },
  { engine: "firefox", device: "Desktop Firefox" },
  { engine: "webkit", device: "Desktop Safari" },
] as const;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    trace: "on-first-retry",
  },
  // 지원 브라우저(adr/0010-browser-support-vite-baseline-widely-available.md)의 세 엔진에서 모두 돌린다.
  projects: engines.flatMap(({ engine, device }) => [
    {
      name: `${engine}-production`,
      testMatch: "**/showcase.production.spec.ts",
      use: { ...devices[device], baseURL: "http://localhost:4173" },
    },
    {
      name: `${engine}-fixture`,
      testMatch: "**/showcase.fixture.spec.ts",
      use: { ...devices[device], baseURL: "http://localhost:4174" },
    },
    {
      // 챌린지 페이지는 운영 빌드에 그대로 있다. 외부 API는 스펙에서 경로 가로채기로 대역 처리한다.
      // 쇼케이스 스펙을 뺀 모든 스펙을 실행해, 새 챌린지 스펙이 등록 없이도 빠지지 않게 한다.
      // 파일 이름이 .chromium.spec.ts면 Chromium 전용 기능을 검증하므로 다른 엔진에서는 돌리지 않는다.
      name: `${engine}-challenges`,
      testIgnore: [
        /showcase.(production|fixture).spec.ts$/,
        ...(engine === "chromium" ? [] : [/.chromium.spec.ts$/]),
      ],
      use: { ...devices[device], baseURL: "http://localhost:4173" },
    },
  ]),
  webServer: [
    {
      command: "npm run build && npm run preview -- --port 4173 --strictPort",
      url: "http://localhost:4173",
      reuseExistingServer: false,
    },
    {
      command:
        "npx vite build --mode e2e --outDir dist-e2e && npx vite preview --mode e2e --outDir dist-e2e --port 4174 --strictPort",
      url: "http://localhost:4174",
      reuseExistingServer: false,
    },
  ],
});
