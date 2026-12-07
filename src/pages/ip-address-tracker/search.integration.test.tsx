import userEvent from "@testing-library/user-event";
import { render, screen, waitFor, act, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, afterEach, beforeAll, vi } from "vitest";
import { loadInitialLookup } from "./api/lookup";
import type { IpifyResponse } from "./model/lookup-result";
import { setupTestServer } from "@/shared/test";
import { IpAddressTracker } from "./ui/IpAddressTracker";

describe("IP 주소 추적기 검색 제출", () => {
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

describe("IP 주소 추적기 입력 오류", () => {
  const server = setupTestServer();
  const FORMAT_ERROR = "Enter a valid IPv4 address, IPv6 address, or domain.";

  // 데이터 모델의 조회 결과 예시를 만드는 Country + City 응답이다.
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

  const useLookup = (searchGate?: Promise<void>) => {
    const requests: URL[] = [];
    server.use(
      http.get("/api/ip-geolocation", async ({ request }) => {
        const url = new URL(request.url);
        requests.push(url);
        if (url.search) await searchGate;
        return HttpResponse.json(initialBody);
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

  it.each([
    { name: "잘못된 주소를 검색하면", input: "not a domain", enter: false },
    { name: "빈 입력으로 검색하면", input: "", enter: false },
    { name: "공백만 입력하고 Enter를 누르면", input: "   ", enter: true },
    { name: "비ASCII 도메인을 검색하면", input: "한국.kr", enter: false },
  ])(
    "$name 요청 없이 입력에 연결된 오류를 알리고 이전 카드와 입력 원문을 유지한다",
    async ({ input, enter }) => {
      const requests = useLookup();
      const user = await renderTracker();
      if (input) await user.type(getSearchInput(), input);

      if (enter) {
        await user.keyboard("{Enter}");
      } else {
        await user.click(screen.getByRole("button", { name: "Search" }));
      }

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(FORMAT_ERROR);
      expect(alert).toBeVisible();
      expect(getSearchInput()).toHaveAttribute("aria-invalid", "true");
      expect(getSearchInput()).toHaveAttribute("aria-describedby");
      expect(getSearchInput()).toHaveAccessibleDescription(FORMAT_ERROR);
      expect(requests).toHaveLength(1);
      expect(
        screen.getAllByRole("definition").map((value) => value.textContent),
      ).toEqual([
        "8.8.8.8",
        "Mountain View, California 94043",
        "UTC -07:00",
        "Google LLC",
      ]);
      expect(getSearchInput()).toHaveValue(input);
    },
  );

  it("같은 형식 오류를 두 번 제출하면 새 오류 알림 요소로 다시 알린다", async () => {
    useLookup();
    const user = await renderTracker();
    await user.type(getSearchInput(), "not a domain");
    await user.click(screen.getByRole("button", { name: "Search" }));
    const firstAlert = await screen.findByRole("alert");
    expect(firstAlert).toHaveTextContent(FORMAT_ERROR);

    await user.click(screen.getByRole("button", { name: "Search" }));

    const secondAlert = screen.getByRole("alert");
    expect(secondAlert).toHaveTextContent(FORMAT_ERROR);
    expect(secondAlert).toBeVisible();
    expect(secondAlert).not.toBe(firstAlert);
    expect(firstAlert).not.toBeInTheDocument();
  });

  it("형식 오류 뒤 입력만 올바르게 고쳐도 다음 제출까지 오류를 남긴다", async () => {
    useLookup();
    const user = await renderTracker();
    await user.type(getSearchInput(), "not a domain");
    await user.click(screen.getByRole("button", { name: "Search" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(FORMAT_ERROR);

    await user.clear(getSearchInput());
    await user.type(getSearchInput(), "8.8.8.8");

    expect(screen.getByRole("alert")).toBe(alert);
    expect(alert).toBeVisible();
    expect(getSearchInput()).toHaveAttribute("aria-invalid", "true");
    expect(getSearchInput()).toHaveAccessibleDescription(FORMAT_ERROR);
  });

  it("형식 오류 뒤 올바른 값을 제출하면 응답을 기다리는 동안 오류와 입력 오류 연결을 지운다", async () => {
    let releaseSearch = () => {};
    const searchGate = new Promise<void>((resolve) => {
      releaseSearch = resolve;
    });
    const requests = useLookup(searchGate);
    const user = await renderTracker();

    try {
      await user.type(getSearchInput(), "not a domain");
      await user.click(screen.getByRole("button", { name: "Search" }));
      expect(await screen.findByRole("alert")).toHaveTextContent(FORMAT_ERROR);

      await user.clear(getSearchInput());
      await user.type(getSearchInput(), "8.8.8.8");
      await user.click(screen.getByRole("button", { name: "Search" }));

      await waitFor(() => expect(requests).toHaveLength(2));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(getSearchInput()).not.toHaveAttribute("aria-invalid");
      expect(getSearchInput()).not.toHaveAttribute("aria-describedby");
    } finally {
      releaseSearch();
    }
  });
});

describe("IP 주소 추적기 검색 중 표시와 검색 실패", () => {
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

describe("진행 중인 검색", () => {
  const server = setupTestServer();
  const FORMAT_ERROR = "Enter a valid IPv4 address, IPv6 address, or domain.";

  // api-spec.md의 Country + City 예시와 lookup-search 사례를 사용한다.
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
    ip: "1.1.1.1",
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

  type Gate = { promise: Promise<void>; release: () => void };
  type Reply = { wait?: Promise<void>; respond: () => Response };

  const openGates: Gate[] = [];
  const pendingResponses: Promise<void>[] = [];

  const holdLookup = (): Gate => {
    let release = () => {};
    const promise = new Promise<void>((resolve) => {
      release = resolve;
    });
    const gate = { promise, release };
    openGates.push(gate);
    return gate;
  };

  afterEach(async () => {
    await act(async () => {
      openGates.splice(0).forEach((gate) => gate.release());
      await Promise.all(pendingResponses.splice(0));
    });
  });

  const useSearchReplies = (replies: Reply[]) => {
    const searches: Request[] = [];
    server.use(
      http.get("/api/ip-geolocation", ({ request }) => {
        if (!new URL(request.url).search) return HttpResponse.json(initialBody);
        const reply = replies[searches.length];
        searches.push(request);
        if (!reply) throw new Error("예정하지 않은 검색 요청이 발생했다");
        const response = (async () => {
          await reply.wait;
          return reply.respond();
        })();
        const completed = response.then(() => undefined);
        pendingResponses.push(completed);
        return response;
      }),
    );
    return { searches };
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
  // 장식 아이콘은 접근 가능한 이름이 없어 기존 검색 중 테스트와 같은 방식으로 확인한다.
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

  const submitSearch = async (
    user: ReturnType<typeof userEvent.setup>,
    input: string,
  ) => {
    await user.clear(getSearchInput());
    if (input) await user.type(getSearchInput(), input);
    await user.click(getSearchButton());
  };

  const expectFormatErrorOnly = () => {
    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(1);
    expect(within(screen.getByRole("search")).getByRole("alert")).toBe(
      alerts[0],
    );
    expect(alerts[0]).toHaveTextContent(FORMAT_ERROR);
    expect(alerts[0]).toBeVisible();
    expect(getSearchInput()).toHaveAttribute("aria-invalid", "true");
    expect(getSearchInput()).toHaveAccessibleDescription(FORMAT_ERROR);
    expect(getSearchButton()).not.toHaveAttribute("aria-busy");
    expect(getLoadingIcon(getSearchButton())).not.toBeInTheDocument();
    expect(getArrowIcon(getSearchButton())).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Try again" }),
    ).not.toBeInTheDocument();
  };

  const getResultValues = () =>
    screen.getAllByRole("definition").map((value) => value.textContent);

  const initialValues = [
    "8.8.8.8",
    "Mountain View, California 94043",
    "UTC -07:00",
    "Google LLC",
  ];
  const searchValues = [
    "1.1.1.1",
    "Brooklyn, New York 10001",
    "UTC -05:00",
    "SpaceX Starlink",
  ];

  const releaseLookup = async (gate: Gate) => {
    await act(async () => {
      gate.release();
      await Promise.all(pendingResponses);
    });
  };

  describe("IP 주소 추적기 검색 중 형식 오류 알림", () => {
    it("검색 중 형식 오류를 제출하면 기존 상태 알림을 비우고 폼 오류로만 알린다", async () => {
      const held = holdLookup();
      const { searches } = useSearchReplies([
        { wait: held.promise, respond: () => HttpResponse.json(searchBody) },
      ]);
      const user = await renderTracker();
      const status = screen.getByRole("status");

      await submitSearch(user, "1.1.1.1");
      await waitFor(() => expect(searches).toHaveLength(1));
      expect(status).toHaveTextContent("Searching…");

      await submitSearch(user, "not a domain");

      expectFormatErrorOnly();
      expect(screen.getByRole("status")).toBe(status);
      expect(status).toBeEmptyDOMElement();
    });
  });

  describe("IP 주소 추적기 검색 요청 대체 경합", () => {
    it.each(["성공", "실패"] as const)(
      "새 검색이 이전 요청을 취소하고 늦은 %s 뒤에도 마지막 검색 결과만 보여준다",
      async (outcome) => {
        const held = holdLookup();
        const respond = vi.fn(() =>
          outcome === "성공"
            ? HttpResponse.json(searchBody)
            : new HttpResponse(null, { status: 400 }),
        );
        const { searches } = useSearchReplies([
          { wait: held.promise, respond },
          {
            respond: () => HttpResponse.json({ ...initialBody, ip: "9.9.9.9" }),
          },
        ]);
        const user = await renderTracker();

        await submitSearch(user, "1.1.1.1");
        await waitFor(() => expect(searches).toHaveLength(1));
        expect(searches[0]!.signal.aborted).toBe(false);
        expect(getSearchButton()).toHaveAttribute("aria-busy", "true");
        expect(getSearchButton()).toBeEnabled();
        expect(getResultValues()).toEqual(initialValues);

        await submitSearch(user, "9.9.9.9");

        await waitFor(() => expect(searches).toHaveLength(2));
        expect(searches[0]!.signal.aborted).toBe(true);
        expect(new URL(searches[1]!.url).searchParams.get("ipAddress")).toBe(
          "9.9.9.9",
        );
        const latestValues = [
          "9.9.9.9",
          "Mountain View, California 94043",
          "UTC -07:00",
          "Google LLC",
        ];
        await waitFor(() => expect(getResultValues()).toEqual(latestValues));
        expect(respond).not.toHaveBeenCalled();

        await releaseLookup(held);

        expect(respond).toHaveBeenCalledOnce();
        expect(getResultValues()).toEqual(latestValues);
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        expect(getSearchInput()).toHaveValue("9.9.9.9");
        expect(getSearchButton()).not.toHaveAttribute("aria-busy");
        expect(getLoadingIcon(getSearchButton())).not.toBeInTheDocument();
        expect(getArrowIcon(getSearchButton())).toBeVisible();
        expect(searches).toHaveLength(2);
      },
    );

    it.each([
      { name: "빈 값", input: "", outcome: "성공" },
      { name: "빈 값", input: "", outcome: "실패" },
      { name: "잘못된 값", input: "not a domain", outcome: "성공" },
      { name: "잘못된 값", input: "not a domain", outcome: "실패" },
    ])(
      "검색 중 $name 제출이 요청을 취소하고 늦은 $outcome 뒤에도 이전 카드와 형식 오류만 유지한다",
      async ({ input, outcome }) => {
        const held = holdLookup();
        const respond = vi.fn(() =>
          outcome === "성공"
            ? HttpResponse.json(searchBody)
            : new HttpResponse(null, { status: 400 }),
        );
        const { searches } = useSearchReplies([
          { wait: held.promise, respond },
        ]);
        const user = await renderTracker();

        await submitSearch(user, "1.1.1.1");
        await waitFor(() => expect(searches).toHaveLength(1));
        expect(searches[0]!.signal.aborted).toBe(false);
        expect(getSearchButton()).toHaveAttribute("aria-busy", "true");
        expect(getLoadingIcon(getSearchButton())).toBeVisible();

        await submitSearch(user, input);

        expect(searches[0]!.signal.aborted).toBe(true);
        expectFormatErrorOnly();
        expect(getResultValues()).toEqual(initialValues);
        expect(respond).not.toHaveBeenCalled();

        await releaseLookup(held);

        expect(respond).toHaveBeenCalledOnce();
        expectFormatErrorOnly();
        expect(getResultValues()).toEqual(initialValues);
        expect(getSearchInput()).toHaveValue(input);
        expect(searches).toHaveLength(1);
      },
    );

    it("두 번째 조회 성공 뒤 세 번째 검색 중 형식 오류를 제출하면 직전 성공 카드를 유지한다", async () => {
      const held = holdLookup();
      const respond = vi.fn(() =>
        HttpResponse.json({ ...initialBody, ip: "9.9.9.9" }),
      );
      const { searches } = useSearchReplies([
        { respond: () => HttpResponse.json(searchBody) },
        { wait: held.promise, respond },
      ]);
      const user = await renderTracker();

      await submitSearch(user, "1.1.1.1");
      await waitFor(() => expect(getResultValues()).toEqual(searchValues));
      await submitSearch(user, "9.9.9.9");
      await waitFor(() => expect(searches).toHaveLength(2));
      expect(searches[1]!.signal.aborted).toBe(false);
      expect(getSearchButton()).toHaveAttribute("aria-busy", "true");
      expect(getResultValues()).toEqual(searchValues);

      await submitSearch(user, "not a domain");

      expect(searches[1]!.signal.aborted).toBe(true);
      expectFormatErrorOnly();
      expect(getResultValues()).toEqual(searchValues);
      expect(respond).not.toHaveBeenCalled();

      await releaseLookup(held);

      expect(respond).toHaveBeenCalledOnce();
      expectFormatErrorOnly();
      expect(getResultValues()).toEqual(searchValues);
      expect(searches).toHaveLength(2);
    });
  });
});

describe("IP 주소 추적기 첫 조회 실패 뒤 검색 중 다시 시도", () => {
  const server = setupTestServer();

  // 지도 모듈(LeafletMap)은 lazy로 받는다. 조회를 붙잡아 둔 채 지도를 기다리는 단언이 모듈 로딩 시간
  // 때문에 요청 시간 제한(REQUEST_TIMEOUT_MS)을 넘기지 않도록 미리 받아 둔다.
  beforeAll(async () => {
    await import("./ui/LeafletMap");
  }, 30_000);
  const INITIAL_ERROR =
    "Something went wrong while looking up your IP address. Please try again.";
  const LOOKING_UP = "Looking up your IP address…";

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
    ip: "1.1.1.1",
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

  type Gate = { promise: Promise<void>; release: () => void };
  type Reply = { wait?: Promise<void>; respond: () => Response };
  const openGates: Gate[] = [];
  const pendingResponses: Promise<unknown>[] = [];

  const holdLookup = (): Gate => {
    let release = () => {};
    const promise = new Promise<void>((resolve) => {
      release = resolve;
    });
    const gate = { promise, release };
    openGates.push(gate);
    return gate;
  };

  afterEach(async () => {
    await act(async () => {
      openGates.splice(0).forEach((gate) => gate.release());
      await Promise.all(pendingResponses.splice(0));
    });
  });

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

  const renderTracker = () => {
    const initialLookup = loadInitialLookup();
    pendingResponses.push(initialLookup);
    render(<IpAddressTracker initialLookup={initialLookup} />);
    return userEvent.setup();
  };
  const getSearchInput = () =>
    screen.getByRole("textbox", { name: "IP address or domain" });
  const getSearchButton = () => screen.getByRole("button", { name: "Search" });
  // 장식 아이콘은 접근 가능한 이름이 없어 기존 검색 중 테스트와 같은 방식으로 확인한다.
  const getLoadingIcon = () => {
    // eslint-disable-next-line testing-library/no-node-access
    return getSearchButton().querySelector("svg.lucide-loader-circle");
  };
  const getArrowIcon = () => {
    // eslint-disable-next-line testing-library/no-node-access
    return getSearchButton().querySelector(
      'img[src="/ip-address-tracker/images/icon-arrow.svg"]',
    );
  };
  const getResultValues = () =>
    screen.getAllByRole("definition").map((value) => value.textContent);
  const initialValues = [
    "8.8.8.8",
    "Mountain View, California 94043",
    "UTC -07:00",
    "Google LLC",
  ];
  const releaseLookups = async (...gates: Gate[]) => {
    await act(async () => {
      gates.forEach((gate) => gate.release());
      await Promise.all(pendingResponses);
    });
  };
  const submitSearch = async (
    user: ReturnType<typeof userEvent.setup>,
    input: string,
  ) => {
    await user.clear(getSearchInput());
    if (input) await user.type(getSearchInput(), input);
    await user.click(getSearchButton());
  };
  const expectFailureCard = async (message = INITIAL_ERROR) => {
    await screen.findByRole("button", { name: "Try again" });
    const cardAlert = screen
      .getAllByRole("alert")
      .find((alert) =>
        within(alert).queryByRole("button", { name: "Try again" }),
      );
    expect(cardAlert).toBeDefined();
    expect(within(cardAlert!).getByText(message)).toBeVisible();
    expect(screen.queryAllByRole("term")).toHaveLength(0);
    expect(screen.queryAllByRole("definition")).toHaveLength(0);
    // Leaflet은 lazy로 받으므로 지도가 붙은 뒤(출처 링크가 생긴 뒤)에 표식이 없는지 본다.
    await within(screen.getByRole("region", { name: "Map" })).findByRole(
      "link",
      {
        name: /OpenStreetMap/,
      },
    );
    expect(
      within(screen.getByRole("region", { name: "Map" })).queryByRole("img", {
        name: "Location of the IP address",
      }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(LOOKING_UP)).not.toBeInTheDocument();
  };

  it.each(["성공", "실패"] as const)(
    "다시 시도가 검색을 취소하고 내 IP 결과를 보여준 뒤 늦은 검색 %s을 무시한다",
    async (outcome) => {
      const search = holdLookup();
      const retry = holdLookup();
      const respond = vi.fn(() =>
        outcome === "성공"
          ? HttpResponse.json(searchBody)
          : new HttpResponse(null, { status: 400 }),
      );
      const requests = useReplies([
        { respond: () => new HttpResponse(null, { status: 503 }) },
        { wait: search.promise, respond },
        {
          wait: retry.promise,
          respond: () => HttpResponse.json(initialBody),
        },
      ]);
      const user = renderTracker();
      await expectFailureCard();
      await submitSearch(user, "1.1.1.1");
      await waitFor(() => expect(requests).toHaveLength(2));
      expect(requests[1]!.signal.aborted).toBe(false);
      expect(getSearchButton()).toHaveAttribute("aria-busy", "true");
      expect(getLoadingIcon()).toBeVisible();

      await user.click(screen.getByRole("button", { name: "Try again" }));

      await waitFor(() => expect(requests).toHaveLength(3));
      expect(requests[1]!.signal.aborted).toBe(true);
      expect(new URL(requests[1]!.url).searchParams.get("ipAddress")).toBe(
        "1.1.1.1",
      );
      expect(new URL(requests[2]!.url).search).toBe("");
      expect(screen.getByText(LOOKING_UP)).toBeVisible();
      expect(screen.queryAllByRole("definition")).toHaveLength(0);
      expect(getSearchButton()).not.toHaveAttribute("aria-busy");
      expect(getLoadingIcon()).not.toBeInTheDocument();
      expect(getArrowIcon()).toBeVisible();
      expect(getSearchInput()).toHaveValue("1.1.1.1");

      await act(async () => {
        retry.release();
        await retry.promise;
      });
      await waitFor(() => expect(getResultValues()).toEqual(initialValues));
      expect(respond).not.toHaveBeenCalled();

      await releaseLookups(search);

      expect(respond).toHaveBeenCalledOnce();
      expect(getResultValues()).toEqual(initialValues);
      expect(
        screen.queryByText("1.1.1.1", { selector: "dd" }),
      ).not.toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(getSearchInput()).toHaveValue("1.1.1.1");
      expect(requests).toHaveLength(3);
    },
  );

  it("검색 중 다시 시도한 내 IP 조회가 실패하면 검색 결과 대신 실패 카드를 보여준다", async () => {
    const search = holdLookup();
    const retry = holdLookup();
    const requests = useReplies([
      { respond: () => new HttpResponse(null, { status: 503 }) },
      { wait: search.promise, respond: () => HttpResponse.json(searchBody) },
      {
        wait: retry.promise,
        respond: () => new HttpResponse(null, { status: 503 }),
      },
    ]);
    const user = renderTracker();
    await expectFailureCard();
    await submitSearch(user, "1.1.1.1");
    await waitFor(() => expect(requests).toHaveLength(2));

    await user.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => expect(requests).toHaveLength(3));
    expect(screen.getByText(LOOKING_UP)).toBeVisible();
    expect(new URL(requests[2]!.url).search).toBe("");

    await releaseLookups(search, retry);

    await expectFailureCard();
    expect(
      screen.queryByText("1.1.1.1", { selector: "dd" }),
    ).not.toBeInTheDocument();
    expect(getSearchInput()).toHaveValue("1.1.1.1");
    expect(requests).toHaveLength(3);
  });

  it("검색 중 다시 시도를 누르면 검색어를 그대로 두고 입력란으로 포커스를 옮긴다", async () => {
    const search = holdLookup();
    const retry = holdLookup();
    const requests = useReplies([
      { respond: () => new HttpResponse(null, { status: 503 }) },
      { wait: search.promise, respond: () => HttpResponse.json(searchBody) },
      { wait: retry.promise, respond: () => HttpResponse.json(initialBody) },
    ]);
    const user = renderTracker();
    await expectFailureCard();
    await submitSearch(user, "1.1.1.1");
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(getSearchInput()).toHaveValue("1.1.1.1");

    await user.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => expect(requests).toHaveLength(3));
    expect(screen.getByText(LOOKING_UP)).toBeVisible();
    expect(getSearchInput()).toHaveValue("1.1.1.1");
    expect(getSearchInput()).toHaveFocus();
  });
});
