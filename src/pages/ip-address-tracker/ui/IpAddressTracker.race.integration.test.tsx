import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { loadInitialLookup } from "../api/lookup";
import type { IpifyResponse } from "../model/lookup-result";
import { setupTestServer } from "@/shared/test";
import { IpAddressTracker } from "./IpAddressTracker";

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
  expect(within(screen.getByRole("search")).getByRole("alert")).toBe(alerts[0]);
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
