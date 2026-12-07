import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

// 접근성 흐름은 CSP와 격리한다. 보안 정책은 별도 작업 단위에서 검증한다.
test.use({ bypassCSP: true });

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
const input = (page: Page) =>
  page.getByRole("textbox", { name: "IP address or domain", exact: true });
const searchButton = (page: Page) =>
  page.getByRole("button", { name: "Search", exact: true });

async function openResult(page: Page) {
  await page.goto("/ip-address-tracker");
  await expect(
    page.getByRole("definition").filter({ hasText: initialBody.ip }),
  ).toBeVisible();
}

async function focusMapWithKeyboard(page: Page) {
  const map = page.getByRole("region", { name: "Map", exact: true });
  await expect(map).toBeVisible();
  // Leaflet은 lazy로 받는다. 지도가 붙기 전(출처 링크가 생기기 전)의 빈 영역은 조작할 것이 없어
  // 포커스를 받지 않으므로, 지도가 붙은 뒤에 Tab을 누른다.
  await expect(
    map.getByRole("link", { name: "OpenStreetMap contributors", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(input(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(searchButton(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(map).toBeFocused();
  return map;
}

async function expectLoadedMapTiles(map: Locator, zoom: number) {
  await expect
    .poll(() =>
      map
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

// 색 기대값은 설계 theme.css의 --ring(흰색)이다.
// outline 또는 box-shadow의 보이는 층을 재고 포커스 없을 때와의 차이도 확인한다.
// 엔진마다 다른 rgb()/color() 표기는 canvas로 RGBA로 정규화한다.
function readRing(element: Element) {
  const style = getComputedStyle(element);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d")!;
  const rgba = (color: string) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    return Array.from(context.getImageData(0, 0, 1, 1).data);
  };
  const layers: { description: string; color: number[] }[] = [];
  if (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) {
    const color = rgba(style.outlineColor);
    if (color[3]! > 0) {
      layers.push({
        description: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineOffset}`,
        color,
      });
    }
  }
  // 색 함수 안의 쉼표를 제외하고 shadow 층을 나눈다.
  const shadows = style.boxShadow.split(/,(?![^()]*\))/);
  for (const shadow of shadows) {
    const colorText = shadow.match(/[a-z]+\([^()]*\)/)?.[0];
    if (!colorText) continue;
    const lengths = shadow
      .replace(colorText, "")
      .replace("inset", "")
      .trim()
      .split(/\s+/)
      .map(parseFloat);
    const color = rgba(colorText);
    if (color[3]! > 0 && lengths.some((length) => length !== 0)) {
      layers.push({ description: lengths.join(" "), color });
    }
  }
  return layers;
}

async function expectKeyboardRing(
  target: Locator,
  unfocused: ReturnType<typeof readRing>,
  expectedColor: number[],
) {
  await expect(target).toBeFocused();
  const focused = await target.evaluate(readRing);
  expect(focused, "포커스를 받으면 보이는 링이 생긴다").not.toEqual(unfocused);
  expect(
    focused.map((layer) => layer.color),
    "링에 설계가 정한 불투명 색이 보인다",
  ).toContainEqual(expectedColor);
}

test.beforeEach(async ({ page }) => {
  await page.route("**/api/ip-geolocation*", (route) =>
    route.fulfill({ json: initialBody }),
  );
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ path: "e2e/ip-address-tracker/tile.png" }),
  );
});

test("첫 조회 성공 화면에 명암비를 제외한 WCAG 접근성 위반이 없다", async ({
  page,
}) => {
  await openResult(page);
  await expect(input(page)).toBeVisible();
  await expect(searchButton(page)).toBeVisible();
  const map = page.getByRole("region", { name: "Map" });
  await expect(map).toBeVisible();
  // Leaflet은 lazy로 받으므로, 지도가 붙은 뒤의 DOM을 검사하도록 출처 링크를 기다린다.
  await expect(
    map.getByRole("link", { name: "OpenStreetMap contributors", exact: true }),
  ).toBeVisible();

  const { violations, passes } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .disableRules(["color-contrast"])
    .analyze();

  expect(passes.length, "실제 화면에 접근성 규칙이 적용된다").toBeGreaterThan(
    0,
  );
  expect(
    violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map((node) => node.target.join(" ")),
    })),
  ).toEqual([]);
});

test("첫 화면에서 Tab을 누르면 입력란 다음 검색 버튼으로 이동한다", async ({
  page,
}) => {
  await openResult(page);

  await page.keyboard.press("Tab");
  await expect(input(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(searchButton(page)).toBeFocused();
});

test("지도에 Tab으로 포커스하고 오른쪽 화살표를 누르면 지도 위치가 이동한다", async ({
  page,
}) => {
  await openResult(page);
  const map = await focusMapWithKeyboard(page);
  await expectLoadedMapTiles(map, 13);
  const marker = map.getByRole("img", { name: "Location of the IP address" });
  await expect(marker).toBeVisible();
  const before = await marker.boundingBox();
  expect(before, "이동 전 위치 표식이 실제 지도에 배치돼 있다").not.toBeNull();

  await page.keyboard.press("ArrowRight");

  // 고정된 지리 좌표의 표식이 왼쪽으로 움직이면 지도 시점은 오른쪽으로 이동했다.
  await expect
    .poll(async () => (await marker.boundingBox())!.x)
    .toBeLessThan(before!.x);
  await expect(map).toBeFocused();
});

test("지도에 Tab으로 포커스하고 +를 누르면 더 확대된 지도 타일이 로드된다", async ({
  page,
}) => {
  await openResult(page);
  const map = await focusMapWithKeyboard(page);
  await expectLoadedMapTiles(map, 13);

  const zoomedTile = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return (
      url.hostname === "tile.openstreetmap.org" &&
      url.pathname.startsWith("/14/")
    );
  });
  await page.keyboard.press("+");
  await zoomedTile;

  await expectLoadedMapTiles(map, 14);
  await expect(map).toBeFocused();
});

test("지도에서 Tab으로 이동하면 OpenStreetMap 출처 링크에 도달한다", async ({
  page,
}) => {
  await openResult(page);
  const map = await focusMapWithKeyboard(page);
  const attribution = map.getByRole("link", {
    name: "OpenStreetMap contributors",
    exact: true,
  });
  await expect(attribution).toBeVisible();

  // Leaflet의 다른 출처 링크가 먼저 올 수 있으므로 바로 다음 순서를 강제하지 않는다.
  for (let step = 0; step < 10; step++) {
    await page.keyboard.press("Tab");
    if (await attribution.evaluate((link) => link === document.activeElement)) {
      break;
    }
  }

  await expect(attribution).toBeFocused();
});

for (const { name, target, steps } of [
  { name: "입력란", target: input, steps: 1 },
  { name: "검색 버튼", target: searchButton, steps: 2 },
]) {
  test(`${name}에 Tab으로 포커스하면 흰 포커스 링이 보인다`, async ({
    page,
  }) => {
    await openResult(page);
    // 전환의 중간값 대신 최종 포커스 표시만 검증한다.
    await page.addStyleTag({ content: "* { transition: none !important; }" });
    const control = target(page);
    const unfocused = await control.evaluate(readRing);

    for (let step = 0; step < steps; step++) {
      await page.keyboard.press("Tab");
    }

    await expectKeyboardRing(control, unfocused, [255, 255, 255, 255]);
  });
}

test("첫 조회 실패의 Try again 버튼에 Tab으로 포커스하면 불투명 진회색 링이 보인다", async ({
  page,
}) => {
  await page.route("**/api/ip-geolocation*", (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.goto("/ip-address-tracker");
  const retry = page.getByRole("button", { name: "Try again", exact: true });
  await expect(retry).toBeVisible();
  await page.addStyleTag({ content: "* { transition: none !important; }" });
  const unfocused = await retry.evaluate(readRing);

  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");

  // 설계 theme.css의 --ring-on-card: hsl(0, 0%, 17%).
  await expectKeyboardRing(retry, unfocused, [43, 43, 43, 255]);
});

test("첫 조회 실패 뒤 Try again을 Enter로 누르면 버튼이 사라지고 입력란에 포커스가 남는다", async ({
  page,
}) => {
  await page.route("**/api/ip-geolocation*", (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.goto("/ip-address-tracker");
  const retry = page.getByRole("button", { name: "Try again", exact: true });
  await expect(retry).toBeVisible();
  let release!: () => void;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/ip-geolocation*", async (route) => {
    await released;
    await route.fulfill({ json: initialBody });
  });
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(retry).toBeFocused();

  await page.keyboard.press("Enter");

  await expect(retry).toHaveCount(0);
  await expect(
    page.getByText("Looking up your IP address…", { exact: true }),
  ).toBeVisible();
  await expect(input(page)).toBeFocused();
  release();
  await expect(
    page.getByRole("definition").filter({ hasText: initialBody.ip }),
  ).toBeVisible();
  await expect(input(page)).toBeFocused();
});

for (const { name, target } of [
  { name: "입력란", target: input },
  { name: "검색 버튼", target: searchButton },
]) {
  test(`${name}에서 Enter로 검색하면 조회 중과 완료 뒤에도 포커스가 그대로 남는다`, async ({
    page,
  }) => {
    await openResult(page);
    const searchBody = { ...initialBody, ip: "192.212.174.101" };
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/api/ip-geolocation*", async (route) => {
      await released;
      await route.fulfill({ json: searchBody });
    });
    await input(page).fill(searchBody.ip);
    if (name === "검색 버튼") await page.keyboard.press("Tab");
    const control = target(page);
    await expect(control).toBeFocused();

    await page.keyboard.press("Enter");

    await expect(searchButton(page)).toHaveAttribute("aria-busy", "true");
    await expect(control).toBeFocused();
    release();
    await expect(
      page.getByRole("definition").filter({ hasText: searchBody.ip }),
    ).toBeVisible();
    await expect(searchButton(page)).not.toHaveAttribute("aria-busy", "true");
    await expect(control).toBeFocused();
  });
}
