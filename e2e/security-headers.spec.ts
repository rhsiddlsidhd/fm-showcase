import { expect, test, type Page } from "@playwright/test";
import { routeOpenMeteoToBerlin } from "./weather-app/open-meteo-route.ts";

// 배포 응답의 보안 헤더(vercel.json)를 preview 서버도 붙인다(vite.config.ts).
// 헤더가 응답에 있는지와, 그 정책 아래에서 각 라우트가 막히는 리소스 없이 동작하는지 본다.
// 실제 배포 응답의 헤더는 merge 뒤 배포 주소에서 확인한다.

const requiredHeaders = [
  "content-security-policy",
  "x-content-type-options",
  "referrer-policy",
  "x-frame-options",
];

// 문서가 로드되기 전에 보안 정책 위반 이벤트를 모은다.
async function collectViolations(page: Page) {
  await page.addInitScript(() => {
    const violations: string[] = [];
    (window as unknown as { __cspViolations: string[] }).__cspViolations =
      violations;
    document.addEventListener("securitypolicyviolation", (event) => {
      violations.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  return () =>
    page.evaluate(
      () =>
        (window as unknown as { __cspViolations: string[] }).__cspViolations,
    );
}

const routes: { path: string; ready: (page: Page) => Promise<void> }[] = [
  {
    path: "/",
    ready: (page) => expect(page.getByRole("main")).toBeVisible(),
  },
  {
    path: "/room-homepage",
    ready: (page) => expect(page.getByRole("main")).toBeVisible(),
  },
  {
    path: "/weather-app",
    ready: (page) =>
      expect(page.getByText("Berlin, Germany").first()).toBeVisible(),
  },
];

for (const { path, ready } of routes) {
  test(`${path} 응답에 보안 헤더가 있고, 화면이 보안 정책 위반 없이 그려진다`, async ({
    page,
  }) => {
    await routeOpenMeteoToBerlin(page);
    const violations = await collectViolations(page);

    const response = await page.goto(path);

    const headers = response?.headers() ?? {};
    for (const name of requiredHeaders) {
      expect(headers[name], name).toBeTruthy();
    }
    await ready(page);
    expect(await violations()).toEqual([]);
  });
}

test.describe("IP 추적기 보안", () => {
  // 이 그룹은 preview 응답의 실제 CSP를 브라우저에 적용한다.
  test.use({ bypassCSP: false });

  test.beforeEach(async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === origin) {
        if (url.pathname === "/api/ip-geolocation") {
          // api-spec.md의 Country + City 응답 예시.
          return route.fulfill({
            json: {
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
            },
          });
        }
        return route.continue();
      }
      if (url.origin === "https://tile.openstreetmap.org") {
        return route.fulfill({ path: "e2e/ip-address-tracker/tile.png" });
      }
      // 예상 밖 요청도 실제 외부 서비스로 보내지 않는다.
      return route.abort();
    });
  });

  async function expectMapImagesLoaded(page: Page) {
    await expect(
      page.getByRole("definition").filter({ hasText: "8.8.8.8" }),
    ).toBeVisible();
    const map = page.getByRole("region", { name: "Map", exact: true });
    await expect(map).toBeVisible();
    await expect
      .poll(() =>
        map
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
    const marker = map.getByRole("img", {
      name: "Location of the IP address",
      exact: true,
    });
    await expect(marker).toBeVisible();
    await expect
      .poll(() =>
        marker.evaluate(
          (image) =>
            image instanceof HTMLImageElement &&
            image.complete &&
            image.naturalWidth > 0,
        ),
      )
      .toBe(true);
  }

  test("응답에 보안 헤더가 있고 정책 위반 없이 지도 타일과 표식 이미지가 로드된다", async ({
    page,
  }) => {
    const violations = await collectViolations(page);

    const response = await page.goto("/ip-address-tracker");

    const headers = response?.headers() ?? {};
    for (const name of requiredHeaders) {
      expect(headers[name], name).toBeTruthy();
    }
    await expectMapImagesLoaded(page);
    expect(await violations()).toEqual([]);
  });

  test("같은 출처 함수와 지도 타일만 요청하며 IPify 직접 호출과 API 키 쿼리가 없다", async ({
    page,
    baseURL,
  }) => {
    const requests: { url: URL; resourceType: string }[] = [];
    page.on("request", (request) => {
      requests.push({
        url: new URL(request.url()),
        resourceType: request.resourceType(),
      });
    });

    await page.goto("/ip-address-tracker");
    await expectMapImagesLoaded(page);

    const origin = new URL(baseURL!).origin;
    const lookups = requests.filter(
      ({ resourceType }) => resourceType === "fetch" || resourceType === "xhr",
    );
    expect(lookups.length).toBeGreaterThan(0);
    for (const { url } of lookups) {
      expect(url.origin).toBe(origin);
      expect(url.pathname).toBe("/api/ip-geolocation");
    }
    expect(
      requests.some(
        ({ url }) => url.origin === "https://tile.openstreetmap.org",
      ),
    ).toBe(true);
    for (const { url } of requests) {
      expect([origin, "https://tile.openstreetmap.org"]).toContain(url.origin);
      expect(url.hostname).not.toBe("geo.ipify.org");
      expect(url.searchParams.has("apiKey"), url.href).toBe(false);
    }
  });
});
