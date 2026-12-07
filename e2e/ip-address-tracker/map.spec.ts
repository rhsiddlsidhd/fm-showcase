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
const noCoordinatesBody = {
  ...searchBody,
  location: { ...searchBody.location, lat: undefined, lng: "" },
};
const mapRegion = (page: Page) => page.getByRole("region", { name: "Map" });
const markerImage = (page: Page) =>
  mapRegion(page).getByRole("img", { name: "Location of the IP address" });

async function routeTiles(page: Page) {
  const requests: string[] = [];
  await page.route("https://tile.openstreetmap.org/**", (route) => {
    requests.push(new URL(route.request().url()).pathname);
    return route.fulfill({ path: "e2e/ip-address-tracker/tile.png" });
  });
  return requests;
}

// verification.md의 슬리피 지도 타일 공식으로 기대값을 계산한다.
function tilePath(lat: number, lng: number, zoom: number) {
  const scale = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * scale);
  const y = Math.floor(
    ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * scale,
  );
  return `/${zoom}/${x}/${y}.png`;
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
        markerBox.x >= mapBox.x &&
        markerBox.x + markerBox.width <= mapBox.x + mapBox.width &&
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

test("첫 조회 위치의 확대 13 타일이 로드되고 성공 뒤 기본 시점 타일을 요청하지 않는다", async ({
  page,
}) => {
  const requests = await routeTiles(page);
  let releaseLookup!: () => void;
  const lookupReady = new Promise<void>((resolve) => {
    releaseLookup = resolve;
  });
  await page.route("**/api/ip-geolocation*", async (route) => {
    await lookupReady;
    await route.fulfill({ json: initialBody });
  });
  await page.goto("/ip-address-tracker");
  await expectLoadedTilesAtZoom(page, 2);
  requests.length = 0;

  releaseLookup();

  await expect(
    page.getByRole("definition").filter({ hasText: initialBody.ip }),
  ).toBeVisible();
  await expectLoadedTilesAtZoom(page, 13);
  expect(requests).toContain(
    tilePath(initialBody.location.lat, initialBody.location.lng, 13),
  );
  expect(requests.filter((path) => path.startsWith("/2/"))).toEqual([]);
});

test("다른 위치 검색 뒤 새 위치의 확대 13 타일을 요청하고 이전 위치 타일을 재요청하지 않는다", async ({
  page,
}) => {
  const requests = await routeTiles(page);
  await page.goto("/ip-address-tracker");
  await expectLoadedTilesAtZoom(page, 13);
  expect(requests).toContain(
    tilePath(initialBody.location.lat, initialBody.location.lng, 13),
  );
  await routeLookup(page, searchBody);
  requests.length = 0;

  await search(page, searchBody.ip);

  await expectLoadedTilesAtZoom(page, 13);
  expect(requests).toContain(
    tilePath(searchBody.location.lat, searchBody.location.lng, 13),
  );
  expect(requests).not.toContain(
    tilePath(initialBody.location.lat, initialBody.location.lng, 13),
  );
});

test("OpenStreetMap 출처 링크가 지도 오른쪽 아래에 보인다", async ({
  page,
}) => {
  await routeTiles(page);
  await page.goto("/ip-address-tracker");
  await expectLoadedTilesAtZoom(page, 13);
  const attribution = mapRegion(page).getByRole("link", {
    name: "OpenStreetMap contributors",
  });
  await expect(attribution).toBeVisible();
  await expect(attribution).toHaveAttribute(
    "href",
    "https://www.openstreetmap.org/copyright",
  );

  const [linkBox, mapBox] = await Promise.all([
    box(attribution),
    box(mapRegion(page)),
  ]);
  expect(linkBox.x).toBeGreaterThanOrEqual(mapBox.x + mapBox.width / 2);
  expect(linkBox.y).toBeGreaterThanOrEqual(mapBox.y + mapBox.height / 2);
  expect(linkBox.x + linkBox.width).toBeLessThanOrEqual(
    mapBox.x + mapBox.width,
  );
  expect(linkBox.y + linkBox.height).toBeLessThanOrEqual(
    mapBox.y + mapBox.height,
  );
  expect(
    mapBox.x + mapBox.width - linkBox.x - linkBox.width,
  ).toBeLessThanOrEqual(10);
  expect(
    mapBox.y + mapBox.height - linkBox.y - linkBox.height,
  ).toBeLessThanOrEqual(5);
});

test("첫 조회가 실패하면 표식 없이 확대 2 기본 지도가 보인다", async ({
  page,
}) => {
  await routeTiles(page);
  await page.route("**/api/ip-geolocation*", (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.goto("/ip-address-tracker");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();

  await expectLoadedTilesAtZoom(page, 2);
  await expect(markerImage(page)).toHaveCount(0);
});

test("첫 조회 결과에 좌표가 없으면 표식 없이 확대 2 기본 지도가 보인다", async ({
  page,
}) => {
  await routeTiles(page);
  await routeLookup(page, noCoordinatesBody);
  await page.goto("/ip-address-tracker");
  await expect(
    page.getByRole("definition").filter({ hasText: noCoordinatesBody.ip }),
  ).toBeVisible();

  await expectLoadedTilesAtZoom(page, 2);
  await expect(markerImage(page)).toHaveCount(0);
});

test("좌표 있는 결과 뒤 좌표 없는 검색 결과가 오면 표식을 지우고 확대 2 기본 지도를 보인다", async ({
  page,
}) => {
  await routeTiles(page);
  await page.goto("/ip-address-tracker");
  await expectLoadedTilesAtZoom(page, 13);
  await expect(markerImage(page)).toBeVisible();
  await routeLookup(page, noCoordinatesBody);

  await search(page, noCoordinatesBody.ip);

  // 확대 2 타일은 캐시에서 돌아올 수 있으므로 새 요청을 강제하지 않는다.
  await expectLoadedTilesAtZoom(page, 2);
  await expect(markerImage(page)).toHaveCount(0);
});

test.describe("화면 1440×800", () => {
  test.use({ viewport: { width: 1440, height: 800 } });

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

    await search(page, searchBody.ip);

    await expectLoadedTilesAtZoom(page, 13);
    await expectMarkerBelowCard(page);
  });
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
