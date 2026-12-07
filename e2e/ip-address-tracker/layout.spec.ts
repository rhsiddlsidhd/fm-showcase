import { expect, test, type Locator, type Page } from "@playwright/test";

// 배치를 CSP와 격리한다. 보안 헤더는 별도 작업 단위에서 검증한다.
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

const heading = (page: Page) =>
  page.getByRole("heading", { name: "IP Address Tracker", exact: true });
const hero = (page: Page) =>
  heading(page).locator("xpath=ancestor::*[.//form][1]");
const resultCard = (page: Page) =>
  page.locator('[data-slot="card"]').filter({ has: page.locator("dl") });

// verification.md는 JPG 근사 치수에 허용 오차를 요구한다. 치수는 ±4px,
// 같은 좌표·높이 비교에는 브라우저의 소수점 반올림 오차 1px을 허용한다.
function expectApproximate(actual: number, expected: number) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(4);
}

async function box(locator: Locator) {
  const result = await locator.boundingBox();
  expect(result, "대상이 실제 화면에 배치돼 있어야 한다").not.toBeNull();
  return result!;
}

async function openResult(page: Page) {
  await page.goto("/ip-address-tracker");
  await expect(
    page.getByRole("definition").filter({ hasText: initialBody.ip }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

async function expectNoHorizontalScroll(page: Page) {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
  expect(dimensions.body).toBeLessThanOrEqual(dimensions.viewport);
}

async function expectFourColumns(page: Page) {
  const values = resultCard(page).getByRole("definition");
  await expect(values).toHaveCount(4);
  const boxes = await Promise.all(
    [0, 1, 2, 3].map((index) => box(values.nth(index))),
  );
  for (let index = 1; index < boxes.length; index++) {
    const current = boxes[index]!;
    const previous = boxes[index - 1]!;
    expect(Math.abs(current.y - boxes[0]!.y)).toBeLessThanOrEqual(1);
    expect(current.x).toBeGreaterThanOrEqual(previous.x + previous.width);
  }
}

// 클래스 대신 dl 안에서 실제로 그려지는 세로 테두리를 찾는다.
async function verticalDividers(page: Page) {
  return resultCard(page)
    .locator("dl")
    .evaluate((list) => {
      const bounds = list.getBoundingClientRect();
      const positions: number[] = [];
      for (const element of [list, ...list.querySelectorAll("*")]) {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        if (rect.height === 0 || style.visibility === "hidden") continue;
        for (const side of ["Left", "Right"] as const) {
          const width = parseFloat(style[`border${side}Width`]);
          const lineStyle = style[`border${side}Style`];
          const color = style[`border${side}Color`];
          const x = side === "Left" ? rect.left : rect.right;
          if (
            width > 0 &&
            lineStyle !== "none" &&
            color !== "transparent" &&
            color !== "rgba(0, 0, 0, 0)" &&
            x > bounds.left + 1 &&
            x < bounds.right - 1 &&
            !positions.some((position) => Math.abs(position - x) <= 1)
          ) {
            positions.push(x);
          }
        }
      }
      return positions.sort((left, right) => left - right);
    });
}

test.beforeEach(async ({ page }) => {
  await page.route("**/api/ip-geolocation*", (route) =>
    route.fulfill({ json: initialBody }),
  );
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ path: "e2e/ip-address-tracker/tile.png" }),
  );
});

test("폭 767에서 768로 바뀌면 히어로가 모바일 배경 300px에서 데스크톱 배경 280px로 바뀐다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 767, height: 800 });
  await openResult(page);
  await expect(hero(page)).toHaveCSS(
    "background-image",
    /\/ip-address-tracker\/images\/pattern-bg-mobile\.avif/,
  );
  expectApproximate((await box(hero(page))).height, 300);

  await page.setViewportSize({ width: 768, height: 800 });

  await expect(hero(page)).toHaveCSS(
    "background-image",
    /\/ip-address-tracker\/images\/pattern-bg-desktop\.avif/,
  );
  expectApproximate((await box(hero(page))).height, 280);
});

test("폭 1023의 한 열 카드가 1024에서는 세 구분선이 있는 네 열 카드로 바뀐다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1023, height: 800 });
  await openResult(page);
  const values = resultCard(page).getByRole("definition");
  await expect(values).toHaveCount(4);
  const boxes = await Promise.all(
    [0, 1, 2, 3].map((index) => box(values.nth(index))),
  );
  for (let index = 1; index < boxes.length; index++) {
    const current = boxes[index]!;
    const previous = boxes[index - 1]!;
    const first = boxes[0]!;
    expect(
      Math.abs(current.x + current.width / 2 - (first.x + first.width / 2)),
    ).toBeLessThanOrEqual(1);
    expect(current.y).toBeGreaterThanOrEqual(previous.y + previous.height);
  }
  expect(await verticalDividers(page)).toHaveLength(0);

  await page.setViewportSize({ width: 1024, height: 800 });

  await expectFourColumns(page);
  expect(await verticalDividers(page)).toHaveLength(3);
});

