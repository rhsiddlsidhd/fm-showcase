import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { routeOpenMeteoToBerlin } from "./weather-app/open-meteo-route.ts";

// 각 라우트의 첫 화면을 WCAG 2.1 A·AA 자동 규칙으로 검사한다.
// 자동 규칙이 못 잡는 것(포커스 이동, 화면 낭독기 알림의 실제 낭독)은 다른 E2E와 리뷰가 맡는다.

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

// 챌린지는 원본 색을 따르므로 명암비 규칙을 빼고 검사한다(docs/ui/accessibility.md#명암비).
const CHALLENGE_EXCLUDED = ["color-contrast"];

type RouteCase = {
  path: string;
  // 판정에서 빼는 규칙. 기준이 정한 예외이거나, 고칠 Issue가 열려 있는 알려진 위반만 둔다.
  excluded: string[];
  ready: (page: Page) => Promise<void>;
};

const routes: RouteCase[] = [
  {
    path: "/",
    // 카드 링크 이름이 제목뿐이라 보이는 글자와 다르다. Issue #222에서 고친다.
    excluded: ["label-content-name-mismatch"],
    ready: (page) => expect(page.getByRole("main")).toBeVisible(),
  },
  {
    path: "/room-homepage",
    excluded: CHALLENGE_EXCLUDED,
    ready: (page) => expect(page.getByRole("main")).toBeVisible(),
  },
  {
    path: "/weather-app",
    excluded: CHALLENGE_EXCLUDED,
    ready: (page) =>
      expect(page.getByText("Berlin, Germany").first()).toBeVisible(),
  },
];

for (const { path, excluded, ready } of routes) {
  test(`${path} 첫 화면에 자동 검사로 드러나는 접근성 위반이 없다`, async ({
    page,
  }) => {
    await routeOpenMeteoToBerlin(page);
    await page.goto(path);
    await ready(page);

    const { violations } = await new AxeBuilder({ page })
      .withTags(WCAG_TAGS)
      .disableRules(excluded)
      .analyze();

    expect(
      violations.map(({ id, nodes }) => ({
        id,
        targets: nodes.map((node) => node.target.join(" ")),
      })),
    ).toEqual([]);
  });
}
