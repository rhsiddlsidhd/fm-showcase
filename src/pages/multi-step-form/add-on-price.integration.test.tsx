import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MultiStepForm } from "./ui/MultiStepForm";

const monthlyPrices = [
  "Online service",
  "+$1/mo",
  "Larger storage",
  "+$2/mo",
  "Customizable profile",
  "+$2/mo",
];

const yearlyPrices = [
  "Online service",
  "+$10/yr",
  "Larger storage",
  "+$20/yr",
  "Customizable profile",
  "+$20/yr",
];

const selectArcade = async () => {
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
  return user;
};

const expectAddOnPrices = (expectedText: string[]) => {
  expect(screen.getByRole("heading", { name: "Pick add-ons" })).toBeVisible();
  const items = screen.getAllByText(
    /^(Online service|Larger storage|Customizable profile|\+\$\d+\/(?:mo|yr))$/,
  );

  expect(items.map((item) => item.textContent)).toEqual(expectedText);
  for (const item of items) {
    expect(item).toBeVisible();
  }
};

describe("부가 서비스 가격", () => {
  it("월간에서 연간으로 바꾸고 돌아오면 부가 서비스 세 항목에 연간 가격이 표시된다", async () => {
    const user = await selectArcade();
    await user.click(screen.getByRole("button", { name: "Next Step" }));
    expectAddOnPrices(monthlyPrices);

    await user.click(screen.getByRole("button", { name: "Go Back" }));
    await user.click(screen.getByRole("switch"));
    await user.click(screen.getByRole("button", { name: "Next Step" }));

    expectAddOnPrices(yearlyPrices);
  });

  it("연간에서 월간으로 바꾸고 돌아오면 부가 서비스 세 항목에 월간 가격이 표시된다", async () => {
    const user = await selectArcade();
    await user.click(screen.getByRole("switch"));
    await user.click(screen.getByRole("button", { name: "Next Step" }));
    expectAddOnPrices(yearlyPrices);

    await user.click(screen.getByRole("button", { name: "Go Back" }));
    await user.click(screen.getByRole("switch"));
    await user.click(screen.getByRole("button", { name: "Next Step" }));

    expectAddOnPrices(monthlyPrices);
  });
});
