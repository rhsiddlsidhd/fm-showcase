import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MultiStepForm } from "./ui/MultiStepForm";

const openAddOnStep = async () => {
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
  return user;
};

describe("부가 서비스 선택", () => {
  it("Online service와 Larger storage를 고른 뒤 하나를 해제해도 다른 항목은 선택된 상태로 남는다", async () => {
    const user = await openAddOnStep();

    await user.click(screen.getByRole("checkbox", { name: /Online service/ }));
    await user.click(screen.getByRole("checkbox", { name: /Larger storage/ }));

    expect(
      screen.getByRole("checkbox", { name: /Online service/ }),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: /Larger storage/ }),
    ).toBeChecked();

    await user.click(screen.getByRole("checkbox", { name: /Online service/ }));

    expect(
      screen.getByRole("checkbox", { name: /Online service/ }),
    ).not.toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: /Larger storage/ }),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: /Customizable profile/ }),
    ).not.toBeChecked();
  });

  it("부가 서비스를 하나도 고르지 않고 진행하면 오류 없이 요약 화면이 표시된다", async () => {
    const user = await openAddOnStep();
    const addOns = screen.getAllByRole("checkbox");
    expect(addOns).toHaveLength(3);
    for (const addOn of addOns) {
      expect(addOn).not.toBeChecked();
    }

    await user.click(screen.getByRole("button", { name: "Next Step" }));

    expect(screen.getByRole("heading", { name: "Finishing up" })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
