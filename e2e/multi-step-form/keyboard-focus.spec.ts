import { expect, test, type Locator, type Page } from "@playwright/test";

// 포커스가 "보인다"의 판정: 포커스가 있을 때와 그 요소만 포커스를 뺐을 때, 요소 둘레를 포함한 화면 영역의 그림이 다르다.
// 포커스 표시가 요소 자체가 아니라 감싼 카드에 나타나도 잡도록 요소 상자보다 넓게 찍는다.
// 애니메이션 진행 과정은 검증 대상이 아니고(docs/testing/test-boundaries.md), 입력 커서의 깜빡임은
// 포커스 표시가 아니므로 전환 효과와 커서 색을 끄고 최종 상태만 비교한다.
// 포커스가 "온전히 나타난다"의 판정: 요소 상자가 화면 안에 있고, 가운데와 네 변의 가운데를 다른 요소가 덮지 않는다.
// 둥근 모서리는 요소 밖으로 판정되므로 귀퉁이 대신 변의 가운데를 본다.

const viewports = [
  { width: 375, height: 812 },
  { width: 1440, height: 900 },
];
const ringMargin = 8;

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

const textbox = (page: Page, name: string) =>
  page.getByRole("textbox", { name, exact: true });

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });

const captureAround = async (page: Page, element: Locator) => {
  const bounds = await element.boundingBox();
  const viewport = page.viewportSize();
  if (!bounds || !viewport) return null;
  const x = Math.max(0, Math.floor(bounds.x - ringMargin));
  const y = Math.max(0, Math.floor(bounds.y - ringMargin));
  const right = Math.min(
    viewport.width,
    Math.ceil(bounds.x + bounds.width + ringMargin),
  );
  const bottom = Math.min(
    viewport.height,
    Math.ceil(bounds.y + bounds.height + ringMargin),
  );
  if (right <= x || bottom <= y) return null;
  return page.screenshot({
    clip: { x, y, width: right - x, height: bottom - y },
  });
};

const expectFocusShown = async (
  page: Page,
  element: Locator,
  label: string,
) => {
  await expect(element, `Tab으로 ${label}에 포커스가 간다`).toBeFocused();

  const placement = await element.evaluate((target) => {
    const rect = target.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    const inset = 2;
    const points = [
      [rect.left + rect.width / 2, rect.top + rect.height / 2],
      [rect.left + rect.width / 2, rect.top + inset],
      [rect.left + rect.width / 2, rect.bottom - inset],
      [rect.left + inset, rect.top + rect.height / 2],
      [rect.right - inset, rect.top + rect.height / 2],
    ] as const;
    return {
      inside:
        rect.width > 0 &&
        rect.height > 0 &&
        rect.left >= 0 &&
        rect.top >= 0 &&
        rect.right <= clientWidth &&
        rect.bottom <= clientHeight,
      uncovered: points.every(([x, y]) => {
        const hit = document.elementFromPoint(x, y);
        return hit !== null && (hit === target || target.contains(hit));
      }),
    };
  });
  expect
    .soft(placement.inside, `포커스된 ${label}이 화면 안에 온전히 있다`)
    .toBe(true);
  expect
    .soft(placement.uncovered, `포커스된 ${label}을 다른 요소가 덮지 않는다`)
    .toBe(true);

  const focused = await captureAround(page, element);
  await element.evaluate((target) => (target as HTMLElement).blur());
  const unfocused = await captureAround(page, element);
  // 다음 Tab이 이 요소 다음에서 출발하도록 포커스를 되돌린다.
  await element.focus();

  expect.soft(focused, `${label}의 둘레를 찍을 수 있다`).not.toBeNull();
  expect
    .soft(
      focused !== null && unfocused !== null && focused.equals(unfocused),
      `${label}에 포커스가 있을 때 포커스가 없을 때와 다르게 보인다`,
    )
    .toBe(false);
};

const tabTo = async (page: Page, element: Locator, label: string) => {
  await page.keyboard.press("Tab");
  await expectFocusShown(page, element, label);
};

for (const { width, height } of viewports) {
  test(`${width}px에서 Tab으로 입력·요금제 카드·결제 주기 토글·부가 서비스 체크박스·Change·탐색 버튼을 차례로 옮기면 포커스가 보이고 화면에 온전히 나타난다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/multi-step-form");
    await expect(heading(page, "Personal info")).toBeVisible();
    await page.addStyleTag({
      content:
        "*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }",
    });

    const next = button(page, "Next Step");
    const back = button(page, "Go Back");

    for (const [name, value] of [
      ["Name", "Vanessa"],
      ["Email Address", "vanessa@example.com"],
      ["Phone Number", "+1 234 567 890"],
    ] as const) {
      await tabTo(page, textbox(page, name), `${name} 입력`);
      await page.keyboard.type(value);
    }
    await tabTo(page, next, "Next Step 버튼");
    await page.keyboard.press("Enter");

    await expect(heading(page, "Select your plan")).toBeFocused();
    const arcade = page.getByRole("radio", { name: /Arcade/ });
    await tabTo(page, arcade, "Arcade 요금제 카드");
    await page.keyboard.press("Space");
    await expect(arcade).toBeChecked();
    await tabTo(page, page.getByRole("switch"), "결제 주기 토글");
    await tabTo(page, back, "Go Back 버튼");
    await tabTo(page, next, "Next Step 버튼");
    await page.keyboard.press("Enter");

    await expect(heading(page, "Pick add-ons")).toBeFocused();
    for (const name of [
      "Online service",
      "Larger storage",
      "Customizable profile",
    ]) {
      await tabTo(
        page,
        page.getByRole("checkbox", { name: new RegExp(name) }),
        `${name} 체크박스`,
      );
    }
    await tabTo(page, back, "Go Back 버튼");
    await tabTo(page, next, "Next Step 버튼");
    await page.keyboard.press("Enter");

    await expect(heading(page, "Finishing up")).toBeFocused();
    await tabTo(page, button(page, "Change"), "Change 버튼");
    await tabTo(page, back, "Go Back 버튼");
    await tabTo(page, button(page, "Confirm"), "Confirm 버튼");
  });
}
