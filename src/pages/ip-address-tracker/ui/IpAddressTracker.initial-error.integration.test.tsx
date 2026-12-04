import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, describe, expect, it } from "vitest";
import { loadInitialLookup } from "../api/lookup";
import type { IpifyResponse } from "../model/lookup-result";
import { setupTestServer } from "@/shared/test";
import { IpAddressTracker } from "./IpAddressTracker";

const server = setupTestServer();

// 지도 모듈(LeafletMap)은 lazy로 받는다. 조회를 붙잡아 둔 채 지도를 기다리는 단언이 모듈 로딩 시간
// 때문에 요청 시간 제한(REQUEST_TIMEOUT_MS)을 넘기지 않도록 미리 받아 둔다.
beforeAll(async () => {
  await import("./LeafletMap");
}, 30_000);
const LOOKUP_URL = "/api/ip-geolocation";
const INITIAL_ERROR =
  "Something went wrong while looking up your IP address. Please try again.";
const RATE_LIMIT_ERROR = "Too many requests. Please try again in a moment.";
const FORMAT_ERROR = "Enter a valid IPv4 address, IPv6 address, or domain.";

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

const retryBody: IpifyResponse = {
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

const holdLookup = () => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { gate, release };
};

const renderTracker = () => {
  const initialLookup = loadInitialLookup();
  render(<IpAddressTracker initialLookup={initialLookup} />);
  return initialLookup;
};

const getSearchInput = () =>
  screen.getByRole("textbox", { name: "IP address or domain" });

const expectFailureCard = async (message = INITIAL_ERROR) => {
  const error = await screen.findByText(message);
  expect(error).toBeVisible();
  const alert = screen
    .getAllByRole("alert")
    .find((element) => within(element).queryByText(message));
  expect(alert).toBeDefined();
  expect(
    within(alert!).getByRole("button", { name: "Try again" }),
  ).toBeVisible();
  expect(screen.queryAllByRole("term")).toHaveLength(0);
  expect(screen.queryAllByRole("definition")).toHaveLength(0);
  const map = screen.getByRole("region", { name: "Map" });
  // Leaflet은 lazy로 받으므로 지도가 붙은 뒤(출처 링크가 생긴 뒤)에 표식이 없는지 본다.
  await within(map).findByRole("link", { name: /OpenStreetMap/ });
  expect(
    within(map).queryByRole("img", { name: "Location of the IP address" }),
  ).not.toBeInTheDocument();
};

const expectRetryResult = async () => {
  await screen.findByText("192.212.174.101", { selector: "dd" });
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "IP Address",
    "Location",
    "Timezone",
    "ISP",
  ]);
  expect(
    screen.getAllByRole("definition").map((value) => value.textContent),
  ).toEqual([
    "192.212.174.101",
    "Brooklyn, New York 10001",
    "UTC -05:00",
    "SpaceX Starlink",
  ]);
  expect(screen.queryByText(INITIAL_ERROR)).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Try again" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText("Looking up your IP address…"),
  ).not.toBeInTheDocument();
};

