import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { MultiStepForm } from "./ui/MultiStepForm";

it("Advanced에서 Pro로 바꾸면 Pro만 선택된다", async () => {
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

  const advanced = screen.getByRole("radio", { name: /Advanced/ });
  await user.click(advanced);
  expect(advanced).toBeChecked();

  const pro = screen.getByRole("radio", { name: /Pro/ });
  await user.click(pro);

  expect(screen.getByRole("radio", { name: /Pro/ })).toBeChecked();
  expect(screen.getByRole("radio", { name: /Advanced/ })).not.toBeChecked();
  expect(screen.getByRole("radio", { name: /Arcade/ })).not.toBeChecked();
});
