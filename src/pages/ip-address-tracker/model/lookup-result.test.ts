import { describe, expect, it } from "vitest";
import { toLookupResult } from "./lookup-result";

// IPify Country + City 문서 예시와 설계안의 fixture 값을 사용한다.
const ipifyResponse = {
  ip: "8.8.8.8",
  location: {
    country: "US",
    region: "California",
    city: "Mountain View",
    lat: 37.40599,
    lng: -122.078514,
    postalCode: "94043",
    timezone: "-07:00",
    geonameId: 5375481,
  },
  domains: [
    "0d2.net",
    "003725.com",
    "0f6.b0094c.cn",
    "007515.com",
    "0guhi.jocose.cn",
  ],
  as: {
    asn: 15169,
    name: "Google LLC",
    route: "8.8.8.0/24",
    domain: "https://about.google/intl/en/",
    type: "Content",
  },
  isp: "Google LLC",
};

describe("조회 결과의 IP 주소", () => {
  it.each(["8.8.8.8", "2001:db8::1", "192.0.2.1"])(
    "응답 IP 주소 %s가 그대로 표시된다",
    (ip) => {
      expect(toLookupResult({ ...ipifyResponse, ip }).ip).toBe(ip);
    },
  );
});

describe("조회 결과의 위치", () => {
  it("도시와 줄이지 않은 지역 이름과 우편번호가 순서대로 표시된다", () => {
    expect(toLookupResult(ipifyResponse).location).toBe(
      "Mountain View, California 94043",
    );
  });

  it.each([
    {
      condition: "우편번호가 없으면",
      location: { city: "Mountain View", region: "California" },
      expected: "Mountain View, California",
    },
    {
      condition: "도시가 비고 우편번호가 없으면",
      location: { city: "", region: "California" },
      expected: "California",
    },
    {
      condition: "지역이 비면",
      location: { city: "Mountain View", region: "", postalCode: "94043" },
      expected: "Mountain View, 94043",
    },
    {
      condition: "지역과 우편번호가 비면",
      location: { city: "Mountain View", region: "", postalCode: "" },
      expected: "Mountain View",
    },
    {
      condition: "도시가 비면",
      location: { city: "", region: "California", postalCode: "94043" },
      expected: "California 94043",
    },
  ])(
    "$condition 빈 값의 구분자 없이 $expected로 표시된다",
    ({ location, expected }) => {
      expect(toLookupResult({ ...ipifyResponse, location }).location).toBe(
        expected,
      );
    },
  );

  it.each([
    {
      condition: "도시와 지역과 우편번호가 모두 빈 문자열이면",
      location: { city: "", region: "", postalCode: "" },
    },
    { condition: "도시와 지역과 우편번호가 모두 없으면", location: {} },
    {
      condition: "도시와 우편번호는 비고 지역이 없으면",
      location: { city: "", postalCode: "" },
    },
  ])("$condition 위치가 —로 표시된다", ({ location }) => {
    expect(toLookupResult({ ...ipifyResponse, location }).location).toBe("—");
  });
});

describe("조회 결과의 시간대", () => {
  it.each([
    { timezone: "-07:00", expected: "UTC -07:00" },
    { timezone: "+10:00", expected: "UTC +10:00" },
    { timezone: "+00:00", expected: "UTC +00:00" },
  ])("시간대 $timezone이 $expected로 표시된다", ({ timezone, expected }) => {
    const response = {
      ...ipifyResponse,
      location: { ...ipifyResponse.location, timezone },
    };

    expect(toLookupResult(response).timezone).toBe(expected);
  });

  it.each([
    { condition: "빈 문자열이면", location: { timezone: "" } },
    { condition: "없으면", location: {} },
  ])("시간대가 $condition —로 표시된다", ({ location }) => {
    expect(toLookupResult({ ...ipifyResponse, location }).timezone).toBe("—");
  });
});

describe("조회 결과의 제공자 빈 값", () => {
  it("제공자가 빈 문자열이면 —로 표시된다", () => {
    expect(toLookupResult({ ...ipifyResponse, isp: "" }).isp).toBe("—");
  });

  it("제공자 항목이 없으면 —로 표시된다", () => {
    const response = { ip: ipifyResponse.ip, location: ipifyResponse.location };

    expect(toLookupResult(response).isp).toBe("—");
  });
});

describe("조회 결과의 좌표", () => {
  it("응답의 위도와 경도가 지도 좌표로 전달된다", () => {
    expect(toLookupResult(ipifyResponse).coordinates).toEqual({
      latitude: 37.40599,
      longitude: -122.078514,
    });
  });

  it("위도가 없고 경도가 빈 문자열이어도 나머지 조회 항목은 유지된다", () => {
    const response = {
      ...ipifyResponse,
      location: {
        city: "Mountain View",
        region: "California",
        postalCode: "94043",
        timezone: "-07:00",
        lng: "",
      },
    };

    expect(toLookupResult(response)).toEqual({
      ip: "8.8.8.8",
      location: "Mountain View, California 94043",
      timezone: "UTC -07:00",
      isp: "Google LLC",
      coordinates: null,
    });
  });

  it.each([
    { condition: "위도만 없으면", location: { lng: -122.078514 } },
    { condition: "경도만 없으면", location: { lat: 37.40599 } },
    { condition: "위도와 경도가 모두 없으면", location: {} },
    {
      condition: "위도가 숫자 문자열이면",
      location: { lat: "37.4", lng: -122.078514 },
    },
    {
      condition: "경도가 숫자 문자열이면",
      location: { lat: 37.40599, lng: "-122.078514" },
    },
    {
      condition: "위도가 NaN이면",
      location: { lat: Number.NaN, lng: -122.078514 },
    },
    {
      condition: "경도가 NaN이면",
      location: { lat: 37.40599, lng: Number.NaN },
    },
    {
      condition: "위도가 무한대이면",
      location: { lat: Number.POSITIVE_INFINITY, lng: -122.078514 },
    },
    {
      condition: "경도가 음의 무한대이면",
      location: { lat: 37.40599, lng: Number.NEGATIVE_INFINITY },
    },
  ])("$condition 좌표가 없다", ({ location }) => {
    expect(
      toLookupResult({ ...ipifyResponse, location }).coordinates,
    ).toBeNull();
  });

  it("위도와 경도가 모두 0이면 유효한 좌표로 전달된다", () => {
    const response = {
      ...ipifyResponse,
      location: { ...ipifyResponse.location, lat: 0, lng: 0 },
    };

    expect(toLookupResult(response).coordinates).toEqual({
      latitude: 0,
      longitude: 0,
    });
  });
});
