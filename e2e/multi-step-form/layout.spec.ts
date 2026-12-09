import { expect, test, type Locator, type Page } from "@playwright/test";

type Box = { x: number; y: number; width: number; height: number };

const viewports = [
  { width: 375, height: 812, desktop: false },
  { width: 1440, height: 900, desktop: true },
  { width: 320, height: 812, desktop: false },
];

const stepNames = [
  /^your info$/i,
  /^select plan$/i,
  /^add-ons$/i,
  /^summary$/i,
];
const planNames = ["Arcade", "Advanced", "Pro"];
const addOnNames = ["Online service", "Larger storage", "Customizable profile"];
const bottom = (box: Box) => box.y + box.height;
const right = (box: Box) => box.x + box.width;

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

const text = (page: Page, name: string) =>
  page
    .getByText(name, { exact: true })
    .and(page.locator(':not([role="status"], [role="status"] *)'));

const box = async (element: Locator): Promise<Box> => {
  await expect(element).toBeVisible();
  const bounds = await element.boundingBox();
  expect(bounds).not.toBeNull();
  return bounds!;
};

const expectInsideWidth = async (element: Locator, width: number) => {
  const bounds = await box(element);
  expect
    .soft(bounds.x, "요소가 왼쪽 화면 경계 안에 있다")
    .toBeGreaterThanOrEqual(0);
  expect
    .soft(right(bounds), "요소가 오른쪽 화면 경계 안에 있다")
    .toBeLessThanOrEqual(width);
  return bounds;
};

const expectOrdered = (items: Box[], horizontal: boolean) => {
  const ordered = items.slice(1).every((next, index) => {
    const previous = items[index]!;
    if (horizontal) {
      return (
        next.x >= right(previous) &&
        next.y < bottom(previous) &&
        bottom(next) > previous.y
      );
    }
    return (
      next.y >= bottom(previous) &&
      next.x < right(previous) &&
      right(next) > previous.x
    );
  });
  expect
    .soft(
      ordered,
      horizontal
        ? "항목이 같은 행에서 왼쪽부터 순서대로 놓인다"
        : "항목이 같은 열에서 위부터 순서대로 놓인다",
    )
    .toBe(true);
};

const expectStepLayout = async (
  page: Page,
  title: string,
  desktop: boolean,
) => {
  const titleElement = page.getByRole("heading", { name: title, exact: true });
  await expect(titleElement).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: Math.max(
      document.documentElement.scrollWidth,
      document.body.scrollWidth,
    ),
  }));
  expect
    .soft(dimensions.scrollWidth, `${title} 화면에 가로 넘침이 없다`)
    .toBeLessThanOrEqual(dimensions.width);
  const heading = await expectInsideWidth(titleElement, dimensions.width);
  const numbers = await Promise.all(
    ["1", "2", "3", "4"].map((number) =>
      expectInsideWidth(text(page, number), dimensions.width),
    ),
  );
  expectOrdered(numbers, !desktop);

  for (const number of numbers) {
    if (desktop) {
      expect
        .soft(right(number), "단계 번호가 본문 왼쪽에 있다")
        .toBeLessThan(heading.x);
    } else {
      expect
        .soft(bottom(number), "단계 번호가 본문 위에 있다")
        .toBeLessThan(heading.y);
    }
  }

  for (const name of stepNames) {
    const label = page.getByText(name);
    const visible = await label.isVisible();
    expect
      .soft(visible, `${title}에서 단계 이름 ${name}의 표시 여부`)
      .toBe(desktop);
    if (desktop && visible) {
      expect
        .soft(right(await box(label)), "단계 이름이 본문 왼쪽에 있다")
        .toBeLessThan(heading.x);
    }
  }
  return dimensions.width;
};

