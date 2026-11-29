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
