import { describe, expect, it } from "vitest";
import { routes } from "./index";

// 챌린지 페이지는 라우트에 들어갈 때 불러온다. 한 챌린지의 코드가 다른 라우트의 첫 JS에 섞이지 않아야
// 챌린지가 늘어도 각 라우트가 처음 받는 양이 늘지 않는다(adr/0012-performance-budget-initial-js-365kib.md).
// 쇼케이스는 첫 화면이라 바로 그린다. 지연 로드하면 첫 카드가 그려지기까지 요청 왕복이 하나 더 생긴다.
describe("routes", () => {
  it("/ 라우트는 쇼케이스 페이지를 바로 그린다", () => {
    const route = routes.find((candidate) => candidate.path === "/");

    expect(route?.lazy).toBeUndefined();
    expect(route?.Component?.name).toBe("ShowcasePage");
  });

  it.each(["/room-homepage", "/weather-app"])(
    "%s 라우트는 챌린지 페이지 코드를 지연 로드한다",
    (path) => {
      const route = routes.find((candidate) => candidate.path === path);

      expect(route).toBeDefined();
      expect(route?.lazy).toBeTypeOf("function");
      expect(route?.element).toBeUndefined();
    },
  );

  it.each([
    ["/room-homepage", "RoomHomepagePage"],
    ["/weather-app", "WeatherAppPage"],
  ])("%s 라우트를 불러오면 %s를 그린다", async (path, pageName) => {
    const route = routes.find((candidate) => candidate.path === path);
    const lazy = route?.lazy;
    if (typeof lazy !== "function") throw new Error(`${path}에 lazy가 없다`);

    const loaded = await lazy();

    expect(loaded.Component?.name).toBe(pageName);
  });
});
