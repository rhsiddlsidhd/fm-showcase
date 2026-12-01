import { expect, test } from "@playwright/test";

// 카드의 부유 애니메이션은 검증 대상이 아니다. 움직임이 없는 상태에서 링크를 누른다.
test.use({ reducedMotion: "reduce" });

test.beforeEach(async ({ page }) => {
  // api-spec.md의 IPv4 예시 중 페이지가 사용하는 필드만 응답한다.
  await page.route("**/api/ip-geolocation*", (route) =>
    route.fulfill({
      json: {
        ip: "8.8.8.8",
        location: {
          region: "California",
          city: "Mountain View",
          lat: 37.40599,
          lng: -122.078514,
          postalCode: "94043",
          timezone: "-07:00",
        },
        isp: "Google LLC",
      },
    }),
  );
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ path: "e2e/ip-address-tracker/tile.png" }),
  );
});

test("쇼케이스에 IP Address Tracker 카드가 난이도·기술 태그·한 문장 설명과 함께 보인다", async ({
  page,
}) => {
  await page.goto("/");

  const card = page.getByRole("article").filter({
    has: page.getByRole("link", { name: "IP Address Tracker", exact: true }),
  });
  await expect(card).toBeVisible();
  await expect(card.getByText("Intermediate", { exact: true })).toBeVisible();
  // 설계는 태그 조합과 설명 문구를 고정하지 않는다.
  const technologyTag = card.getByRole("listitem").first();
  await expect(technologyTag).toBeVisible();
  await expect(technologyTag).toHaveText(/\S/);
  const description = card.getByRole("paragraph");
  await expect(description).toBeVisible();
  await expect(description).toHaveText(/^[^.!?。]*[가-힣][^.!?。]*[.!?。]$/);
});

test("쇼케이스에서 IP Address Tracker 카드 링크를 누르면 해당 페이지의 제목이 보인다", async ({
  page,
}) => {
  await page.goto("/");

  await page
    .getByRole("link", { name: "IP Address Tracker", exact: true })
    .click();

  await expect(page).toHaveURL(/\/ip-address-tracker$/);
  await expect(
    page.getByRole("heading", { name: "IP Address Tracker", exact: true }),
  ).toBeVisible();
});
