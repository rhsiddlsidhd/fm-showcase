import { expect, test, type Page } from "@playwright/test";

// prefers-reduced-transparency는 Chromium만 지원하고, 설정을 흉내 내는 CDP도 Chromium 전용이다.
// 다른 엔진에서는 사용자도 이 설정을 켤 수 없다. 파일 이름의 .chromium으로 Chromium 프로젝트에서만 돈다
// (playwright.config.ts).

const menuButton = (page: Page) =>
  page.getByRole("button", { name: "메뉴 열기", exact: true });

test("투명도 줄이기 설정에서는 열린 메뉴 아래 가림막이 불투명해진다", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const session = await context.newCDPSession(page);
  const alphas: number[] = [];
  for (const value of ["no-preference", "reduce"]) {
    await session.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-transparency", value }],
    });
    await page.goto("/room-homepage");
    expect(
      await page.evaluate(
        (setting) =>
          matchMedia(`(prefers-reduced-transparency: ${setting})`).matches,
        value,
      ),
    ).toBe(true);
    await menuButton(page).click();
    await expect(page.getByRole("dialog", { name: "메뉴" })).toBeVisible();
    const alpha = await page.evaluate(() => {
      // 메뉴 아래 뷰포트를 덮는 실제 면을 관찰하며 클래스·토큰 이름에 의존하지 않는다.
      const surfaces = document.elementsFromPoint(
        innerWidth / 2,
        innerHeight - 8,
      );
      const surface = surfaces.find((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return (
          style.position === "fixed" &&
          rect.left <= 0 &&
          rect.right >= innerWidth &&
          rect.bottom >= innerHeight &&
          style.backgroundColor !== "rgba(0, 0, 0, 0)"
        );
      });
      if (!surface) return null;
      const canvas = document.createElement("canvas");
      const drawing = canvas.getContext("2d")!;
      drawing.fillStyle = getComputedStyle(surface).backgroundColor;
      drawing.fillRect(0, 0, 1, 1);
      return (
        (drawing.getImageData(0, 0, 1, 1).data[3]! / 255) *
        Number(getComputedStyle(surface).opacity)
      );
    });
    expect(alpha, "메뉴 아래를 덮는 가림막이 존재한다").not.toBeNull();
    alphas.push(alpha!);
  }
  expect(alphas[0], "일반 설정에서는 배경이 비친다").toBeGreaterThan(0);
  expect(alphas[0]).toBeLessThan(1);
  expect(alphas[1], "투명도 줄이기에서는 가림막이 불투명하다").toBe(1);
});
