import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MenuItems } from "./MenuItems";

describe("메뉴 항목", () => {
  it("네 메뉴가 링크 역할이 아닌 탭 정지점 없는 버튼으로 보인다", () => {
    render(<MenuItems className="" />);

    for (const name of ["home", "shop", "about", "contact"]) {
      const menuButton = screen.getByRole("button", { name });

      expect(menuButton).toBeVisible();
      expect(menuButton).toHaveProperty("tagName", "BUTTON");
      expect(menuButton).toHaveAttribute("tabindex", "-1");
      expect(screen.queryByRole("link", { name })).toBeNull();
    }
  });
});
