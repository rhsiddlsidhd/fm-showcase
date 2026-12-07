import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";
import { stubPrefersReducedMotion } from "./match-media";

// findBy*·waitFor의 기본 대기(1초)는 여러 파일을 병렬로 돌릴 때 파일의 첫 렌더나 앱의 재시도 지연에
// 다 쓰여 간헐적으로 실패한다. 테스트 하나의 제한 시간(vite.config.ts의 testTimeout)과 같은 이유로 늘린다.
configure({ asyncUtilTimeout: 5000 });

beforeEach(() => {
  stubPrefersReducedMotion(false);
});

afterEach(() => {
  if (typeof localStorage !== "undefined") localStorage.clear();
  if (typeof sessionStorage !== "undefined") sessionStorage.clear();
});
