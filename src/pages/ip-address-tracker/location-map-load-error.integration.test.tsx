import userEvent from "@testing-library/user-event";
import { render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { loadInitialLookup } from "./api/lookup";
import type { IpifyResponse } from "./model/lookup-result";
import { setupTestServer } from "@/shared/test";
import { IpAddressTracker } from "./ui/IpAddressTracker";

// 지도 모듈(LeafletMap)을 받지 못한 경우(배포 교체로 청크가 사라졌거나 네트워크 오류)를 흉내 낸다.
vi.mock("./ui/LeafletMap", () => {
  throw new Error("Failed to fetch dynamically imported module");
});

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

describe("IP 주소 추적기 지도 모듈 로딩 실패", () => {
  it("지도를 받지 못해도 지도 영역은 빈 채로 남고 정보 카드와 검색은 계속 동작한다", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const user = userEvent.setup();
    server.use(
      http.get(LOOKUP_URL, ({ request }) =>
        HttpResponse.json(
          new URL(request.url).searchParams.get("ipAddress") ===
            "192.212.174.101"
            ? searchBody
            : initialBody,
        ),
      ),
    );
    render(<IpAddressTracker initialLookup={loadInitialLookup()} />);

    try {
      await screen.findByText("8.8.8.8", { selector: "dd" });
      const map = screen.getByRole("region", { name: "Map" });
      await waitFor(() => expect(consoleError).toHaveBeenCalled());
      expect(map).toBeEmptyDOMElement();

      await user.type(
        screen.getByRole("textbox", { name: "IP address or domain" }),
        "192.212.174.101",
      );
      await user.click(screen.getByRole("button", { name: "Search" }));

      await screen.findByText("192.212.174.101", { selector: "dd" });
      expect(screen.getByRole("region", { name: "Map" })).toBe(map);
      expect(map).toBeEmptyDOMElement();
      expect(
        within(map).queryByRole("img", { name: "Location of the IP address" }),
      ).not.toBeInTheDocument();
    } finally {
      consoleError.mockRestore();
    }
  });
});
