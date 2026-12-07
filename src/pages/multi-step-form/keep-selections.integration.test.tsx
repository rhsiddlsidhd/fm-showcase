import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MultiStepForm } from "./ui/MultiStepForm";

const name = "Vanessa";
const email = "vanessa@example.com";
const phone = "+1 234 567 890";

const openPlanStep = async () => {
  const user = userEvent.setup();
  render(<MultiStepForm />);
  await user.type(screen.getByRole("textbox", { name: "Name" }), name);
  await user.type(
    screen.getByRole("textbox", { name: "Email Address" }),
    email,
  );
  await user.type(screen.getByRole("textbox", { name: "Phone Number" }), phone);
  await user.click(screen.getByRole("button", { name: "Next Step" }));
  return user;
};

const openAddOnStep = async () => {
  const user = await openPlanStep();
  await user.click(screen.getByRole("radio", { name: /Arcade/ }));
  await user.click(screen.getByRole("button", { name: "Next Step" }));
  return user;
};

describe("이전 단계로 돌아간 뒤 입력과 선택 유지", () => {
  it("개인 정보와 요금제 선택을 유지하고 이전 단계로 돌아가 수정할 수 있다", async () => {
    const user = await openPlanStep();
    await user.click(screen.getByRole("radio", { name: /Advanced/ }));
    await user.click(screen.getByRole("switch"));

    await user.click(screen.getByRole("button", { name: "Go Back" }));

    const emailInput = screen.getByRole("textbox", { name: "Email Address" });
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue(name);
    expect(emailInput).toHaveValue(email);
    expect(screen.getByRole("textbox", { name: "Phone Number" })).toHaveValue(
      phone,
    );

    const updatedEmail = "vanessa.new@example.com";
    await user.clear(emailInput);
    await user.type(emailInput, updatedEmail);
    await user.click(screen.getByRole("button", { name: "Next Step" }));

    expect(screen.getByRole("radio", { name: /Advanced/ })).toBeChecked();
    expect(screen.getByRole("switch")).toBeChecked();

    await user.click(screen.getByRole("radio", { name: /Pro/ }));
    await user.click(screen.getByRole("switch"));
    await user.click(screen.getByRole("button", { name: "Go Back" }));

    expect(screen.getByRole("textbox", { name: "Email Address" })).toHaveValue(
      updatedEmail,
    );
    await user.click(screen.getByRole("button", { name: "Next Step" }));

    expect(screen.getByRole("radio", { name: /Pro/ })).toBeChecked();
    expect(screen.getByRole("switch")).not.toBeChecked();
  });

  it("요약에서 돌아오면 두 부가 서비스 선택이 그대로 남고 다시 수정할 수 있다", async () => {
    const user = await openAddOnStep();
    await user.click(screen.getByRole("checkbox", { name: /Online service/ }));
    await user.click(screen.getByRole("checkbox", { name: /Larger storage/ }));
    await user.click(screen.getByRole("button", { name: "Next Step" }));

    await user.click(screen.getByRole("button", { name: "Go Back" }));

    const onlineService = screen.getByRole("checkbox", {
      name: /Online service/,
    });
    expect(onlineService).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: /Larger storage/ }),
    ).toBeChecked();

    await user.click(onlineService);
    await user.click(screen.getByRole("button", { name: "Next Step" }));

    expect(screen.getByRole("heading", { name: "Finishing up" })).toBeVisible();
    expect(screen.queryByText("Online service")).not.toBeInTheDocument();
    expect(screen.getByText("Larger storage")).toBeVisible();
  });

  it("요금제 단계로 돌아가 결제 주기를 바꿔도 부가 서비스 선택이 유지된다", async () => {
    const user = await openAddOnStep();
    await user.click(screen.getByRole("checkbox", { name: /Online service/ }));
    await user.click(screen.getByRole("checkbox", { name: /Larger storage/ }));

    await user.click(screen.getByRole("button", { name: "Go Back" }));
    await user.click(screen.getByRole("switch"));
    expect(screen.getByRole("switch")).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Next Step" }));

    expect(
      screen.getByRole("checkbox", { name: /Online service/ }),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: /Larger storage/ }),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: /Customizable profile/ }),
    ).not.toBeChecked();
  });
});
