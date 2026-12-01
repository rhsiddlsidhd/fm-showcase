import { expect, test, type Locator, type Page } from "@playwright/test";

// 지도 기능은 CSP와 격리한다. 보안 정책은 K23·K24에서 별도로 검증한다.
test.use({ bypassCSP: true });

// api-spec.md의 Country + City 예시와 lookup-search 사례.
// 공유 fixture 파일은 아직 없어 기존 showcase.spec.ts처럼 응답을 직접 만든다.
const initialBody = {
  ip: "8.8.8.8",
  location: {
    city: "Mountain View",
    region: "California",
    postalCode: "94043",
    timezone: "-07:00",
    lat: 37.40599,
    lng: -122.078514,
  },
  isp: "Google LLC",
};
const searchBody = {
  ip: "192.212.174.101",
  location: {
    city: "Brooklyn",
    region: "New York",
    postalCode: "10001",
    timezone: "-05:00",
    lat: 40.6782,
    lng: -73.9442,
  },
  isp: "SpaceX Starlink",
};
const mapRegion = (page: Page) => page.getByRole("region", { name: "Map" });
const markerImage = (page: Page) =>
  mapRegion(page).getByRole("img", { name: "Location of the IP address" });

async function routeTiles(page: Page) {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ path: "e2e/ip-address-tracker/tile.png" }),
  );
}

async function routeLookup(page: Page, body: object) {
  await page.route("**/api/ip-geolocation*", (route) =>
    route.fulfill({ json: body }),
  );
}

async function search(page: Page, ip: string) {
  await page.getByRole("textbox", { name: "IP address or domain" }).fill(ip);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(
    page.getByRole("definition").filter({ hasText: ip }),
  ).toBeVisible();
}

async function box(locator: Locator) {
  const result = await locator.boundingBox();
  expect(result, "요소가 실제 화면에 배치돼 있어야 한다").not.toBeNull();
  return result!;
}

// 현재 시점의 타일 이미지가 실제로 로드됐는지 확인한다. 빈 배열은 성공이 아니다.
async function expectLoadedTilesAtZoom(page: Page, zoom: number) {
  await expect
    .poll(() =>
      mapRegion(page)
        .locator("img.leaflet-tile")
        .evaluateAll(
          (images, expectedZoom) =>
            images.length > 0 &&
            images.every(
              (image) =>
                image instanceof HTMLImageElement &&
                image.complete &&
                image.naturalWidth > 0 &&
                new URL(image.src).pathname.startsWith(`/${expectedZoom}/`),
            ),
          zoom,
        ),
    )
    .toBe(true);
}

async function expectMarkerBelowCard(page: Page) {
  const marker = markerImage(page);
  await expect(marker).toHaveCount(1);
  await expect(marker).toBeVisible();
  await expect(marker).toHaveJSProperty("complete", true);
  await expect(marker).toHaveJSProperty("naturalWidth", 46);
  const card = page
    .locator('[data-slot="card"]')
    .filter({ has: page.locator("dl") });

  // ResizeObserver가 측정한 최종 배치까지 기다린다. 애니메이션 중간값은 보지 않는다.
  await expect
    .poll(async () => {
      const [markerBox, cardBox, mapBox] = await Promise.all([
        box(marker),
        box(card),
        box(mapRegion(page)),
      ]);
      const viewport = page.viewportSize()!;
      return (
        markerBox.y >= cardBox.y + cardBox.height &&
        markerBox.y + markerBox.height <= mapBox.y + mapBox.height &&
        markerBox.x >= 0 &&
        markerBox.x + markerBox.width <= viewport.width &&
        markerBox.y >= 0 &&
        markerBox.y + markerBox.height <= viewport.height
      );
    })
    .toBe(true);
}

test.beforeEach(async ({ page }) => {
  await routeLookup(page, initialBody);
});

test.describe("화면 375×667", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("첫 조회의 위치 표식 전체가 정보 카드 아래와 화면 안에 보인다", async ({
    page,
  }) => {
    await routeTiles(page);
    await page.goto("/ip-address-tracker");
    await expectLoadedTilesAtZoom(page, 13);

    await expectMarkerBelowCard(page);
  });

  test("다른 위치를 검색한 뒤 새 표식 하나가 정보 카드 아래와 화면 안에 보인다", async ({
    page,
  }) => {
    await routeTiles(page);
    await page.goto("/ip-address-tracker");
    await expectLoadedTilesAtZoom(page, 13);
    await routeLookup(page, searchBody);

    await search(page, "192.212.174.101");

    await expectLoadedTilesAtZoom(page, 13);
    await expectMarkerBelowCard(page);
  });
});
