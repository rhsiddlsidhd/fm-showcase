import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MultiStepForm } from "./ui/MultiStepForm";

const requiredError = "This field is required";
const name = "Vanessa";
const email = "vanessa@example.com";

const enterNameAndEmail = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByRole("textbox", { name: "Name" }), name);
  await user.type(
    screen.getByRole("textbox", { name: "Email Address" }),
    email,
  );
};

describe("개인 정보 필수 입력", () => {
  it("세 항목이 모두 비어 있으면 개인 정보 단계에 머물고 각 입력에 필수 항목 오류를 표시한다", async () => {
    const user = userEvent.setup();
    render(<MultiStepForm />);

    await user.click(screen.getByRole("button", { name: "Next Step" }));

    expect(
      screen.getByRole("heading", { name: "Personal info" }),
    ).toBeVisible();
    for (const label of ["Name", "Email Address", "Phone Number"]) {
      expect(
        screen.getByRole("textbox", { name: label }),
      ).toHaveAccessibleDescription(requiredError);
    }
    const errors = screen.getAllByText(requiredError);
    expect(errors).toHaveLength(3);
    for (const error of errors) {
      expect(error).toBeVisible();
    }
  });

  it("전화번호만 비어 있으면 개인 정보 단계에 머물고 전화번호에만 필수 항목 오류와 오류 테두리를 표시한다", async () => {
    const user = userEvent.setup();
    render(<MultiStepForm />);
    await enterNameAndEmail(user);

    await user.click(screen.getByRole("button", { name: "Next Step" }));

    expect(
      screen.getByRole("heading", { name: "Personal info" }),
    ).toBeVisible();
    const phone = screen.getByRole("textbox", { name: "Phone Number" });
    expect(screen.getByText(requiredError)).toBeVisible();
    expect(phone).toHaveAccessibleDescription(requiredError);
    expect(phone).toHaveAttribute("aria-invalid", "true");
    expect(phone).toHaveClass("aria-invalid:border-destructive");
  });

  it("전화번호가 빠지면 입력을 오류 상태로 표시하고 연결된 메시지를 알린다", async () => {
    const user = userEvent.setup();
    render(<MultiStepForm />);
    await enterNameAndEmail(user);

    await user.click(screen.getByRole("button", { name: "Next Step" }));

    const phone = screen.getByRole("textbox", { name: "Phone Number" });
    const error = screen.getByRole("alert");
    expect(error).toHaveTextContent(requiredError);
    expect(error.id).not.toBe("");
    expect(phone).toHaveAttribute("aria-invalid", "true");
    expect(phone.getAttribute("aria-describedby")?.split(/\s+/)).toContain(
      error.id,
    );
  });

  it("같은 오류로 다시 진행하면 같은 문구와 연결을 유지한 채 오류를 새로 알린다", async () => {
    const user = userEvent.setup();
    render(<MultiStepForm />);
    await enterNameAndEmail(user);
    await user.click(screen.getByRole("button", { name: "Next Step" }));
    const firstError = screen.getByRole("alert");

    await user.click(screen.getByRole("button", { name: "Next Step" }));

    const phone = screen.getByRole("textbox", { name: "Phone Number" });
    const error = screen.getByRole("alert");
    expect(error).not.toBe(firstError);
    expect(error).toHaveTextContent(requiredError);
    expect(error).toBeVisible();
    expect(error.id).toBe(firstError.id);
    expect(phone).toHaveAttribute("aria-invalid", "true");
    expect(phone.getAttribute("aria-describedby")?.split(/\s+/)).toContain(
      error.id,
    );
  });

  it("필수 오류가 난 전화번호를 채우면 기존 이름과 이메일을 유지하고 요금제 선택 단계로 진행한다", async () => {
    const user = userEvent.setup();
    render(<MultiStepForm />);
    await enterNameAndEmail(user);

    await user.click(screen.getByRole("button", { name: "Next Step" }));
    expect(screen.getByText(requiredError)).toBeVisible();
    await user.type(
      screen.getByRole("textbox", { name: "Phone Number" }),
      "+1 234 567 890",
    );

    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue(name);
    expect(screen.getByRole("textbox", { name: "Email Address" })).toHaveValue(
      email,
    );
    await user.click(screen.getByRole("button", { name: "Next Step" }));

    expect(
      screen.getByRole("heading", { name: "Select your plan" }),
    ).toBeVisible();
  });
});