const expectActions = async (
  primary: Locator,
  lastContent: Locator,
  width: number,
  desktop: boolean,
  back?: Locator,
) => {
  await primary.scrollIntoViewIfNeeded();
  const primaryBox = await expectInsideWidth(primary, width);
  const contentBottom = bottom(await box(lastContent));
  expect
    .soft(primaryBox.y, "진행 버튼이 본문 아래에 있다")
    .toBeGreaterThanOrEqual(contentBottom);

  if (back) {
    expectOrdered([await expectInsideWidth(back, width), primaryBox], true);
  }
  if (desktop) return;

  const bar = await primary.evaluateHandle((button) => {
    // 버튼을 담되 본문 제목과 분리되어 화면 폭을 채우는 조작 영역을 찾는다.
    for (
      let parent = button.parentElement;
      parent && !parent.querySelector('h1, [role="heading"]');
      parent = parent.parentElement
    ) {
      const bounds = parent.getBoundingClientRect();
      if (
        bounds.left <= 0 &&
        bounds.right >= document.documentElement.clientWidth
      )
        return parent;
    }
    return null;
  });
  const barTop = await bar.evaluate(
    (element) => element?.getBoundingClientRect().top ?? null,
  );
  expect
    .soft(barTop, "모바일에 본문과 분리된 전체 폭의 조작 막대가 있다")
    .not.toBeNull();
  if (barTop !== null) {
    expect
      .soft(barTop, "모바일 조작 막대가 본문 아래에 있다")
      .toBeGreaterThanOrEqual(contentBottom);
  }
  return bar;
};

test("375px·1440px·320px에서 각 단계가 알맞게 배치되고 가로 넘침 없이 조작된다", async ({
  page,
}) => {
  for (const { width, height, desktop } of viewports) {
    await test.step(`${width}px에서 개인 정보부터 완료까지 진행`, async () => {
      await page.setViewportSize({ width, height });
      await page.goto("/multi-step-form");
      const next = button(page, "Next Step");
      const back = button(page, "Go Back");
      const confirm = button(page, "Confirm");

      const infoWidth = await expectStepLayout(page, "Personal info", desktop);
      const fields = [
        { label: "Name", value: "Vanessa" },
        { label: "Email Address", value: "vanessa@example.com" },
        { label: "Phone Number", value: "+1 234 567 890" },
      ];
      for (const { label, value } of fields) {
        const field = page.getByRole("textbox", { name: label, exact: true });
        await expectInsideWidth(field, infoWidth);
        await field.fill(value);
      }
      const phone = page.getByRole("textbox", {
        name: "Phone Number",
        exact: true,
      });
      const infoBar = await expectActions(next, phone, infoWidth, desktop);
      await infoBar?.dispose();
      await next.click();

      const planWidth = await expectStepLayout(
        page,
        "Select your plan",
        desktop,
      );
      const plans = await Promise.all(
        planNames.map((name) => expectInsideWidth(text(page, name), planWidth)),
      );
      expectOrdered(plans, desktop);
      const billing = page.getByRole("switch");
      await expectInsideWidth(billing, planWidth);
      await page.getByRole("radio", { name: /Arcade/ }).click();
      await billing.click();
      const planBar = await expectActions(
        next,
        billing,
        planWidth,
        desktop,
        back,
      );
      await planBar?.dispose();
      await next.click();

      const addOnWidth = await expectStepLayout(page, "Pick add-ons", desktop);
      const addOns = await Promise.all(
        addOnNames.map((name) =>
          expectInsideWidth(text(page, name), addOnWidth),
        ),
      );
      expectOrdered(addOns, false);
      await page.getByRole("checkbox", { name: /Online service/ }).click();
      await page.getByRole("checkbox", { name: /Larger storage/ }).click();
      const profilePrice = page
        .locator("label", { hasText: "Customizable profile" })
        .getByText("+$20/yr", { exact: true });
      const addOnBar = await expectActions(
        next,
        profilePrice,
        addOnWidth,
        desktop,
        back,
      );
      await addOnBar?.dispose();
      await next.click();

      const summaryWidth = await expectStepLayout(
        page,
        "Finishing up",
        desktop,
      );
      await expectInsideWidth(text(page, "Arcade (Yearly)"), summaryWidth);
      await expectInsideWidth(text(page, "$90/yr"), summaryWidth);
      const summaryBar = await expectActions(
        confirm,
        text(page, "$120/yr"),
        summaryWidth,
        desktop,
        back,
      );
      await confirm.click();

      const completionWidth = await expectStepLayout(
        page,
        "Thank you!",
        desktop,
      );
      await expectInsideWidth(
        page.getByText(/^Thanks for confirming your subscription!/),
        completionWidth,
      );
      await expect(page.getByRole("button")).toHaveCount(0);
      if (summaryBar) {
        const visible = await summaryBar.evaluate((element) =>
          Boolean(element?.getClientRects().length),
        );
        expect
          .soft(visible, "완료 화면에는 모바일 하단 조작 막대가 없다")
          .toBe(false);
        await summaryBar.dispose();
      }
    });
  }
});
