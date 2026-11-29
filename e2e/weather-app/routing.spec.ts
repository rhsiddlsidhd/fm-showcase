import { expect, test } from "@playwright/test";
import { routeOpenMeteoToBerlin } from "./open-meteo-route.ts";

const headline = "How's the sky looking today?";

test.beforeEach(async ({ page }) => {
  await routeOpenMeteoToBerlin(page);
});

test("날씨 앱 주소로 바로 들어가면 날씨 앱 페이지의 헤드라인이 보인다", async ({
  page,
}) => {
  await page.goto("/weather-app");

  await expect(page.getByRole("heading", { name: headline })).toBeVisible();
});

test.describe("쇼케이스 카드 탐색", () => {
  // 쇼케이스 카드의 부유 애니메이션은 검증 대상이 아니다. 클릭은 움직임이 없는 상태로 한다.
  test.use({ reducedMotion: "reduce" });

  test("쇼케이스에서 날씨 앱 카드를 누르면 날씨 앱 페이지로 이동한다", async ({
    page,
  }) => {
    await page.goto("/");

    await page.getByRole("link", { name: /Weather app/ }).click();

    await expect(page).toHaveURL(/\/weather-app$/);
    await expect(page.getByRole("heading", { name: headline })).toBeVisible();
  });

  test("쇼케이스에서 날씨 앱 카드의 제목 밖(설명)을 눌러도 날씨 앱 페이지로 이동한다", async ({
    page,
  }) => {
    await page.goto("/");
    const description = page.getByText(
      "지역을 검색해 현재 날씨와 7일·시간별 예보를 봅니다.",
    );
    await expect(description).toBeVisible();

    // 카드 전체를 덮는 링크 영역이 설명 위를 덮고 있으므로, 사용자가 누르는 자리를 마우스로 직접 누른다.
    const box = await description.boundingBox();
    if (!box) throw new Error("설명의 자리를 잴 수 없다");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

    await expect(page).toHaveURL(/\/weather-app$/);
    await expect(page.getByRole("heading", { name: headline })).toBeVisible();
  });
});