test("폭 375에서는 가로 스크롤 없이 폼과 카드에 24px 여백과 모바일 글자 크기가 보인다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await openResult(page);

  await expectNoHorizontalScroll(page);
  for (const locator of [page.getByRole("search"), resultCard(page)]) {
    const bounds = await box(locator);
    expectApproximate(bounds.x, 24);
    expectApproximate(375 - bounds.x - bounds.width, 24);
  }
  await expect(heading(page)).toHaveCSS("font-size", "24px");
  await expect(resultCard(page).getByRole("term")).toHaveCount(4);
  await expect(resultCard(page).getByRole("definition")).toHaveCount(4);
  for (const term of await resultCard(page).getByRole("term").all()) {
    await expect(term).toHaveCSS("font-size", "10px");
  }
  for (const value of await resultCard(page).getByRole("definition").all()) {
    await expect(value).toHaveCSS("font-size", "20px");
  }
});

test("폭 1440에서는 가로 스크롤 없이 너비 1110px의 네 열 카드가 가운데 놓이고 제목이 32px다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await openResult(page);

  await expectNoHorizontalScroll(page);
  const bounds = await box(resultCard(page));
  expectApproximate(bounds.width, 1110);
  expect(
    Math.abs(bounds.x - (1440 - bounds.x - bounds.width)),
  ).toBeLessThanOrEqual(1);
  await expectFourColumns(page);
  await expect(heading(page)).toHaveCSS("font-size", "32px");
});

test("검색 버튼에 포인터를 올리면 배경색이 바뀌고 치우면 원래 색으로 돌아온다", async ({
  page,
}) => {
  await openResult(page);
  const button = page.getByRole("button", { name: "Search", exact: true });
  await expect(button).toBeVisible();
  await expect(button).toHaveCSS("background-color", "rgb(0, 0, 0)");

  await button.hover();

  await expect(button).toHaveCSS("background-color", "rgb(64, 64, 64)");

  await heading(page).hover();

  await expect(button).toHaveCSS("background-color", "rgb(0, 0, 0)");
});

test("첫 조회 실패의 다시 시도 버튼에 포인터를 올리면 배경색이 바뀐다", async ({
  page,
}) => {
  await page.route("**/api/ip-geolocation*", (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.goto("/ip-address-tracker");
  await expect(
    page
      .getByRole("alert")
      .getByText(
        "Something went wrong while looking up your IP address. Please try again.",
        { exact: true },
      ),
  ).toBeVisible();
  const button = page.getByRole("button", { name: "Try again", exact: true });
  await expect(button).toBeVisible();
  await expect(button).toHaveCSS("background-color", "rgb(0, 0, 0)");

  await button.hover();

  await expect(button).toHaveCSS("background-color", "rgb(64, 64, 64)");
});

test("폭 1024에서 긴 위치 값이 열 안에서 줄바꿈하고 다른 열로 넘치지 않는다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.route("**/api/ip-geolocation*", (route) =>
    route.fulfill({
      json: {
        ...initialBody,
        location: {
          ...initialBody.location,
          city: "Brooklyn",
          region: "New York",
          postalCode: "10001",
        },
      },
    }),
  );
  await openResult(page);
  await expectFourColumns(page);
  const location = resultCard(page)
    .getByRole("definition")
    .filter({ hasText: "Brooklyn, New York 10001" });
  await expect(location).toBeVisible();
  const lines = await location.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return Array.from(range.getClientRects(), (rect) => ({
      x: rect.x,
      right: rect.right,
      y: rect.y,
    }));
  });
  expect(new Set(lines.map((line) => line.y)).size).toBeGreaterThan(1);
  const bounds = await box(location);
  for (const line of lines) {
    expect(line.x).toBeGreaterThanOrEqual(bounds.x - 1);
    expect(line.right).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
  }
  await expectNoHorizontalScroll(page);
});

async function expectLoadedTiles(page: Page) {
  await expect
    .poll(() =>
      page
        .getByRole("region", { name: "Map", exact: true })
        .locator("img.leaflet-tile")
        .evaluateAll(
          (images) =>
            images.length > 0 &&
            images.every(
              (image) =>
                image instanceof HTMLImageElement &&
                image.complete &&
                image.naturalWidth > 0,
            ),
        ),
    )
    .toBe(true);
}

