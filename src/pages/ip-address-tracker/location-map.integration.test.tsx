import userEvent from "@testing-library/user-event";
import { render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { loadInitialLookup } from "./api/lookup";
import type { IpifyResponse } from "./model/lookup-result";
import { setupTestServer } from "@/shared/test";
import { IpAddressTracker } from "./ui/IpAddressTracker";

const server = setupTestServer();

// 지도 모듈(LeafletMap)은 lazy로 받는다. 첫 조회를 붙잡아 둔 채 지도를 기다리는 테스트가 모듈 로딩 시간
// 때문에 요청 시간 제한(REQUEST_TIMEOUT_MS)을 넘기지 않도록 미리 받아 둔다.
beforeAll(async () => {
  await import("./ui/LeafletMap");
}, 30_000);
const LOOKUP_URL = "/api/ip-geolocation";
const MARKER_NAME = "Location of the IP address";
const INITIAL_ERROR =
  "Something went wrong while looking up your IP address. Please try again.";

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

// api-spec.md의 lookup-no-coordinates 사례: lat 누락, lng 빈 문자열.
const noCoordinatesBody: IpifyResponse = {
  ip: "8.8.8.8",
  location: {
    city: "Mountain View",
    region: "California",
    postalCode: "94043",
    timezone: "-07:00",
    lng: "",
  },
  isp: "Google LLC",
};

const holdLookup = () => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { gate, release };
};

const renderTracker = () =>
  render(<IpAddressTracker initialLookup={loadInitialLookup()} />);

const getMap = () => screen.getByRole("region", { name: "Map" });

// Leaflet은 lazy로 받으므로, 지도가 붙은 뒤(출처 링크가 생긴 뒤)에 지도 내용을 확인한다.
const waitForMap = () =>
  within(getMap()).findByRole("link", { name: /OpenStreetMap/ });

const expectOneMarker = async () => {
  await waitFor(() =>
    expect(
      within(getMap()).getAllByRole("img", { name: MARKER_NAME }),
    ).toHaveLength(1),
  );
};

const expectNoMarker = async () => {
  await waitForMap();
  expect(
    within(getMap()).queryByRole("img", { name: MARKER_NAME }),
  ).not.toBeInTheDocument();
};

const expectAttribution = async () => {
  await waitForMap();
  const map = getMap();
  expect(map).toHaveTextContent("OpenStreetMap contributors");
  expect(
    within(map).getByRole("link", { name: /OpenStreetMap/ }),
  ).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
};

const expectNoCoordinatesResult = async () => {
  await screen.findByText("8.8.8.8", { selector: "dd" });
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "IP Address",
    "Location",
    "Timezone",
    "ISP",
  ]);
  expect(
    screen.getAllByRole("definition").map((value) => value.textContent),
  ).toEqual([
    "8.8.8.8",
    "Mountain View, California 94043",
    "UTC -07:00",
    "Google LLC",
  ]);
};

