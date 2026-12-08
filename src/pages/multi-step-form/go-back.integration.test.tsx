import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { MultiStepForm } from "./ui/MultiStepForm";

it("요약부터 Go Back을 누를 때마다 바로 이전 단계가 표시된다", async () => {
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
  await user.click(screen.getByRole("button", { name: "Next Step" }));
  expect(screen.getByRole("heading", { name: "Finishing up" })).toBeVisible();

  for (const heading of ["Pick add-ons", "Select your plan", "Personal info"]) {
    await user.click(screen.getByRole("button", { name: "Go Back" }));

    expect(screen.getByRole("heading", { name: heading })).toBeVisible();
  }
});
