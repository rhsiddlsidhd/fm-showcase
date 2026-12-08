import { expect, test, type Page } from "@playwright/test";

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });

const nextStep = (page: Page) =>
  page.getByRole("button", { name: "Next Step", exact: true });

const fillPersonalInfo = async (page: Page) => {
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("Vanessa");
  await page
    .getByRole("textbox", { name: "Email Address", exact: true })
    .fill("vanessa@example.com");
  await page
    .getByRole("textbox", { name: "Phone Number", exact: true })
    .fill("+1 234 567 890");
};

const openSummary = async (page: Page) => {
  await fillPersonalInfo(page);
  await nextStep(page).click();
  await page.getByRole("radio", { name: /Arcade/ }).click();
  await nextStep(page).click();
  await nextStep(page).click();
  await expect(heading(page, "Finishing up")).toBeVisible();
};

const expectCurrentStep = async (page: Page, number: number) => {
  const currentStep = page.locator('[aria-current="step"]');

  await expect(currentStep).toHaveCount(1);
  await expect(currentStep).toBeVisible();
  await expect(currentStep).toContainText(
    new RegExp(`(^|\\D)${number}(\\D|$)`),
  );
};

test.beforeEach(async ({ page }) => {
  await page.goto("/multi-step-form");
});

test("현재 단계 표시가 1번부터 4번까지 따라가고 확정 후에도 4번을 유지한다", async ({
  page,
}) => {
  await expectCurrentStep(page, 1);
  await fillPersonalInfo(page);
  await nextStep(page).click();
  await expectCurrentStep(page, 2);

  await page.getByRole("radio", { name: /Arcade/ }).click();
  await nextStep(page).click();
  await expectCurrentStep(page, 3);

  await nextStep(page).click();
  await expectCurrentStep(page, 4);

  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(heading(page, "Thank you!")).toBeVisible();
  await expectCurrentStep(page, 4);
});

test("키보드로 Next Step을 누를 때마다 새 화면 제목에 포커스가 옮겨진다", async ({
  page,
}) => {
  await fillPersonalInfo(page);
  await nextStep(page).press("Enter");
  await expect(heading(page, "Select your plan")).toBeFocused();

  await page.getByRole("radio", { name: /Arcade/ }).click();
  await nextStep(page).press("Enter");
  await expect(heading(page, "Pick add-ons")).toBeFocused();

  await nextStep(page).press("Enter");
  await expect(heading(page, "Finishing up")).toBeFocused();
});

test("요약에서 키보드로 Change를 누르면 요금제 선택 제목에 포커스가 옮겨진다", async ({
  page,
}) => {
  await openSummary(page);

  await page
    .getByRole("button", { name: "Change", exact: true })
    .press("Enter");

  await expect(heading(page, "Select your plan")).toBeFocused();
});

test("요약에서 키보드로 Confirm을 누르면 감사 화면 제목에 포커스가 옮겨진다", async ({
  page,
}) => {
  await openSummary(page);

  await page
    .getByRole("button", { name: "Confirm", exact: true })
    .press("Enter");

  await expect(heading(page, "Thank you!")).toBeFocused();
});
