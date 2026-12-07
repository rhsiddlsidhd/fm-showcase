import { describe, expect, it } from "vitest";
import vercelConfig from "../../../vercel.json";

describe("IP 주소 추적기 배포 설정", () => {
  it("API 요청은 리라이트하지 않고 페이지 요청은 index.html로 보낸다", () => {
    // 검증 설계가 허용한 괄호 그룹 정규식 패턴을 경로 전체에 대조한다.
    const rewrites = vercelConfig.rewrites.map(({ source, destination }) => ({
      pattern: new RegExp("^" + source + "$"),
      destination,
    }));

    expect(
      rewrites.some(({ pattern }) => pattern.test("/api/ip-geolocation")),
    ).toBe(false);
    expect(
      rewrites.find(({ pattern }) => pattern.test("/ip-address-tracker"))
        ?.destination,
    ).toBe("/index.html");
  });

  it("지도 타일 이미지는 허용하고 브라우저의 IPify 직접 연결은 허용하지 않는다", () => {
    const csp = vercelConfig.headers
      .filter(({ source }) =>
        new RegExp("^" + source + "$").test("/ip-address-tracker"),
      )
      .flatMap(({ headers }) => headers)
      .find(
        ({ key }) => key.toLowerCase() === "content-security-policy",
      )?.value;
    const directives =
      csp?.split(";").map((directive) => directive.trim().split(/\s+/)) ?? [];
    const imageSources = directives.find(([name]) => name === "img-src");
    const connectSources = directives.find(([name]) => name === "connect-src");

    expect(imageSources).toContain("https://tile.openstreetmap.org");
    expect(connectSources).toBeDefined();
    expect(connectSources?.join(" ")).not.toMatch(/ipify\.org/i);
  });
});
