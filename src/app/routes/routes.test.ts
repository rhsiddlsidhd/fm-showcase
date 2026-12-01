import { describe, expect, it } from "vitest";
import { routes } from "./index";

// 페이지는 라우트에 들어갈 때 불러온다. 한 페이지의 코드가 다른 라우트의 첫 JS에 섞이지 않아야
// 챌린지가 늘어도 각 라우트가 처음 받는 양이 늘지 않는다(adr/0012-performance-budget-initial-js-365kib.md).
describe("routes", () => {
  it.each(["/", "/room-homepage", "/weather-app", "/ip-address-tracker"])(
    "%s 라우트는 페이지 코드를 지연 로드한다",
    (path) => {
      const route = routes.find((candidate) => candidate.path === path);

      expect(route).toBeDefined();
      expect(route?.lazy).toBeTypeOf("function");
      expect(route?.element).toBeUndefined();
    },
  );

  it.each([
    ["/", "ShowcasePage"],
    ["/room-homepage", "RoomHomepagePage"],
    ["/weather-app", "WeatherAppPage"],
    ["/ip-address-tracker", "IpAddressTrackerPage"],
  ])("%s 라우트를 불러오면 %s를 그린다", async (path, pageName) => {
    const route = routes.find((candidate) => candidate.path === path);
    const lazy = route?.lazy;
    if (typeof lazy !== "function") throw new Error(`${path}에 lazy가 없다`);

    const loaded = await lazy();

    expect(loaded.Component?.name).toBe(pageName);
  });

  it("IP 주소 추적기 라우트에 첫 화면 조회 로더를 등록한다", () => {
    const route = routes.find(
      (candidate) => candidate.path === "/ip-address-tracker",
    );

    expect(route).toBeDefined();
    expect(route?.loader).toBeTypeOf("function");
  });

  it("IP 주소 추적기 라우트에 초기 대기 화면을 등록한다", () => {
    const route = routes.find(
      (candidate) => candidate.path === "/ip-address-tracker",
    );

    expect(route).toBeDefined();
    expect(route?.HydrateFallback).toBeTypeOf("function");
  });
});
