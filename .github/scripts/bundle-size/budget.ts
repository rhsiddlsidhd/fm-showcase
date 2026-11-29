// 라우트마다 처음 받는 JS를 Vite manifest에서 구하고, 압축 크기 예산과 비교한다.
// 예산의 근거는 adr/0012-performance-budget-initial-js-365kib.md에 있다.

export const BUDGET_BYTES = 365 * 1024;

type ManifestChunk = {
  file: string;
  isEntry?: boolean;
  isDynamicEntry?: boolean;
  imports?: string[];
  dynamicImports?: string[];
};

export type Manifest = Record<string, ManifestChunk>;

export type RouteChunks = { route: string; files: string[] };

export type RouteSize = { route: string; gzipBytes: number };

// 페이지 슬라이스의 public API. 라우트가 지연 import하면 이 키가 지연 진입점이 된다.
const PAGE_ENTRY = /^src\/pages\/([^/]+)\/index\.tsx$/;

// 키에서 정적 import를 따라가며 닿는 청크 파일을 처음 만난 순서대로 모은다.
const collect = (
  manifest: Manifest,
  key: string,
  seen: Set<string>,
  files: string[],
) => {
  const chunk = manifest[key];
  if (seen.has(key) || !chunk) return;
  seen.add(key);
  if (!files.includes(chunk.file)) files.push(chunk.file);
  for (const imported of chunk.imports ?? []) {
    collect(manifest, imported, seen, files);
  }
};

const filesOf = (manifest: Manifest, keys: string[]) => {
  const seen = new Set<string>();
  const files: string[] = [];
  for (const key of keys) collect(manifest, key, seen, files);
  return files;
};

export const initialChunksByRoute = (manifest: Manifest): RouteChunks[] => {
  const chunks = Object.entries(manifest);
  const entry = chunks.find(([, chunk]) => chunk.isEntry)?.[0];
  if (!entry) throw new Error("manifest에 진입 청크가 없다");
  const pages = chunks.flatMap(([key, chunk]) => {
    const route = chunk.isDynamicEntry ? PAGE_ENTRY.exec(key)?.[1] : undefined;
    return route ? [{ key, route }] : [];
  });
  if (pages.length === 0) {
    return [{ route: "모든 라우트", files: filesOf(manifest, [entry]) }];
  }
  return pages.map(({ key, route }) => ({
    route,
    files: filesOf(manifest, [entry, key]),
  }));
};

export const overBudget = (sizes: RouteSize[]) =>
  sizes.filter(({ gzipBytes }) => gzipBytes > BUDGET_BYTES);
