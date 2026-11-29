// 사용법: node .github/scripts/bundle-size/index.ts <manifest를 포함해 빌드한 디렉토리>
// 라우트마다 처음 받는 JS의 압축 크기를 출력하고, 예산을 넘는 라우트가 있으면 실패한다.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import {
  BUDGET_BYTES,
  initialChunksByRoute,
  overBudget,
  type Manifest,
} from "./budget.ts";

const outDir = process.argv[2];
if (!outDir) {
  console.error("빌드 디렉토리를 인자로 넘긴다");
  process.exit(1);
}

const manifest = JSON.parse(
  readFileSync(join(outDir, ".vite", "manifest.json"), "utf8"),
) as Manifest;

const kib = (bytes: number) => `${(bytes / 1024).toFixed(1)} KiB`;

const sizes = initialChunksByRoute(manifest).map(({ route, files }) => ({
  route,
  gzipBytes: files
    .filter((file) => file.endsWith(".js"))
    .reduce(
      (sum, file) => sum + gzipSync(readFileSync(join(outDir, file))).length,
      0,
    ),
}));

for (const { route, gzipBytes } of sizes) {
  console.log(`${route}: ${kib(gzipBytes)} / ${kib(BUDGET_BYTES)}`);
}

const over = overBudget(sizes);
if (over.length > 0) {
  console.error(
    `초기 JS 예산 초과: ${over.map(({ route }) => route).join(", ")}`,
  );
  process.exit(1);
}
