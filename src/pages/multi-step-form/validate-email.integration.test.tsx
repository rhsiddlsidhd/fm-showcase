import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MultiStepForm } from "./ui/MultiStepForm";

const emailError = "Please enter a valid email address";

const submitInvalidEmail = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByRole("textbox", { name: "Name" }), "Vanessa");
  await user.type(
    screen.getByRole("textbox", { name: "Email Address" }),
    "vanessa@",
  );
  await user.type(
    screen.getByRole("textbox", { name: "Phone Number" }),
    "+1 234 567 890",
  );
  await user.click(screen.getByRole("button", { name: "Next Step" }));
};

describe("이메일 주소 형식", () => {
  it("이메일 형식이 잘못되면 개인 정보 단계에 머물고 이메일 오류를 표시한다", async () => {
    const user = userEvent.setup();
    render(<MultiStepForm />);

    await submitInvalidEmail(user);

    expect(
      screen.getByRole("heading", { name: "Personal info" }),
    ).toBeVisible();
    expect(screen.getByText(emailError)).toBeVisible();
    expect(
      screen.getByRole("textbox", { name: "Email Address" }),
    ).toHaveAccessibleDescription(emailError);
  });

  it("이메일 주소를 올바른 형식으로 고치면 오류가 사라지고 요금제 선택 단계로 진행한다", async () => {
    const user = userEvent.setup();
    render(<MultiStepForm />);
    await submitInvalidEmail(user);
    expect(screen.getByText(emailError)).toBeVisible();

    const email = screen.getByRole("textbox", { name: "Email Address" });
    await user.clear(email);
    await user.type(email, "vanessa@example.com");
    await user.click(screen.getByRole("button", { name: "Next Step" }));

    expect(screen.queryByText(emailError)).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Select your plan" }),
    ).toBeVisible();
  });
});
