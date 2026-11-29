import { describe, expect, it } from "vitest";
import {
  BUDGET_BYTES,
  initialChunksByRoute,
  overBudget,
  type Manifest,
} from "./budget.ts";

// Vite manifest 형태는 https://vite.dev/guide/backend-integration 기준이다.
// 키는 소스 경로나 공유 청크 이름이고, imports는 정적 import, dynamicImports는 지연 import다.

describe("initialChunksByRoute", () => {
  it("라우트 분할이 없으면 모든 라우트가 진입 청크와 그 정적 import를 함께 받는다", () => {
    const manifest: Manifest = {
      "index.html": {
        file: "assets/index.js",
        isEntry: true,
        imports: ["_vendor.js"],
      },
      "_vendor.js": { file: "assets/vendor.js" },
    };

    expect(initialChunksByRoute(manifest)).toEqual([
      { route: "모든 라우트", files: ["assets/index.js", "assets/vendor.js"] },
    ]);
  });

  it("페이지가 지연 import면 라우트마다 진입 청크와 그 페이지 청크를 받고 다른 페이지 청크는 받지 않는다", () => {
    const manifest: Manifest = {
      "index.html": {
        file: "assets/index.js",
        isEntry: true,
        imports: ["_react.js"],
        dynamicImports: [
          "src/pages/showcase/index.tsx",
          "src/pages/weather-app/index.tsx",
        ],
      },
      "_react.js": { file: "assets/react.js" },
      "src/pages/showcase/index.tsx": {
        file: "assets/showcase.js",
        isDynamicEntry: true,
        imports: ["_react.js", "_motion.js"],
      },
      "src/pages/weather-app/index.tsx": {
        file: "assets/weather-app.js",
        isDynamicEntry: true,
        imports: ["_motion.js"],
      },
      "_motion.js": { file: "assets/motion.js" },
    };

    expect(initialChunksByRoute(manifest)).toEqual([
      {
        route: "showcase",
        files: [
          "assets/index.js",
          "assets/react.js",
          "assets/showcase.js",
          "assets/motion.js",
        ],
      },
      {
        route: "weather-app",
        files: [
          "assets/index.js",
          "assets/react.js",
          "assets/weather-app.js",
          "assets/motion.js",
        ],
      },
    ]);
  });

  it("정적 import가 서로를 가리켜도 같은 청크를 한 번만 센다", () => {
    const manifest: Manifest = {
      "index.html": {
        file: "assets/index.js",
        isEntry: true,
        imports: ["_a.js"],
      },
      "_a.js": { file: "assets/a.js", imports: ["_b.js"] },
      "_b.js": { file: "assets/b.js", imports: ["_a.js"] },
    };

    expect(initialChunksByRoute(manifest)[0]!.files).toEqual([
      "assets/index.js",
      "assets/a.js",
      "assets/b.js",
    ]);
  });
});

describe("overBudget", () => {
  it("예산은 압축 365 KiB다", () => {
    expect(BUDGET_BYTES).toBe(365 * 1024);
  });

  it("압축 크기 합이 예산을 넘는 라우트만 돌려준다", () => {
    const sizes = [
      { route: "showcase", gzipBytes: BUDGET_BYTES },
      { route: "weather-app", gzipBytes: BUDGET_BYTES + 1 },
    ];

    expect(overBudget(sizes)).toEqual([
      { route: "weather-app", gzipBytes: BUDGET_BYTES + 1 },
    ]);
  });
});
