import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { MultiStepForm } from "./ui/MultiStepForm";

it("요약의 Change로 요금제와 주기를 수정하면 요약에 새 요금제와 가격이 표시된다", async () => {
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
  await user.click(screen.getByRole("button", { name: "Next Step" }));
  await user.click(screen.getByRole("checkbox", { name: /Online service/ }));
  await user.click(screen.getByRole("button", { name: "Next Step" }));
  expect(screen.getByText("Arcade (Monthly)")).toBeVisible();
  expect(screen.getByText("$9/mo")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Change" }));

  expect(
    screen.getByRole("heading", { name: "Select your plan" }),
  ).toBeVisible();
  expect(screen.getByRole("radio", { name: /Arcade/ })).toBeChecked();
  await user.click(screen.getByRole("radio", { name: /Pro/ }));
  await user.click(screen.getByRole("switch"));
  await user.click(screen.getByRole("button", { name: "Next Step" }));
  await user.click(screen.getByRole("button", { name: "Next Step" }));

  expect(screen.getByRole("heading", { name: "Finishing up" })).toBeVisible();
  expect(screen.getByText("Pro (Yearly)")).toBeVisible();
  expect(screen.getByText("$150/yr")).toBeVisible();
  expect(screen.getByText("+$10/yr")).toBeVisible();
  expect(screen.queryByText("Arcade (Monthly)")).not.toBeInTheDocument();
  expect(screen.queryByText("$9/mo")).not.toBeInTheDocument();
});
