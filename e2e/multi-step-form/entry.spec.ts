import { expect, test } from "@playwright/test";

test("다단계 양식 주소로 직접 들어가면 개인 정보 입력과 다음 단계 버튼이 보인다", async ({
  page,
}) => {
  await page.goto("/multi-step-form");

  await expect(
    page.getByRole("heading", { name: "Personal info", exact: true }),
  ).toBeVisible();
  for (const name of ["Name", "Email Address", "Phone Number"]) {
    await expect(
      page.getByRole("textbox", { name, exact: true }),
    ).toBeVisible();
  }
  await expect(
    page.getByRole("button", { name: "Next Step", exact: true }),
  ).toBeVisible();
});
