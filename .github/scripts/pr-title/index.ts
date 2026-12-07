// `.github/workflows/ci.yml`의 pr-title job이 호출한다.
import { requireEnv } from "../env.ts";
import { validateMergeTitle } from "./title.ts";

const error = validateMergeTitle(
  requireEnv("PR_TITLE"),
  Number(requireEnv("PR_NUMBER")),
);
if (error !== null) {
  console.error(
    `PR 제목으로 만들어질 merge commit 제목이 규칙에 어긋난다: ${error}`,
  );
  process.exit(1);
}
