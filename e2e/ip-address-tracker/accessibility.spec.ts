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
