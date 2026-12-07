import { validateCommitMessage } from "../../../.githooks/message.ts";

// GitHub 설정(merge_commit_title=PR_TITLE)이 만드는 merge commit 제목을 로컬 commit-msg 훅과 같은 규칙으로 검사한다.
export function validateMergeTitle(
  title: string,
  number: number,
): string | null {
  return validateCommitMessage(`${title} (#${number})`);
}
