import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { MultiStepForm } from "./ui/MultiStepForm";

it("요금제를 고르지 않고 진행하면 요금제 단계에 머물고 카드 목록 위에 오류가 표시된다", async () => {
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

  expect(
    screen.queryByRole("radio", { checked: true }),
  ).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Next Step" }));

  expect(
    screen.getByRole("heading", { name: "Select your plan" }),
  ).toBeVisible();
  const error = screen.getByText("Please select a plan");
  const firstPlan = screen.getByRole("radio", { name: /Arcade/ });
  expect(error).toBeVisible();
  expect(firstPlan).toBeVisible();
  expect(
    error.compareDocumentPosition(firstPlan) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

it("요금제 오류가 난 뒤 개인 정보 단계로 돌아갔다가 다시 오면 진행하기 전에는 오류가 보이지 않는다", async () => {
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
  await user.click(screen.getByRole("button", { name: "Next Step" }));
  expect(screen.getByText("Please select a plan")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Go Back" }));
  await user.click(screen.getByRole("button", { name: "Next Step" }));

  expect(
    screen.getByRole("heading", { name: "Select your plan" }),
  ).toBeVisible();
  expect(screen.queryByText("Please select a plan")).not.toBeInTheDocument();
});

it("요금제를 고르지 않은 채 다시 진행하면 같은 문구와 연결을 유지한 채 오류를 새로 알린다", async () => {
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
  await user.click(screen.getByRole("button", { name: "Next Step" }));
  const firstError = screen.getByRole("alert");

  await user.click(screen.getByRole("button", { name: "Next Step" }));

  const plans = screen.getByRole("radiogroup", { name: "Select your plan" });
  const error = screen.getByRole("alert");
  expect(error).not.toBe(firstError);
  expect(error).toHaveTextContent("Please select a plan");
  expect(error).toBeVisible();
  expect(error.id).toBe(firstError.id);
  expect(plans).toHaveAttribute("aria-invalid", "true");
  expect(plans.getAttribute("aria-describedby")?.split(/\s+/)).toContain(
    error.id,
  );
});
