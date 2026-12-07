import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { loadInitialLookup } from "../api/lookup";
import type { IpifyResponse } from "../model/lookup-result";
import { setupTestServer } from "@/shared/test";
import { IpAddressTracker } from "./IpAddressTracker";

const server = setupTestServer();
const LOOKUP_URL = "/api/ip-geolocation";

// api-spec.md의 Country + City 예시와 lookup-search 사례에 근거한다.
const initialBody: IpifyResponse = {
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

const searchBody: IpifyResponse = {
  ip: "192.212.174.101",
  location: {
    city: "Brooklyn",
    region: "New York",
    postalCode: "10001",
    timezone: "-05:00",
    lat: 40.6782,
    lng: -73.9442,
  },
  isp: "SpaceX Starlink",
};

const useLookup = (body: IpifyResponse) => {
  const requests: URL[] = [];
  server.use(
    http.get(LOOKUP_URL, ({ request }) => {
      const url = new URL(request.url);
      requests.push(url);
      return HttpResponse.json(url.search ? body : initialBody);
    }),
  );
  return requests;
};

const renderTracker = async () => {
  const user = userEvent.setup();
  render(<IpAddressTracker initialLookup={loadInitialLookup()} />);
  await screen.findByText("IP Address", { selector: "dt" });
  return user;
};

const getSearchInput = () =>
  screen.getByRole("textbox", { name: "IP address or domain" });

const getResultValues = () =>
  screen.getAllByRole("definition").map((value) => value.textContent);

const expectSearchRequest = async (
  requests: URL[],
  parameter: "ipAddress" | "domain",
  value: string,
) => {
  await waitFor(() => expect(requests).toHaveLength(2));
  const request = requests[1]!;
  expect(request.origin).toBe(window.location.origin);
  expect(request.pathname).toBe("/api/ip-geolocation");
  expect([...request.searchParams]).toEqual([[parameter, value]]);
};

describe("IP 주소 추적기 검색 제출", () => {
  it.each([
    {
      name: "IPv4 주소를 입력하고 검색 버튼을 누르면 해당 주소의 결과로 카드를 바꾼다",
      input: "192.212.174.101",
      parameter: "ipAddress",
      body: searchBody,
      expected: [
        "192.212.174.101",
        "Brooklyn, New York 10001",
        "UTC -05:00",
        "SpaceX Starlink",
      ],
    },
    {
      name: "IPv6 주소를 검색하면 ipAddress로 요청하고 해당 주소의 결과를 보여준다",
      input: "2001:db8::1",
      parameter: "ipAddress",
      body: { ...initialBody, ip: "2001:db8::1" },
      expected: [
        "2001:db8::1",
        "Mountain View, California 94043",
        "UTC -07:00",
        "Google LLC",
      ],
    },
    {
      name: "도메인을 검색하면 domain으로 요청하고 해석된 IP의 결과를 보여준다",
      input: "example.com",
      parameter: "domain",
      body: { ...initialBody, ip: "192.0.2.1" },
      expected: [
        "192.0.2.1",
        "Mountain View, California 94043",
        "UTC -07:00",
        "Google LLC",
      ],
    },
    {
      name: "퓨니코드 도메인을 검색하면 domain으로 요청하고 해석된 IP의 결과를 보여준다",
      input: "xn--3e0b707e.kr",
      parameter: "domain",
      body: { ...initialBody, ip: "192.0.2.1" },
      expected: [
        "192.0.2.1",
        "Mountain View, California 94043",
        "UTC -07:00",
        "Google LLC",
      ],
    },
  ] as const)("$name", async ({ input, parameter, body, expected }) => {
    const requests = useLookup(body);
    const user = await renderTracker();

    await user.type(getSearchInput(), input);
    await user.click(screen.getByRole("button", { name: "Search" }));

    await expectSearchRequest(requests, parameter, input);
    await waitFor(() => expect(getResultValues()).toEqual(expected));
  });

  it("입력란에서 Enter를 누르면 검색 요청을 한 번 보내고 해당 결과로 카드를 바꾼다", async () => {
    const requests = useLookup(searchBody);
    const user = await renderTracker();

    await user.type(getSearchInput(), "192.212.174.101{Enter}");

    await expectSearchRequest(requests, "ipAddress", "192.212.174.101");
    await waitFor(() =>
      expect(getResultValues()).toEqual([
        "192.212.174.101",
        "Brooklyn, New York 10001",
        "UTC -05:00",
        "SpaceX Starlink",
      ]),
    );
  });

  it("입력 앞뒤 공백을 제거한 IP로 요청하고 해당 주소의 결과를 보여준다", async () => {
    const requests = useLookup(searchBody);
    const user = await renderTracker();

    await user.type(getSearchInput(), " 192.212.174.101 ");
    await user.click(screen.getByRole("button", { name: "Search" }));

    await expectSearchRequest(requests, "ipAddress", "192.212.174.101");
    await waitFor(() =>
      expect(getResultValues()).toEqual([
        "192.212.174.101",
        "Brooklyn, New York 10001",
        "UTC -05:00",
        "SpaceX Starlink",
      ]),
    );
  });

  it.each([
    ["공백 없는 입력", "192.212.174.101"],
    ["앞뒤 공백이 있는 입력", " 192.212.174.101 "],
  ])(
    "%s으로 검색에 성공해도 입력란에 원문을 그대로 남긴다",
    async (_, input) => {
      useLookup(searchBody);
      const user = await renderTracker();

      await user.type(getSearchInput(), input);
      await user.click(screen.getByRole("button", { name: "Search" }));

      // 이전 결과가 남은 상태에서 입력 유지 단언만 즉시 통과하지 않게 한다.
      await waitFor(() => expect(getResultValues()[0]).toBe("192.212.174.101"));
      expect(getSearchInput()).toHaveValue(input);
    },
  );
});
