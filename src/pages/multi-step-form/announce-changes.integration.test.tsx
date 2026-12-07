import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MultiStepForm } from "./ui/MultiStepForm";

const submitPersonalInfo = async (user: ReturnType<typeof userEvent.setup>) => {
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
};

const openAddOnStep = async () => {
  const user = userEvent.setup();
  render(<MultiStepForm />);
  await submitPersonalInfo(user);
  await user.click(screen.getByRole("radio", { name: /Arcade/ }));
  await user.click(screen.getByRole("button", { name: "Next Step" }));
  return user;
};

const expectSummaryTotal = (amount: string) => {
  expect(screen.getByRole("heading", { name: "Finishing up" })).toBeVisible();
  expect(
    screen.getByText(amount, { ignore: "[role='status'], [role='status'] *" }),
  ).toBeVisible();
};

describe("선택 변경 알림", () => {
  it("처음에 비어 있는 상태 영역이 결제 주기를 연간으로 바꾸면 새 주기를 알린다", async () => {
    const user = userEvent.setup();
    render(<MultiStepForm />);
    const status = screen.getByRole("status");
    expect(status).toBeEmptyDOMElement();
    await submitPersonalInfo(user);

    await user.click(screen.getByRole("switch"));

    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent(/\b(?:year(?:ly)?|annual(?:ly)?)\b/i);
  });

  it("부가 서비스를 선택하고 해제하면 같은 상태 영역이 변경된 항목과 상태를 알린다", async () => {
    const user = await openAddOnStep();
    const status = screen.getByRole("status");
    const deselected =
      /\b(?:deselected|unselected|removed|disabled|unchecked|off|not selected|no longer selected)\b/i;

    await user.click(screen.getByRole("checkbox", { name: /Online service/ }));

    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent(/Online service/i);
    expect(status).toHaveTextContent(
      /\b(?:selected|added|enabled|checked|on)\b/i,
    );
    expect(status).not.toHaveTextContent(deselected);

    await user.click(screen.getByRole("checkbox", { name: /Online service/ }));

    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent(/Online service/i);
    expect(status).toHaveTextContent(deselected);
  });

  it("부가 서비스를 바꾸고 요약으로 돌아오면 새 합계가 표시되고 기존 상태 영역이 알린다", async () => {
    const user = await openAddOnStep();
    await user.click(screen.getByRole("checkbox", { name: /Online service/ }));
    await user.click(screen.getByRole("checkbox", { name: /Larger storage/ }));
    await user.click(screen.getByRole("button", { name: "Next Step" }));
    expectSummaryTotal("+$12/mo");
    const status = screen.getByRole("status");

    await user.click(screen.getByRole("button", { name: "Go Back" }));
    expect(screen.getByRole("status")).toBe(status);
    await user.click(screen.getByRole("checkbox", { name: /Larger storage/ }));
    await user.click(screen.getByRole("button", { name: "Next Step" }));

    expectSummaryTotal("+$10/mo");
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent(/\b10\b/);
  });
});