describe("IP 주소 추적기 첫 화면 오류와 다시 시도", () => {
  it.each([400, 503])(
    "첫 조회가 %s로 실패하면 항목과 표식 대신 일반 오류와 다시 시도 버튼을 보여준다",
    async (status) => {
      server.use(
        http.get(LOOKUP_URL, () => new HttpResponse(null, { status })),
      );
      void renderTracker();

      await expectFailureCard();

      expect(screen.queryByText(RATE_LIMIT_ERROR)).not.toBeInTheDocument();
    },
  );

  it("첫 조회가 한도를 초과하면 일반 오류 대신 잠시 뒤 다시 하라는 문구를 보여준다", async () => {
    server.use(
      http.get(LOOKUP_URL, () => new HttpResponse(null, { status: 429 })),
    );
    void renderTracker();

    await expectFailureCard(RATE_LIMIT_ERROR);

    expect(screen.queryByText(INITIAL_ERROR)).not.toBeInTheDocument();
  });

  it("다시 시도를 누르면 검색 쿼리 없이 재조회하고 조회 중 표시를 거쳐 실패 카드를 결과로 바꾼다", async () => {
    const user = userEvent.setup();
    const held = holdLookup();
    const requests: URL[] = [];
    server.use(
      http.get(LOOKUP_URL, async ({ request }) => {
        requests.push(new URL(request.url));
        if (requests.length === 1) {
          return new HttpResponse(null, { status: 503 });
        }
        await held.gate;
        return HttpResponse.json(retryBody);
      }),
    );
    void renderTracker();

    try {
      await expectFailureCard();

      await user.click(screen.getByRole("button", { name: "Try again" }));

      await waitFor(() => expect(requests).toHaveLength(2));
      expect(requests.map((url) => url.search)).toEqual(["", ""]);
      expect(screen.getByText("Looking up your IP address…")).toBeVisible();
      expect(screen.queryByText(INITIAL_ERROR)).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Try again" }),
      ).not.toBeInTheDocument();
      expect(screen.queryAllByRole("term")).toHaveLength(0);
    } finally {
      held.release();
    }

    await expectRetryResult();
    expect(requests).toHaveLength(2);
  });

  it("첫 조회 중 빈 입력을 제출하면 폼 오류와 표식 없는 실패 카드를 함께 보여준다", async () => {
    const user = userEvent.setup();
    const held = holdLookup();
    const requests: URL[] = [];
    server.use(
      http.get(LOOKUP_URL, async ({ request }) => {
        requests.push(new URL(request.url));
        await held.gate;
        return HttpResponse.json(initialBody);
      }),
    );
    const initialLookup = renderTracker();

    try {
      await waitFor(() => expect(requests).toHaveLength(1));
      await user.click(screen.getByRole("button", { name: "Search" }));

      expect(getSearchInput()).toHaveAttribute("aria-invalid", "true");
      expect(getSearchInput()).toHaveAccessibleDescription(FORMAT_ERROR);
      expect(
        within(screen.getByRole("search")).getByRole("alert"),
      ).toHaveTextContent(FORMAT_ERROR);
      await expectFailureCard();
      expect(requests).toHaveLength(1);
    } finally {
      await act(async () => {
        held.release();
        await initialLookup;
      });
    }
  });

  it("첫 조회 중 잘못된 입력을 제출하면 늦은 성공을 무시하고 다시 시도의 새 결과를 보여준다", async () => {
    const user = userEvent.setup();
    const held = holdLookup();
    const requests: URL[] = [];
    server.use(
      http.get(LOOKUP_URL, async ({ request }) => {
        requests.push(new URL(request.url));
        if (requests.length === 1) {
          await held.gate;
          return HttpResponse.json(initialBody);
        }
        return HttpResponse.json(retryBody);
      }),
    );
    const initialLookup = renderTracker();

    try {
      await waitFor(() => expect(requests).toHaveLength(1));
      await user.type(getSearchInput(), "not a domain");
      await user.click(screen.getByRole("button", { name: "Search" }));

      await act(async () => {
        held.release();
        await initialLookup;
      });

      expect(getSearchInput()).toHaveAttribute("aria-invalid", "true");
      expect(getSearchInput()).toHaveAccessibleDescription(FORMAT_ERROR);
      await expectFailureCard();
      expect(
        screen.queryByText("8.8.8.8", { selector: "dd" }),
      ).not.toBeInTheDocument();
      expect(requests).toHaveLength(1);

      await user.click(screen.getByRole("button", { name: "Try again" }));

      await expectRetryResult();
      expect(requests.map((url) => url.search)).toEqual(["", ""]);
      // Try again은 검색 제출이 아니므로 폼 오류는 다음 제출까지 남는다.
      expect(getSearchInput()).toHaveAccessibleDescription(FORMAT_ERROR);
    } finally {
      held.release();
    }
  });
});
