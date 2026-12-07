import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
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
  await within(screen.getByRole("region", { name: "Map" })).findByRole("link", {
    name: /OpenStreetMap/,
  });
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
        { wait: initial.promise, respond: () => HttpResponse.json(searchBody) },
        { respond: () => new HttpResponse(null, { status }) },
        { wait: retry.promise, respond: () => HttpResponse.json(initialBody) },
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
      { wait: initial.promise, respond: () => HttpResponse.json(initialBody) },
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
        { wait: retry.promise, respond: () => HttpResponse.json(initialBody) },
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
