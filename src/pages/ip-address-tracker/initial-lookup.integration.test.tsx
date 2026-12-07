import userEvent from "@testing-library/user-event";
import { render, screen, waitFor, within, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { StrictMode } from "react";
import { describe, expect, it, beforeAll, afterEach, vi } from "vitest";
import { loadInitialLookup } from "./api/lookup";
import type { IpifyResponse } from "./model/lookup-result";
import { setupTestServer } from "@/shared/test";
import { IpAddressTracker } from "./ui/IpAddressTracker";

describe("IP 주소 추적기 첫 화면", () => {
  const server = setupTestServer();
  const LOOKUP_URL = "/api/ip-geolocation";
  const LABELS = ["IP Address", "Location", "Timezone", "ISP"];

  // api-spec.md의 Country + City 예시에서 화면이 사용하는 필드다.
  const lookupBody: IpifyResponse = {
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

  const useLookup = (body = lookupBody, gate?: Promise<void>) => {
    const requests: URL[] = [];
    server.use(
      http.get(LOOKUP_URL, async ({ request }) => {
        requests.push(new URL(request.url));
        await gate;
        return HttpResponse.json(body);
      }),
    );
    return requests;
  };

  const holdLookup = () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    return { gate, release };
  };

  // 라우트 로더가 렌더 전에 시작한 요청을 같은 Promise로 넘긴다.
  // 계약: initialLookup: Promise<RequestResult<IpifyResponse>>.
  const renderTracker = () => {
    const initialLookup = loadInitialLookup();
    return render(<IpAddressTracker initialLookup={initialLookup} />);
  };

  const waitForResult = () =>
    screen.findByText("IP Address", { selector: "dt" });

  const getResultValue = (label: string) => {
    const terms = screen.getAllByRole("term");
    const index = terms.findIndex((term) => term.textContent === label);
    expect(index).toBeGreaterThanOrEqual(0);
    return screen.getAllByRole("definition")[index]!;
  };

  it("입력하지 않아도 검색 쿼리 없이 내 IP를 한 번 조회한다", async () => {
    const requests = useLookup();
    renderTracker();

    await waitForResult();

    expect(requests).toHaveLength(1);
    expect(requests[0]!.pathname).toBe("/api/ip-geolocation");
    expect(requests[0]!.search).toBe("");
  });

  it.each([
    ["IP Address", "8.8.8.8"],
    ["Location", "Mountain View, California 94043"],
    ["Timezone", "UTC -07:00"],
    ["ISP", "Google LLC"],
  ])("첫 조회가 성공하면 %s 항목에 %s를 보여준다", async (label, value) => {
    useLookup();
    renderTracker();

    await waitForResult();

    expect(getResultValue(label).textContent).toBe(value);
  });

  it("응답을 기다리는 동안 항목 대신 조회 중 문구를 보이고 성공하면 네 항목으로 바꾼다", async () => {
    const held = holdLookup();
    useLookup(lookupBody, held.gate);
    renderTracker();

    try {
      expect(
        screen.getByText("Looking up your IP address…"),
      ).toBeInTheDocument();
      expect(screen.queryAllByRole("term")).toHaveLength(0);
      expect(screen.queryAllByRole("definition")).toHaveLength(0);
      expect(
        screen.getByRole("textbox", { name: "IP address or domain" }),
      ).toBeEnabled();
      expect(screen.getByRole("button", { name: "Search" })).toBeEnabled();
    } finally {
      held.release();
    }

    await waitForResult();

    expect(
      screen.queryByText("Looking up your IP address…"),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual(
      LABELS,
    );
  });

  // 앱은 StrictMode로 실행한다(src/app/main.tsx). 개발 모드에서 두 번 mount돼도 같은 첫 조회를 쓴다.
  it("StrictMode에서 늦게 도착한 첫 조회 성공을 다시 조회하지 않고 네 항목으로 보여준다", async () => {
    const held = holdLookup();
    const requests = useLookup(lookupBody, held.gate);
    render(
      <StrictMode>
        <IpAddressTracker initialLookup={loadInitialLookup()} />
      </StrictMode>,
    );

    try {
      expect(screen.getByText("Looking up your IP address…")).toBeVisible();
      expect(screen.queryAllByRole("definition")).toHaveLength(0);
    } finally {
      held.release();
    }

    await waitForResult();

    expect(
      screen.getAllByRole("definition").map((value) => value.textContent),
    ).toEqual([
      "8.8.8.8",
      "Mountain View, California 94043",
      "UTC -07:00",
      "Google LLC",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0]!.search).toBe("");
  });

  it("조회 중과 성공 뒤 모두 입력란이 비어 있고 검색 안내 문구를 유지한다", async () => {
    const held = holdLookup();
    useLookup(lookupBody, held.gate);
    renderTracker();

    const input = screen.getByRole("textbox", { name: "IP address or domain" });
    try {
      expect(input).toHaveValue("");
      expect(input).toHaveAttribute(
        "placeholder",
        "Search for any IP address or domain",
      );
    } finally {
      held.release();
    }

    await waitForResult();

    expect(
      screen.getByRole("textbox", { name: "IP address or domain" }),
    ).toHaveValue("");
    expect(
      screen.getByPlaceholderText("Search for any IP address or domain"),
    ).toBe(input);
  });

  it("처음에는 비어 있는 상태 알림 하나를 유지하고 성공하면 조회 결과를 한 줄로 알린다", async () => {
    const held = holdLookup();
    useLookup(lookupBody, held.gate);
    renderTracker();

    const status = screen.getByRole("status");
    try {
      expect(screen.getAllByRole("status")).toHaveLength(1);
      expect(status).toBeEmptyDOMElement();
    } finally {
      held.release();
    }

    await waitFor(() =>
      expect(status.textContent?.trim()).toBe(
        "IP Address 8.8.8.8, Location Mountain View, California 94043, Timezone UTC -07:00, ISP Google LLC",
      ),
    );
    expect(screen.getAllByRole("status")).toEqual([status]);
  });

  it("검색 폼과 지도에 이름을 주고 결과를 순서가 있는 정의 목록으로 제공한다", async () => {
    useLookup();
    renderTracker();

    await waitForResult();

    const search = screen.getByRole("search");
    expect(search).toHaveProperty("tagName", "FORM");
    expect(
      within(search).getByRole("textbox", { name: "IP address or domain" }),
    ).toBeInTheDocument();
    expect(
      within(search).getByRole("button", { name: "Search" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Map" })).toBeInTheDocument();
    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual(
      LABELS,
    );
    for (const label of LABELS) {
      expect(
        screen.getByText(label, { selector: "dl dt" }),
      ).toBeInTheDocument();
    }
    expect(screen.getAllByRole("definition")).toHaveLength(4);
    for (const value of screen.getAllByRole("definition")) {
      expect(value).toHaveProperty("tagName", "DD");
    }
  });

  it("도시가 비고 우편번호가 누락되면 위치에 지역만 구분자 없이 보여준다", async () => {
    useLookup({
      ...lookupBody,
      location: {
        city: "",
        region: "California",
        timezone: "-07:00",
        lat: 37.40599,
        lng: -122.078514,
      },
    });
    renderTracker();

    await waitForResult();

    expect(getResultValue("Location").textContent).toBe("California");
  });

  it("위치와 시간대와 ISP가 비어도 라벨과 IP를 유지하고 빈 값 자리에 대시를 보여준다", async () => {
    useLookup({
      ip: "8.8.8.8",
      location: { city: "", timezone: "", lat: 37.40599, lng: -122.078514 },
    });
    renderTracker();

    await waitForResult();

    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual(
      LABELS,
    );
    expect(
      screen.getAllByRole("definition").map((value) => value.textContent),
    ).toEqual(["8.8.8.8", "—", "—", "—"]);
  });
});

describe("IP 주소 추적기 첫 화면 오류와 다시 시도", () => {
  const server = setupTestServer();

  // 지도 모듈(LeafletMap)은 lazy로 받는다. 조회를 붙잡아 둔 채 지도를 기다리는 단언이 모듈 로딩 시간
  // 때문에 요청 시간 제한(REQUEST_TIMEOUT_MS)을 넘기지 않도록 미리 받아 둔다.
  beforeAll(async () => {
    await import("./ui/LeafletMap");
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
    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual(
      ["IP Address", "Location", "Timezone", "ISP"],
    );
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

  // 앱은 StrictMode로 실행한다(src/app/main.tsx). 개발 모드에서 두 번 mount돼도 같은 첫 조회를 쓴다.
  it("StrictMode에서 늦게 도착한 첫 조회 실패를 조회 중에 멈추지 않고 실패 카드로 보여준다", async () => {
    const held = holdLookup();
    const requests: URL[] = [];
    server.use(
      http.get(LOOKUP_URL, async ({ request }) => {
        requests.push(new URL(request.url));
        await held.gate;
        return new HttpResponse(null, { status: 400 });
      }),
    );
    render(
      <StrictMode>
        <IpAddressTracker initialLookup={loadInitialLookup()} />
      </StrictMode>,
    );

    try {
      expect(screen.getByText("Looking up your IP address…")).toBeVisible();
    } finally {
      held.release();
    }

    await expectFailureCard();
    expect(
      screen.queryByText("Looking up your IP address…"),
    ).not.toBeInTheDocument();
    expect(requests).toHaveLength(1);
    expect(requests[0]!.search).toBe("");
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

describe("첫 조회 중 검색", () => {
  const server = setupTestServer();

  // 지도 모듈(LeafletMap)은 lazy로 받는다. 조회를 붙잡아 둔 채 지도를 기다리는 단언이 모듈 로딩 시간
  // 때문에 요청 시간 제한(REQUEST_TIMEOUT_MS)을 넘기지 않도록 미리 받아 둔다.
  beforeAll(async () => {
    await import("./ui/LeafletMap");
  }, 30_000);
  const INITIAL_ERROR =
    "Something went wrong while looking up your IP address. Please try again.";
  const LOOKING_UP = "Looking up your IP address…";
  const SEARCH_ERROR =
    "Something went wrong while looking up that address. Please try again.";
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

  let initialLookup: Promise<unknown> = Promise.resolve();
  const renderTracker = () => {
    const lookup = loadInitialLookup();
    initialLookup = lookup;
    pendingResponses.push(lookup);
    render(<IpAddressTracker initialLookup={lookup} />);
    return userEvent.setup();
  };
  // 붙잡아 둔 첫 조회만 풀고, 화면이 그 응답을 받아 처리할 때까지 기다린다.
  // 다른 요청은 붙잡힌 채로 두어야 하는 경합에서 쓴다.
  const releaseInitialLookup = async (gate: Gate) => {
    await act(async () => {
      gate.release();
      await initialLookup;
    });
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
  const searchValues = [
    "1.1.1.1",
    "Brooklyn, New York 10001",
    "UTC -05:00",
    "SpaceX Starlink",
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

  describe("IP 주소 추적기 첫 조회를 대체한 검색", () => {
    it.each([
      { status: 400, cardMessage: INITIAL_ERROR, formMessage: SEARCH_ERROR },
      {
        status: 429,
        cardMessage: RATE_LIMIT_ERROR,
        formMessage: RATE_LIMIT_ERROR,
      },
    ])(
      "첫 조회를 대체한 검색이 $status로 실패하면 실패 카드를 보이고 다시 시도 성공 뒤에도 폼 오류를 유지한다",
      async ({ status, cardMessage, formMessage }) => {
        const initial = holdLookup();
        const retry = holdLookup();
        const requests = useReplies([
          {
            wait: initial.promise,
            respond: () => HttpResponse.json(searchBody),
          },
          { respond: () => new HttpResponse(null, { status }) },
          {
            wait: retry.promise,
            respond: () => HttpResponse.json(initialBody),
          },
        ]);
        const user = renderTracker();
        await waitFor(() => expect(requests).toHaveLength(1));
        expect(screen.getByText(LOOKING_UP)).toBeVisible();

        await submitSearch(user, "1.1.1.1");

        await expectFailureCard(cardMessage);
        const formAlert = within(screen.getByRole("search")).getByRole("alert");
        expect(formAlert).toHaveTextContent(formMessage);
        expect(formAlert).toBeVisible();
        expect(requests).toHaveLength(2);

        await user.click(screen.getByRole("button", { name: "Try again" }));

        await waitFor(() => expect(requests).toHaveLength(3));
        expect(new URL(requests[2]!.url).search).toBe("");
        expect(screen.getByText(LOOKING_UP)).toBeVisible();
        expect(formAlert).toBeVisible();

        await releaseLookups(initial, retry);

        await waitFor(() => expect(getResultValues()).toEqual(initialValues));
        expect(screen.getAllByRole("term")).toHaveLength(4);
        expect(
          screen.queryByRole("button", { name: "Try again" }),
        ).not.toBeInTheDocument();
        expect(within(screen.getByRole("search")).getByRole("alert")).toBe(
          formAlert,
        );
        expect(formAlert).toHaveTextContent(formMessage);
        expect(getSearchInput()).toHaveValue("1.1.1.1");

        await submitSearch(user, "not a domain");

        expect(
          within(screen.getByRole("search")).getByRole("alert"),
        ).toHaveTextContent(FORMAT_ERROR);
        expect(screen.queryByText(formMessage)).not.toBeInTheDocument();
        expect(getResultValues()).toEqual(initialValues);
        expect(requests).toHaveLength(3);
      },
    );

    it.each([
      { name: "빈 값", input: "" },
      { name: "잘못된 값", input: "not a domain" },
    ])(
      "첫 조회를 대체한 검색 중 $name 제출 뒤 늦은 성공을 무시하고 실패 카드와 형식 오류를 유지한다",
      async ({ input }) => {
        const initial = holdLookup();
        const search = holdLookup();
        const respond = vi.fn(() => HttpResponse.json(searchBody));
        const requests = useReplies([
          {
            wait: initial.promise,
            respond: () => HttpResponse.json(initialBody),
          },
          { wait: search.promise, respond },
        ]);
        const user = renderTracker();
        await submitSearch(user, "1.1.1.1");
        await waitFor(() => expect(requests).toHaveLength(2));
        expect(requests[1]!.signal.aborted).toBe(false);
        expect(getSearchButton()).toHaveAttribute("aria-busy", "true");

        await submitSearch(user, input);

        expect(requests[1]!.signal.aborted).toBe(true);
        await expectFailureCard();
        expect(getSearchInput()).toHaveAttribute("aria-invalid", "true");
        expect(getSearchInput()).toHaveAccessibleDescription(FORMAT_ERROR);
        expect(
          within(screen.getByRole("search")).getByRole("alert"),
        ).toHaveTextContent(FORMAT_ERROR);
        expect(getSearchButton()).not.toHaveAttribute("aria-busy");
        expect(respond).not.toHaveBeenCalled();

        await releaseLookups(initial, search);

        expect(respond).toHaveBeenCalledOnce();
        await expectFailureCard();
        expect(
          within(screen.getByRole("search")).getByRole("alert"),
        ).toHaveTextContent(FORMAT_ERROR);
        expect(screen.queryByText(SEARCH_ERROR)).not.toBeInTheDocument();
        expect(getSearchInput()).toHaveValue(input);
        expect(requests).toHaveLength(2);
      },
    );

    it("첫 조회를 대체한 검색이 성공하면 오류 없이 검색 결과 네 항목을 보여준다", async () => {
      const initial = holdLookup();
      const requests = useReplies([
        {
          wait: initial.promise,
          respond: () => HttpResponse.json(initialBody),
        },
        { respond: () => HttpResponse.json(searchBody) },
      ]);
      const user = renderTracker();
      await waitFor(() => expect(requests).toHaveLength(1));
      expect(screen.getByText(LOOKING_UP)).toBeVisible();

      await submitSearch(user, "1.1.1.1");

      await waitFor(() => expect(getResultValues()).toEqual(searchValues));
      await releaseLookups(initial);

      expect(getResultValues()).toEqual(searchValues);
      expect(screen.getAllByRole("term")).toHaveLength(4);
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Try again" }),
      ).not.toBeInTheDocument();
      expect(requests).toHaveLength(2);
    });

    it("첫 조회를 대체한 검색이 성공한 뒤 첫 조회가 늦게 실패해도 오류 없이 검색 결과를 유지한다", async () => {
      const initial = holdLookup();
      useReplies([
        {
          wait: initial.promise,
          respond: () => new HttpResponse(null, { status: 502 }),
        },
        { respond: () => HttpResponse.json(searchBody) },
        // 서버 오류는 한 번 다시 요청한다(docs/spec/api-spec.md 실패 처리 기준).
        { respond: () => new HttpResponse(null, { status: 502 }) },
      ]);
      const user = renderTracker();

      await submitSearch(user, "1.1.1.1");
      await waitFor(() => expect(getResultValues()).toEqual(searchValues));

      await releaseInitialLookup(initial);

      expect(getResultValues()).toEqual(searchValues);
      expect(screen.getAllByRole("term")).toHaveLength(4);
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Try again" }),
      ).not.toBeInTheDocument();
      expect(getSearchButton()).not.toHaveAttribute("aria-busy");
    });

    it("첫 조회를 대체한 검색의 응답보다 첫 조회 성공이 먼저 와도 검색 중 표시를 유지하고 검색 결과를 보여준다", async () => {
      const initial = holdLookup();
      const search = holdLookup();
      const requests = useReplies([
        {
          wait: initial.promise,
          respond: () => HttpResponse.json(initialBody),
        },
        { wait: search.promise, respond: () => HttpResponse.json(searchBody) },
      ]);
      const user = renderTracker();
      await submitSearch(user, "1.1.1.1");
      await waitFor(() => expect(requests).toHaveLength(2));
      expect(getSearchButton()).toHaveAttribute("aria-busy", "true");

      await releaseInitialLookup(initial);

      expect(screen.getByText(LOOKING_UP)).toBeVisible();
      expect(screen.queryAllByRole("definition")).toHaveLength(0);
      expect(getSearchButton()).toHaveAttribute("aria-busy", "true");
      expect(screen.getByRole("status")).toHaveTextContent("Searching…");

      await releaseLookups(search);

      await waitFor(() => expect(getResultValues()).toEqual(searchValues));
      expect(getSearchButton()).not.toHaveAttribute("aria-busy");
      expect(requests).toHaveLength(2);
    });

    it.each(["첫 조회 먼저", "다시 시도 먼저"] as const)(
      "형식 오류 뒤 다시 시도하면 %s 응답되어도 다시 시도의 새 결과를 보여준다",
      async (order) => {
        const initial = holdLookup();
        const retry = holdLookup();
        const requests = useReplies([
          {
            wait: initial.promise,
            respond: () => HttpResponse.json(initialBody),
          },
          { wait: retry.promise, respond: () => HttpResponse.json(searchBody) },
        ]);
        const user = renderTracker();
        await waitFor(() => expect(requests).toHaveLength(1));
        await submitSearch(user, "");
        await expectFailureCard();

        await user.click(screen.getByRole("button", { name: "Try again" }));

        await waitFor(() => expect(requests).toHaveLength(2));
        expect(new URL(requests[1]!.url).search).toBe("");
        expect(screen.getByText(LOOKING_UP)).toBeVisible();
        if (order === "첫 조회 먼저") {
          await releaseInitialLookup(initial);
          expect(screen.getByText(LOOKING_UP)).toBeVisible();
          expect(screen.queryAllByRole("definition")).toHaveLength(0);
        }

        await act(async () => {
          retry.release();
          await retry.promise;
        });
        await waitFor(() => expect(getResultValues()).toEqual(searchValues));
        if (order === "다시 시도 먼저") {
          await releaseInitialLookup(initial);
        }

        expect(getResultValues()).toEqual(searchValues);
        expect(
          screen.queryByRole("button", { name: "Try again" }),
        ).not.toBeInTheDocument();
        // Try again은 검색 제출이 아니므로 폼 오류는 다음 제출까지 남는다.
        expect(
          within(screen.getByRole("search")).getByRole("alert"),
        ).toHaveTextContent(FORMAT_ERROR);
        expect(getSearchInput()).toHaveValue("");
        expect(requests).toHaveLength(2);
      },
    );
  });

  describe("IP 주소 추적기 첫 조회 실패 뒤 검색 중 다시 시도", () => {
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
});
