import { fileURLToPath } from "node:url";
import { normalizePath, type Plugin } from "vite";

// Vite가 해석한 id는 슬래시 경로라, Windows의 역슬래시 경로와 맞추려고 정규화한다.
const registryPath = normalizePath(
  fileURLToPath(
    new URL("../src/pages/showcase/model/challenges.ts", import.meta.url),
  ),
);
const fixtureRegistryPath = fileURLToPath(
  new URL("../e2e/fixtures/showcase-registry.ts", import.meta.url),
);

// E2E 전용 빌드(mode e2e)에서만 운영 등록 목록을 가상 데이터로 바꾼다.
// 페이지는 같은 슬라이스 안이라 상대 경로로 가져오므로,
// import 문자열이 아니라 해석된 파일 경로로 맞춘다.
export const swapShowcaseRegistry = (): Plugin => ({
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
