import userEvent from "@testing-library/user-event";
import { render, screen, waitFor, act, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { StrictMode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { setupTestServer } from "@/shared/test";
import { routes } from "./index";

describe("IP 주소 추적기 라우트의 첫 조회", () => {
  const server = setupTestServer();

  // lazy 라우트가 처음 불러오는 페이지 모듈을 미리 받아 둔다. 첫 테스트가 모듈 로딩을 기다리는 사이
  // 붙잡아 둔 조회가 요청 시간 제한(REQUEST_TIMEOUT_MS)을 넘겨 재요청되지 않게 한다.
  beforeAll(async () => {
    await import("@/pages/ip-address-tracker");
  }, 30_000);
  const routers: ReturnType<typeof createMemoryRouter>[] = [];
  const LOADING = "Looking up your IP address…";
  const INITIAL_ERROR =
    "Something went wrong while looking up your IP address. Please try again.";

  // api-spec.md의 Country + City 예시에서 화면이 사용하는 필드다.
  const lookupBody = {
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

  afterEach(() => {
    for (const router of routers.splice(0)) router.dispose();
  });

  const createTrackerRouter = () => {
    const router = createMemoryRouter(routes, {
      initialEntries: ["/ip-address-tracker"],
    });
    routers.push(router);
    return router;
  };

  const holdLookup = (status = 200) => {
    const requests: URL[] = [];
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get("/api/ip-geolocation", async ({ request }) => {
        requests.push(new URL(request.url));
        await gate;
        return status === 200
          ? HttpResponse.json(lookupBody)
          : new HttpResponse(null, { status });
      }),
    );
    return { requests, release };
  };

  const expectResult = async () => {
    await screen.findByText("8.8.8.8", { selector: "dd" });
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
    expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
  };

  it("페이지를 그리기 전에 로더가 내 IP 조회를 시작하고 페이지는 같은 요청 결과를 보여준다", async () => {
    const held = holdLookup();
    const router = createTrackerRouter();

    try {
      await waitFor(() => expect(held.requests).toHaveLength(1));
      expect(held.requests[0]!.search).toBe("");

      render(<RouterProvider router={router} />);
      await screen.findByRole("heading", { name: "IP Address Tracker" });
    } finally {
      held.release();
    }

    await expectResult();
    expect(held.requests).toHaveLength(1);
  });

  it("로더 응답을 기다리는 동안 조회 중 화면을 먼저 그리고 응답 뒤 네 항목을 보여준다", async () => {
    const held = holdLookup();
    render(<RouterProvider router={createTrackerRouter()} />);

    try {
      expect(await screen.findByText(LOADING)).toBeVisible();
      expect(screen.queryAllByRole("term")).toHaveLength(0);
      expect(screen.queryAllByRole("definition")).toHaveLength(0);
    } finally {
      held.release();
    }

    await expectResult();
    expect(held.requests).toHaveLength(1);
  });

  it("StrictMode에서 로더의 지연된 성공을 중복 조회 없이 결과로 보여준다", async () => {
    const held = holdLookup();
    render(
      <StrictMode>
        <RouterProvider router={createTrackerRouter()} />
      </StrictMode>,
    );

    try {
      expect(await screen.findByText(LOADING)).toBeVisible();
      expect(screen.queryAllByRole("definition")).toHaveLength(0);
    } finally {
      held.release();
    }

    await expectResult();
    expect(held.requests).toHaveLength(1);
    expect(held.requests[0]!.search).toBe("");
  });

  it("StrictMode에서 로더의 지연된 실패를 조회 중에 멈추지 않고 다시 시도 가능한 오류로 보여준다", async () => {
    const held = holdLookup(400);
    render(
      <StrictMode>
        <RouterProvider router={createTrackerRouter()} />
      </StrictMode>,
    );

    try {
      expect(await screen.findByText(LOADING)).toBeVisible();
    } finally {
      held.release();
    }

    expect(await screen.findByRole("alert")).toHaveTextContent(INITIAL_ERROR);
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
    expect(screen.queryAllByRole("term")).toHaveLength(0);
    expect(screen.queryAllByRole("definition")).toHaveLength(0);
    expect(held.requests).toHaveLength(1);
    expect(held.requests[0]!.search).toBe("");
  });
});

describe("IP 주소 추적기 라우트의 늦은 첫 조회 응답", () => {
  const server = setupTestServer();

  // lazy 라우트가 처음 불러오는 페이지 모듈과, 페이지가 lazy로 받는 지도 모듈(LeafletMap)을 미리 받아 둔다.
  // 첫 테스트가 모듈 로딩을 기다리는 사이 붙잡아 둔 조회가 요청 시간 제한(REQUEST_TIMEOUT_MS)을 넘겨
  // 재요청되지 않게 한다.
  beforeAll(async () => {
    await import("@/pages/ip-address-tracker");
    await import("@/pages/ip-address-tracker/ui/LeafletMap");
  }, 30_000);
  const LOADING = "Looking up your IP address…";
  const INITIAL_ERROR =
    "Something went wrong while looking up your IP address. Please try again.";
  const FORMAT_ERROR = "Enter a valid IPv4 address, IPv6 address, or domain.";

  // api-spec.md의 Country + City 예시와 lookup-search 사례다. IP만 경합 시나리오에 맞춘다.
  const initialBody = {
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
  const searchBody = {
    ip: "9.9.9.9",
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
  const searchValues = [
    "9.9.9.9",
    "Brooklyn, New York 10001",
    "UTC -05:00",
    "SpaceX Starlink",
  ];

  type Gate = { promise: Promise<void>; release: () => void };
  type Reply = { wait?: Promise<void>; respond: () => Response };
  type TrackerRouter = ReturnType<typeof createMemoryRouter>;
  const gates: Gate[] = [];
  const routers: TrackerRouter[] = [];
  const pendingResponses: Promise<unknown>[] = [];

  const holdLookup = (): Gate => {
    let release = () => {};
    const promise = new Promise<void>((resolve) => {
      release = resolve;
    });
    const gate = { promise, release };
    gates.push(gate);
    return gate;
  };

  const useReplies = (replies: Reply[]) => {
    const requests: Request[] = [];
    server.use(
      http.get("/api/ip-geolocation", ({ request }) => {
        const reply = replies[requests.length];
        requests.push(request);
        if (!reply) throw new Error("예정하지 않은 조회 요청이 발생했다");
        const response = (async () => {
          await reply.wait;
          return reply.respond();
        })();
        pendingResponses.push(response);
        return response;
      }),
    );
    return requests;
  };

  const getInitialLookup = (router: TrackerRouter) => {
    const [loaderData] = Object.values(router.state.loaderData) as [
      { initialLookup: Promise<unknown> },
    ];
    return loaderData.initialLookup;
  };

  const renderTracker = async () => {
    const router = createMemoryRouter(routes, {
      initialEntries: ["/ip-address-tracker"],
    });
    routers.push(router);
    render(<RouterProvider router={router} />);
    expect(await screen.findByText(LOADING)).toBeVisible();
    pendingResponses.push(getInitialLookup(router));
    return { router, user: userEvent.setup() };
  };

  afterEach(async () => {
    await act(async () => {
      gates.splice(0).forEach((gate) => gate.release());
      await Promise.all(pendingResponses.splice(0));
    });
    routers.splice(0).forEach((router) => router.dispose());
  });

  const releaseLoader = async (router: TrackerRouter, gate: Gate) => {
    await act(async () => {
      gate.release();
      // HTTP 핸들러 종료뿐 아니라 로더 Promise 소비까지 기다린다.
      await getInitialLookup(router);
    });
  };
  const getSearchInput = () =>
    screen.getByRole("textbox", { name: "IP address or domain" });
  const getSearchButton = () => screen.getByRole("button", { name: "Search" });
  const getResultValues = () =>
    screen.getAllByRole("definition").map((value) => value.textContent);
  const submitSearch = async (
    user: ReturnType<typeof userEvent.setup>,
    input: string,
  ) => {
    if (input) await user.type(getSearchInput(), input);
    await user.click(getSearchButton());
  };
  // 지도(Leaflet)는 페이지 모듈과 따로 lazy로 받으므로, 지도가 붙은 뒤(출처 링크가 생긴 뒤)에 표식을 본다.
  const waitForMap = () =>
    within(screen.getByRole("region", { name: "Map" })).findByRole("link", {
      name: /OpenStreetMap/,
    });
  const expectSearchResult = async () => {
    await waitForMap();
    expect(getResultValues()).toEqual(searchValues);
    expect(screen.getAllByRole("term")).toHaveLength(4);
    expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Try again" }),
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Map" })).getAllByRole("img", {
        name: "Location of the IP address",
      }),
    ).toHaveLength(1);
  };
  const expectFormatFailure = async () => {
    await waitForMap();
    expect(screen.getByText(INITIAL_ERROR)).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(
      within(screen.getByRole("search")).getByRole("alert"),
    ).toHaveTextContent(FORMAT_ERROR);
    expect(getSearchInput()).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryAllByRole("definition")).toHaveLength(0);
    expect(screen.queryAllByRole("term")).toHaveLength(0);
    expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Map" })).queryByRole("img", {
        name: "Location of the IP address",
      }),
    ).not.toBeInTheDocument();
  };

  it.each(["성공", "실패"] as const)(
    "검색 성공 뒤 로더의 늦은 %s을 끝까지 받고도 검색 결과를 유지한다",
    async (outcome) => {
      const initial = holdLookup();
      const respond = vi.fn(() =>
        outcome === "성공"
          ? HttpResponse.json(initialBody)
          : new HttpResponse(null, { status: 502 }),
      );
      const requests = useReplies([
        { wait: initial.promise, respond },
        { respond: () => HttpResponse.json(searchBody) },
        { respond },
      ]);
      const { router, user } = await renderTracker();
      await waitFor(() => expect(requests).toHaveLength(1));

      await submitSearch(user, "9.9.9.9");

      await screen.findByText("9.9.9.9", { selector: "dd" });
      await expectSearchResult();
      expect(requests[0]!.signal.aborted).toBe(false);
      expect(respond).not.toHaveBeenCalled();
      expect(new URL(requests[1]!.url).searchParams.get("ipAddress")).toBe(
        "9.9.9.9",
      );

      await releaseLoader(router, initial);

      expect(respond).toHaveBeenCalledTimes(outcome === "성공" ? 1 : 2);
      expect(requests).toHaveLength(outcome === "성공" ? 2 : 3);
      expect(requests[0]!.signal.aborted).toBe(false);
      await expectSearchResult();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(getSearchButton()).not.toHaveAttribute("aria-busy");
    },
  );

  it("검색 응답보다 먼저 도착한 로더 성공을 무시하고 검색 중 표시를 유지한다", async () => {
    const initial = holdLookup();
    const search = holdLookup();
    const requests = useReplies([
      { wait: initial.promise, respond: () => HttpResponse.json(initialBody) },
      { wait: search.promise, respond: () => HttpResponse.json(searchBody) },
    ]);
    const { router, user } = await renderTracker();

    await submitSearch(user, "9.9.9.9");
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(getSearchButton()).toHaveAttribute("aria-busy", "true");

    await releaseLoader(router, initial);

    expect(screen.getByText(LOADING)).toBeVisible();
    expect(screen.queryAllByRole("definition")).toHaveLength(0);
    expect(getSearchButton()).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Searching…");
    expect(requests[0]!.signal.aborted).toBe(false);

    search.release();
    await screen.findByText("9.9.9.9", { selector: "dd" });

    await expectSearchResult();
    expect(getSearchButton()).not.toHaveAttribute("aria-busy");
    expect(requests).toHaveLength(2);
  });

  it.each([
    { name: "빈 값", input: "" },
    { name: "잘못된 값", input: "not a domain" },
  ])(
    "첫 조회 중 $name 제출 뒤 늦은 로더 성공이 실패 카드와 폼 오류를 덮지 않는다",
    async ({ input }) => {
      const initial = holdLookup();
      const respond = vi.fn(() => HttpResponse.json(initialBody));
      const requests = useReplies([{ wait: initial.promise, respond }]);
      const { router, user } = await renderTracker();
      await waitFor(() => expect(requests).toHaveLength(1));

      await submitSearch(user, input);

      await expectFormatFailure();
      expect(respond).not.toHaveBeenCalled();
      expect(requests[0]!.signal.aborted).toBe(false);

      await releaseLoader(router, initial);

      expect(respond).toHaveBeenCalledOnce();
      expect(requests[0]!.signal.aborted).toBe(false);
      await expectFormatFailure();
      expect(getSearchInput()).toHaveValue(input);
      expect(requests).toHaveLength(1);
    },
  );

  it.each(["로더 먼저", "다시 시도 먼저"] as const)(
    "형식 오류 뒤 다시 시도하면 %s 응답되어도 새 내 IP 결과를 유지한다",
    async (order) => {
      const initial = holdLookup();
      const retry = holdLookup();
      const respond = vi.fn(() => HttpResponse.json(initialBody));
      const requests = useReplies([
        { wait: initial.promise, respond },
        { wait: retry.promise, respond: () => HttpResponse.json(searchBody) },
      ]);
      const { router, user } = await renderTracker();
      await waitFor(() => expect(requests).toHaveLength(1));
      await submitSearch(user, "");
      await expectFormatFailure();

      await user.click(screen.getByRole("button", { name: "Try again" }));

      await waitFor(() => expect(requests).toHaveLength(2));
      expect(new URL(requests[1]!.url).search).toBe("");
      expect(screen.getByText(LOADING)).toBeVisible();
      if (order === "로더 먼저") {
        await releaseLoader(router, initial);
        expect(screen.getByText(LOADING)).toBeVisible();
        expect(screen.queryAllByRole("definition")).toHaveLength(0);
      }

      retry.release();
      await screen.findByText("9.9.9.9", { selector: "dd" });
      await expectSearchResult();
      if (order === "다시 시도 먼저") {
        expect(respond).not.toHaveBeenCalled();
        await releaseLoader(router, initial);
      }

      expect(respond).toHaveBeenCalledOnce();
      expect(requests[0]!.signal.aborted).toBe(false);
      await expectSearchResult();
      expect(
        within(screen.getByRole("search")).getByRole("alert"),
      ).toHaveTextContent(FORMAT_ERROR);
      expect(getSearchInput()).toHaveValue("");
      expect(requests).toHaveLength(2);
    },
  );
});
