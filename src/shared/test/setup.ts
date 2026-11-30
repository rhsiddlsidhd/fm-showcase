import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach } from "vitest";
import { stubPrefersReducedMotion } from "./match-media";

beforeEach(() => {
  stubPrefersReducedMotion(false);
});

afterEach(() => {
  if (typeof localStorage !== "undefined") localStorage.clear();
  if (typeof sessionStorage !== "undefined") sessionStorage.clear();
});
