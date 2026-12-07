import { expect, test } from "@playwright/test";

const confirmationMessage =
  "Thanks for confirming your subscription! We hope you have fun using our platform. If you ever need support, please feel free to email us at support@loremgaming.com.";

test("각 단계의 정보를 입력하고 요약에서 확정하면 구독 확인 화면이 표시된다", async ({
  page,
}) => {
  await page.goto("/multi-step-form");
  const next = page.getByRole("button", { name: "Next Step", exact: true });

  await expect(
    page.getByRole("heading", { name: "Personal info", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("Vanessa");
  await page
    .getByRole("textbox", { name: "Email Address", exact: true })
    .fill("vanessa@example.com");
  await page
    .getByRole("textbox", { name: "Phone Number", exact: true })
    .fill("+1 234 567 890");
  await next.click();

  await expect(
    page.getByRole("heading", { name: "Select your plan", exact: true }),
  ).toBeVisible();
  await page.getByRole("radio", { name: /Arcade/ }).click();
  await next.click();

  await expect(
    page.getByRole("heading", { name: "Pick add-ons", exact: true }),
  ).toBeVisible();
  await page.getByRole("checkbox", { name: /Online service/ }).click();
  await next.click();

  await expect(
    page.getByRole("heading", { name: "Finishing up", exact: true }),
  ).toBeVisible();
  const confirm = page.getByRole("button", { name: "Confirm", exact: true });
  await expect(confirm).toBeVisible();
  await confirm.click();

  await expect(
    page.getByRole("heading", { name: "Thank you!", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(confirmationMessage, { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button")).toHaveCount(0);
});
