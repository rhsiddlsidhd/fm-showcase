import { describe, expect, it } from "vitest";
import { calculateTotal } from "./total";

describe("요약 총액", () => {
  it("Arcade와 부가 서비스 두 개를 월간으로 선택하면 총액은 12달러다", () => {
    const total = calculateTotal({
      planId: "arcade",
      billingCycle: "monthly",
      addOnIds: ["online-service", "larger-storage"],
    });

    expect(total).toBe(12);
  });

  it("Arcade와 부가 서비스 두 개를 연간으로 선택하면 총액은 120달러다", () => {
    const total = calculateTotal({
      planId: "arcade",
      billingCycle: "yearly",
      addOnIds: ["online-service", "larger-storage"],
    });

    expect(total).toBe(120);
  });

  it("Pro의 월간 요금제만 선택하면 총액은 15달러다", () => {
    const total = calculateTotal({
      planId: "pro",
      billingCycle: "monthly",
      addOnIds: [],
    });

    expect(total).toBe(15);
  });
});
