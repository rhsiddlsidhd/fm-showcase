import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { MultiStepForm } from "./ui/MultiStepForm";

it("월간 Arcade와 두 부가 서비스를 선택하면 요약에 월 12달러가 표시된다", async () => {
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
  await user.click(screen.getByRole("checkbox", { name: /Larger storage/ }));

  await user.click(screen.getByRole("button", { name: "Next Step" }));

  expect(screen.getByRole("heading", { name: "Finishing up" })).toBeVisible();
  expect(screen.getByText("Total (per month)")).toBeVisible();
  expect(screen.getByText("+$12/mo")).toBeVisible();
});
