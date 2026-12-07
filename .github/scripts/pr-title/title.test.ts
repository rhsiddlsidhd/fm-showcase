import { describe, expect, it } from "vitest";
import { validateMergeTitle } from "./title.ts";

describe("PR 제목으로 만들어질 merge commit 제목 검사", () => {
  it("커밋 메시지 규칙에 맞는 제목이면 통과한다", () => {
    expect(validateMergeTitle("ci: check pr titles", 275)).toBeNull();
  });

  it("한국어 제목이면 실패한다", () => {
    expect(validateMergeTitle("ci: PR 제목을 검사한다", 275)).toMatch(/영어/);
  });

  it("규칙에 없는 접두사면 실패한다", () => {
    expect(validateMergeTitle("update: check pr titles", 275)).toMatch(/형식/);
  });

  it("제목만으로는 72자 이하여도 PR 번호 꼬리를 붙여 넘으면 실패한다", () => {
    const title = `ci: ${"a".repeat(64)}`;
    expect(title.length).toBeLessThanOrEqual(72);
    expect(validateMergeTitle(title, 275)).toMatch(/72자/);
  });
});
