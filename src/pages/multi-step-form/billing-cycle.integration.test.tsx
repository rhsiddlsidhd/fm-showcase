import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MultiStepForm } from "./ui/MultiStepForm";

const monthlyPlanText = [
  "Arcade",
  "$9/mo",
  "Advanced",
  "$12/mo",
  "Pro",
  "$15/mo",
];

const openPlanStep = async () => {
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
  return user;
};

const expectPlanText = (expectedText: string[]) => {
  const plans = within(screen.getByRole("radiogroup"));
  const cardText = plans.getAllByText(
    /^(Arcade|Advanced|Pro|\$\d+\/(?:mo|yr)|2 months free)$/,
  );

  expect(cardText.map((element) => element.textContent)).toEqual(expectedText);
  for (const element of cardText) {
    expect(element).toBeVisible();
  }
};

describe("결제 주기", () => {
  it("요금제 단계에 처음 들어오면 월간 가격을 표시하고 무료 기간 안내를 숨긴다", async () => {
    await openPlanStep();

    expect(screen.getByRole("switch")).not.toBeChecked();
    expectPlanText(monthlyPlanText);
  });

  it("연간으로 바꾸면 각 카드에 연간 가격과 두 달 무료 안내가 표시된다", async () => {
    const user = await openPlanStep();

    await user.click(screen.getByRole("switch"));

    expect(screen.getByRole("switch")).toBeChecked();
    expectPlanText([
      "Arcade",
      "$90/yr",
      "2 months free",
      "Advanced",
      "$120/yr",
      "2 months free",
      "Pro",
      "$150/yr",
      "2 months free",
    ]);
  });

  it("연간에서 월간으로 돌아오면 월간 가격이 다시 표시되고 무료 안내는 사라지며 요금제 선택은 유지된다", async () => {
    const user = await openPlanStep();
    await user.click(screen.getByRole("radio", { name: /Advanced/ }));
    await user.click(screen.getByRole("switch"));
    expect(screen.getByRole("switch")).toBeChecked();
    expect(screen.getByRole("radio", { name: /Advanced/ })).toBeChecked();

    await user.click(screen.getByRole("switch"));

    expect(screen.getByRole("switch")).not.toBeChecked();
    expectPlanText(monthlyPlanText);
    expect(screen.getByRole("radio", { name: /Advanced/ })).toBeChecked();
  });
});
