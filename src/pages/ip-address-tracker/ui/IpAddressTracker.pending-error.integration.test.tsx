import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { loadInitialLookup } from "../api/lookup";
import type { IpifyResponse } from "../model/lookup-result";
import { setupTestServer } from "@/shared/test";
import { IpAddressTracker } from "./IpAddressTracker";

const server = setupTestServer();
const LOOKUP_ERROR =
  "Something went wrong while looking up that address. Please try again.";
const SEARCH_INPUT = "192.212.174.101";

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
  ip: SEARCH_INPUT,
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

const holdLookup = () => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { gate, release };
};

const useSearchResponse = (respond: () => Response | Promise<Response>) => {
  const searches: URL[] = [];
  server.use(
    http.get("/api/ip-geolocation", ({ request }) => {
      const url = new URL(request.url);
      if (!url.search) return HttpResponse.json(initialBody);
      searches.push(url);
      return respond();
    }),
  );
  return searches;
};

const renderTracker = async () => {
  const user = userEvent.setup();
  render(<IpAddressTracker initialLookup={loadInitialLookup()} />);
  await screen.findByText("8.8.8.8", { selector: "dd" });
  return user;
};

const getSearchInput = () =>
  screen.getByRole("textbox", { name: "IP address or domain" });
const getSearchButton = () => screen.getByRole("button", { name: "Search" });

const submitSearch = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(getSearchInput(), SEARCH_INPUT);
  await user.click(getSearchButton());
};

// 장식 아이콘에 낭독용 이름을 추가하지 않고 설계에서 지정한 그림만 확인한다.
const getLoadingIcon = (button: HTMLElement) => {
  // eslint-disable-next-line testing-library/no-node-access
  return button.querySelector("svg.lucide-loader-circle");
};
const getArrowIcon = (button: HTMLElement) => {
  // eslint-disable-next-line testing-library/no-node-access
  return button.querySelector(
    'img[src="/ip-address-tracker/images/icon-arrow.svg"]',
  );
};

describe("IP 주소 추적기 검색 중 표시와 검색 실패", () => {
  it("검색 중에는 화살표 대신 로딩 아이콘을 보여주고 성공하면 화살표로 복구한다", async () => {
    const held = holdLookup();
    const searches = useSearchResponse(async () => {
      await held.gate;
      return HttpResponse.json(searchBody);
    });
    const user = await renderTracker();

    try {
      await submitSearch(user);
      await waitFor(() => expect(searches).toHaveLength(1));

      expect(getLoadingIcon(getSearchButton())).toBeVisible();
      expect(getArrowIcon(getSearchButton())).not.toBeInTheDocument();
    } finally {
      held.release();
      await screen.findByText(SEARCH_INPUT, { selector: "dd" });
    }

    expect(getLoadingIcon(getSearchButton())).not.toBeInTheDocument();
    expect(getArrowIcon(getSearchButton())).toBeVisible();
    expect(getSearchButton()).not.toHaveAttribute("aria-busy");
    expect(getSearchButton()).toBeEnabled();
  });

  it("검색이 실패하면 버튼의 조회 중 상태를 지우고 화살표로 복구한다", async () => {
    const held = holdLookup();
    const searches = useSearchResponse(async () => {
      await held.gate;
      return new HttpResponse(null, { status: 400 });
    });
    const user = await renderTracker();

    try {
      await submitSearch(user);
      await waitFor(() => expect(searches).toHaveLength(1));
      expect(getSearchButton()).toHaveAttribute("aria-busy", "true");
    } finally {
      held.release();
      expect(await screen.findByRole("alert")).toHaveTextContent(LOOKUP_ERROR);
    }

    expect(getSearchButton()).not.toHaveAttribute("aria-busy");
    expect(getLoadingIcon(getSearchButton())).not.toBeInTheDocument();
    expect(getArrowIcon(getSearchButton())).toBeVisible();
    expect(getSearchButton()).toBeEnabled();
  });
});