describe("IP 주소 추적기 지도", () => {
  it("첫 조회를 기다릴 때는 표식이 없다가 좌표 있는 결과가 오면 위치 표식 하나를 보여준다", async () => {
    const held = holdLookup();
    server.use(
      http.get(LOOKUP_URL, async () => {
        await held.gate;
        return HttpResponse.json(initialBody);
      }),
    );
    renderTracker();

    try {
      expect(screen.getByText("Looking up your IP address…")).toBeVisible();
      await expectNoMarker();
    } finally {
      held.release();
    }

    await screen.findByText("8.8.8.8", { selector: "dd" });
    await expectOneMarker();
  });

  it("좌표 있는 검색이 연속으로 성공해도 지도에 위치 표식을 하나만 보여준다", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(LOOKUP_URL, ({ request }) => {
        const ip = new URL(request.url).searchParams.get("ipAddress");
        return HttpResponse.json(
          ip === "192.212.174.101" ? searchBody : initialBody,
        );
      }),
    );
    renderTracker();
    await screen.findByText("8.8.8.8", { selector: "dd" });
    const input = screen.getByRole("textbox", { name: "IP address or domain" });

    await user.type(input, "192.212.174.101");
    await user.click(screen.getByRole("button", { name: "Search" }));
    await screen.findByText("192.212.174.101", { selector: "dd" });
    await expectOneMarker();

    await user.clear(input);
    await user.type(input, "8.8.8.8");
    await user.click(screen.getByRole("button", { name: "Search" }));
    await screen.findByText("8.8.8.8", { selector: "dd" });
    await expectOneMarker();
  });

  it("첫 화면의 지도에 OpenStreetMap 기여자 표기와 저작권 링크를 제공한다", async () => {
    const held = holdLookup();
    server.use(
      http.get(LOOKUP_URL, async () => {
        await held.gate;
        return HttpResponse.json(initialBody);
      }),
    );
    renderTracker();

    try {
      await expectAttribution();
    } finally {
      held.release();
      await screen.findByText("8.8.8.8", { selector: "dd" });
    }
  });

  it("첫 조회가 실패해도 지도에 OpenStreetMap 기여자 표기와 저작권 링크를 유지한다", async () => {
    server.use(
      http.get(LOOKUP_URL, () => new HttpResponse(null, { status: 400 })),
    );
    renderTracker();

    await screen.findByText(INITIAL_ERROR);

    await expectAttribution();
  });

  it("첫 조회가 실패하면 지도에 위치 표식이 없다", async () => {
    server.use(
      http.get(LOOKUP_URL, () => new HttpResponse(null, { status: 400 })),
    );
    renderTracker();

    await screen.findByText(INITIAL_ERROR);

    await expectNoMarker();
  });

  it("좌표 없는 첫 조회 결과는 카드 항목 넷을 표시하고 지도에 위치 표식이 없다", async () => {
    server.use(
      http.get(LOOKUP_URL, () => HttpResponse.json(noCoordinatesBody)),
    );
    renderTracker();

    await expectNoCoordinatesResult();

    await expectNoMarker();
  });

  it("좌표 있는 결과 뒤 좌표 없는 결과가 오면 카드를 바꾸고 이전 위치 표식을 지운다", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(LOOKUP_URL, ({ request }) =>
        HttpResponse.json(
          new URL(request.url).search ? noCoordinatesBody : searchBody,
        ),
      ),
    );
    renderTracker();
    await screen.findByText("192.212.174.101", { selector: "dd" });
    await expectOneMarker();

    await user.type(
      screen.getByRole("textbox", { name: "IP address or domain" }),
      "8.8.8.8",
    );
    await user.click(screen.getByRole("button", { name: "Search" }));

    await expectNoCoordinatesResult();
    await waitFor(expectNoMarker);
  });
});

describe("IP 주소 추적기 지도 모듈 로딩 실패", () => {
  afterEach(() => {
    vi.doUnmock("./ui/LeafletMap");
    vi.resetModules();
  });

  it("지도를 받지 못해도 지도 영역은 빈 채로 남고 정보 카드와 검색은 계속 동작한다", async () => {
    // 지도 모듈(LeafletMap)을 받지 못한 경우(배포 교체로 청크가 사라졌거나 네트워크 오류)를 흉내 낸다.
    // 이 테스트에만 적용하려고 모듈 캐시를 비우고 화면 모듈을 다시 받는다.
    vi.resetModules();
    vi.doMock("./ui/LeafletMap", () => {
      throw new Error("Failed to fetch dynamically imported module");
    });
    const { IpAddressTracker: TrackerWithoutMap } =
      await import("./ui/IpAddressTracker");
    const { loadInitialLookup: loadLookup } = await import("./api/lookup");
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
    render(<TrackerWithoutMap initialLookup={loadLookup()} />);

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
        within(map).queryByRole("img", { name: MARKER_NAME }),
      ).not.toBeInTheDocument();
    } finally {
      consoleError.mockRestore();
    }
  });
});
