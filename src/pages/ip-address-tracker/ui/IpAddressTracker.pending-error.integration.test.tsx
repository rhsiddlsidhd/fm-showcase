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
const RATE_LIMIT_ERROR = "Too many requests. Please try again in a moment.";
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

  it("검색 응답을 기다리는 동안 이전 카드와 지도 영역과 입력을 유지한다", async () => {
    const held = holdLookup();
    const searches = useSearchResponse(async () => {
      await held.gate;
      return HttpResponse.json(searchBody);
    });
    const user = await renderTracker();
    const map = screen.getByRole("region", { name: "Map" });
    expect(map).toBeVisible();

    try {
      await submitSearch(user);
      await waitFor(() => expect(searches).toHaveLength(1));

      expect(
        screen.getAllByRole("definition").map((value) => value.textContent),
      ).toEqual([
        "8.8.8.8",
        "Mountain View, California 94043",
        "UTC -07:00",
        "Google LLC",
      ]);
      expect(screen.getByRole("region", { name: "Map" })).toBe(map);
      expect(map).toBeVisible();
      expect(getSearchInput()).toHaveValue(SEARCH_INPUT);
      expect(
        screen.queryByText("Looking up your IP address…"),
      ).not.toBeInTheDocument();
    } finally {
      held.release();
      await screen.findByText(SEARCH_INPUT, { selector: "dd" });
    }
  });

  it("검색 응답을 기다리는 동안 검색 버튼이 활성 상태로 조회 중임을 알린다", async () => {
    const held = holdLookup();
    const searches = useSearchResponse(async () => {
      await held.gate;
      return HttpResponse.json(searchBody);
    });
    const user = await renderTracker();

    try {
      await submitSearch(user);
      await waitFor(() => expect(searches).toHaveLength(1));

      expect(getSearchButton()).toBeEnabled();
      expect(getSearchButton()).toHaveAttribute("aria-busy", "true");
    } finally {
      held.release();
      await screen.findByText(SEARCH_INPUT, { selector: "dd" });
    }
  });

  it("같은 상태 알림 요소에서 검색 중 문구를 성공한 결과 요약으로 바꾼다", async () => {
    const held = holdLookup();
    const searches = useSearchResponse(async () => {
      await held.gate;
      return HttpResponse.json(searchBody);
    });
    const user = await renderTracker();
    const status = screen.getByRole("status");

    try {
      await submitSearch(user);
      await waitFor(() => expect(searches).toHaveLength(1));

      expect(screen.getAllByRole("status")).toHaveLength(1);
      expect(screen.getByRole("status")).toBe(status);
      expect(status.textContent?.trim()).toBe("Searching…");
    } finally {
      held.release();
      await screen.findByText(SEARCH_INPUT, { selector: "dd" });
    }

    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status")).toBe(status);
    expect(status.textContent?.trim()).toBe(
      "IP Address 192.212.174.101, Location Brooklyn, New York 10001, Timezone UTC -05:00, ISP SpaceX Starlink",
    );
  });

  it.each([
    { status: 400, count: 1 },
    { status: 502, count: 2 },
    { status: 503, count: 1 },
  ])(
    "검색이 $status로 실패하면 요청 $count회 뒤 일반 실패 문구를 보여준다",
    async ({ status, count }) => {
      const searches = useSearchResponse(
        () => new HttpResponse(null, { status }),
      );
      const user = await renderTracker();

      await submitSearch(user);

      const alert = await screen.findByRole("alert");
      expect(alert).toBeVisible();
      expect(alert).toHaveTextContent(LOOKUP_ERROR);
      expect(screen.queryByText(RATE_LIMIT_ERROR)).not.toBeInTheDocument();
      expect(searches).toHaveLength(count);
    },
  );

  it("검색 한도를 초과하면 재시도 없이 잠시 뒤 다시 하라는 문구를 보여준다", async () => {
    const searches = useSearchResponse(
      () => new HttpResponse(null, { status: 429 }),
    );
    const user = await renderTracker();

    await submitSearch(user);

    const alert = await screen.findByRole("alert");
    expect(alert).toBeVisible();
    expect(alert).toHaveTextContent(RATE_LIMIT_ERROR);
    expect(screen.queryByText(LOOKUP_ERROR)).not.toBeInTheDocument();
    expect(searches).toHaveLength(1);
  });

  it("검색이 실패해도 이전 카드의 네 항목과 공백을 포함한 입력 원문을 유지한다", async () => {
    useSearchResponse(() => new HttpResponse(null, { status: 400 }));
    const user = await renderTracker();
    const input = " 192.212.174.101 ";

    await user.type(getSearchInput(), input);
    await user.click(getSearchButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(LOOKUP_ERROR);

    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual(
      ["IP Address", "Location", "Timezone", "ISP"],
    );
    expect(
      screen.getAllByRole("definition").map((value) => value.textContent),
    ).toEqual([
      "8.8.8.8",
      "Mountain View, California 94043",
      "UTC -07:00",
      "Google LLC",
    ]);
    expect(getSearchInput()).toHaveValue(input);
  });

  it("검색 실패는 오류 알림으로 전달하고 기존 상태 알림의 검색 중 문구는 비운다", async () => {
    const held = holdLookup();
    const searches = useSearchResponse(async () => {
      await held.gate;
      return new HttpResponse(null, { status: 400 });
    });
    const user = await renderTracker();
    const status = screen.getByRole("status");

    try {
      await submitSearch(user);
      await waitFor(() => expect(searches).toHaveLength(1));
      expect(status.textContent?.trim()).toBe("Searching…");
    } finally {
      held.release();
    }

    const alert = await screen.findByRole("alert");
    expect(alert).toBeVisible();
    expect(alert).toHaveTextContent(LOOKUP_ERROR);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toBeEmptyDOMElement();
  });

  it("검색 실패 뒤 다시 검색해 성공하면 오류를 지우고 새 결과를 보여준다", async () => {
    const searches = useSearchResponse(() =>
      searches.length === 1
        ? new HttpResponse(null, { status: 400 })
        : HttpResponse.json(searchBody),
    );
    const user = await renderTracker();
    await user.type(getSearchInput(), "example.com");
    await user.click(getSearchButton());
    const alert = await screen.findByRole("alert");
    expect(alert).toBeVisible();
    expect(alert).toHaveTextContent(LOOKUP_ERROR);

    await user.clear(getSearchInput());
    await submitSearch(user);
    await screen.findByText(SEARCH_INPUT, { selector: "dd" });

    expect(searches).toHaveLength(2);
    expect(
      screen.getAllByRole("definition").map((value) => value.textContent),
    ).toEqual([
      "192.212.174.101",
      "Brooklyn, New York 10001",
      "UTC -05:00",
      "SpaceX Starlink",
    ]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText(LOOKUP_ERROR)).not.toBeInTheDocument();
  });
});