for (const viewport of [
  { width: 375, height: 667 },
  { width: 768, height: 800 },
  { width: 1024, height: 800 },
  { width: 1440, height: 800 },
]) {
  test(`폭 ${viewport.width}에서 카드가 지도 위층에 겹치고 지도 타일이 보인다`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openResult(page);
    const card = resultCard(page);
    const map = page.getByRole("region", { name: "Map", exact: true });
    await expect(card).toBeVisible();
    await expect(map).toBeVisible();
    await expectLoadedTiles(page);
    const [cardBox, mapBox, heroBox] = await Promise.all([
      box(card),
      box(map),
      box(hero(page)),
    ]);
    expect(mapBox.height).toBeGreaterThan(0);
    expect(Math.abs(mapBox.y - heroBox.y - heroBox.height)).toBeLessThanOrEqual(
      1,
    );
    const overlapTop = Math.max(cardBox.y, mapBox.y);
    const overlapBottom = Math.min(
      cardBox.y + cardBox.height,
      mapBox.y + mapBox.height,
    );
    expect(overlapBottom).toBeGreaterThan(overlapTop);
    const overlapPoint = {
      x: cardBox.x + cardBox.width / 2,
      y: (overlapTop + overlapBottom) / 2,
    };
    expect(
      await card.evaluate((element, point) => {
        const target = document.elementFromPoint(point.x, point.y);
        return target !== null && element.contains(target);
      }, overlapPoint),
    ).toBe(true);

    const visibleTop = Math.max(mapBox.y, cardBox.y + cardBox.height);
    const visibleBottom = Math.min(mapBox.y + mapBox.height, viewport.height);
    expect(visibleBottom).toBeGreaterThan(visibleTop);
    const mapPoint = {
      x: mapBox.x + mapBox.width / 2,
      y: (visibleTop + visibleBottom) / 2,
    };
    expect(
      await map.evaluate((element, point) => {
        const target = document.elementFromPoint(point.x, point.y);
        const tileCoversPoint = Array.from(
          element.querySelectorAll<HTMLImageElement>("img.leaflet-tile"),
        ).some((image) => {
          const rect = image.getBoundingClientRect();
          return (
            image.complete &&
            image.naturalWidth > 0 &&
            getComputedStyle(image).opacity !== "0" &&
            rect.left <= point.x &&
            rect.right >= point.x &&
            rect.top <= point.y &&
            rect.bottom >= point.y
          );
        });
        return target !== null && element.contains(target) && tileCoversPoint;
      }, mapPoint),
    ).toBe(true);
  });

  test(`폭 ${viewport.width}에서 지도가 히어로 아래부터 화면 아래 끝까지 채우고 세로 스크롤이 생기지 않는다`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openResult(page);
    const map = page.getByRole("region", { name: "Map", exact: true });
    await expect(map).toBeVisible();
    const [mapBox, heroBox] = await Promise.all([box(map), box(hero(page))]);

    expect(Math.abs(mapBox.y - heroBox.y - heroBox.height)).toBeLessThanOrEqual(
      1,
    );
    expect(
      Math.abs(mapBox.y + mapBox.height - viewport.height),
    ).toBeLessThanOrEqual(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBeLessThanOrEqual(viewport.height);
  });

  test(`폭 ${viewport.width}에서 형식 오류 문구가 나타나도 지도 높이와 시작점은 유지되고 카드만 아래로 이동한다`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openResult(page);
    const map = page.getByRole("region", { name: "Map", exact: true });
    await expect(map).toBeVisible();
    await expectLoadedTiles(page);
    await expect(page.getByRole("alert")).toHaveCount(0);
    const [mapBefore, cardBefore] = await Promise.all([
      box(map),
      box(resultCard(page)),
    ]);
    expect(mapBefore.height).toBeGreaterThan(0);

    await page
      .getByRole("textbox", { name: "IP address or domain", exact: true })
      .fill("invalid address");
    await page.getByRole("button", { name: "Search", exact: true }).click();

    await expect(page.getByRole("alert")).toHaveText(
      "Enter a valid IPv4 address, IPv6 address, or domain.",
    );
    await expect(page.getByRole("alert")).toBeVisible();
    const [mapAfter, cardAfter] = await Promise.all([
      box(map),
      box(resultCard(page)),
    ]);
    expect(Math.abs(mapAfter.height - mapBefore.height)).toBeLessThanOrEqual(1);
    expect(Math.abs(mapAfter.y - mapBefore.y)).toBeLessThanOrEqual(1);
    expect(cardAfter.y).toBeGreaterThan(cardBefore.y);
  });
}
