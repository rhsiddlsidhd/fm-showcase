import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MultiStepForm } from "./ui/MultiStepForm";

const openSummary = async (
  billingCycle: "monthly" | "yearly",
  addOns: RegExp[],
) => {
  const user = userEvent.setup();
  render(<MultiStepForm />);
  await user.type(screen.getByRole("textbox", { name: "Name" }), "Vanessa");
  await user.type(
    screen.getByRole("textbox", { name: "Email Address" }),
    "vanessa@example.com",
  );
  await user.type(
    screen.getByRole("textbox", { name: "Phone Number" }),
    "+1 234 567 890",
  );
  await user.click(screen.getByRole("button", { name: "Next Step" }));
  await user.click(screen.getByRole("radio", { name: /Arcade/ }));
  if (billingCycle === "yearly") {
    await user.click(screen.getByRole("switch"));
  }
  await user.click(screen.getByRole("button", { name: "Next Step" }));
  for (const name of addOns) {
    await user.click(screen.getByRole("checkbox", { name }));
  }
  await user.click(screen.getByRole("button", { name: "Next Step" }));

  expect(screen.getByRole("heading", { name: "Finishing up" })).toBeVisible();
};

const expectSummaryItems = (expectedText: string[]) => {
  const items = screen.getAllByText((text) => expectedText.includes(text));

  expect(items.map((item) => item.textContent)).toEqual(expectedText);
  for (const item of items) {
    expect(item).toBeVisible();
  }
};

describe("선택 요약", () => {
  it("월간 요약에 Arcade와 선택한 두 부가 서비스의 월간 가격이 표시된다", async () => {
    await openSummary("monthly", [/Online service/, /Larger storage/]);

    expectSummaryItems([
      "Arcade (Monthly)",
      "$9/mo",
      "Online service",
      "+$1/mo",
      "Larger storage",
      "+$2/mo",
    ]);
  });

  it("연간 요약에 Arcade와 선택한 두 부가 서비스의 연간 가격이 표시된다", async () => {
    await openSummary("yearly", [/Online service/, /Larger storage/]);

    expectSummaryItems([
      "Arcade (Yearly)",
      "$90/yr",
      "Online service",
      "+$10/yr",
      "Larger storage",
      "+$20/yr",
    ]);
  });

  it("Online service만 고른 경우 요약에 고르지 않은 부가 서비스는 표시되지 않는다", async () => {
    await openSummary("monthly", [/Online service/]);

    expect(screen.getByText("Online service")).toBeVisible();
    expect(screen.queryByText("Larger storage")).not.toBeInTheDocument();
    expect(screen.queryByText("Customizable profile")).not.toBeInTheDocument();
  });
});
