import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { loadInitialLookup } from "../api/lookup";
import type { IpifyResponse } from "../model/lookup-result";
import { setupTestServer } from "@/shared/test";
import { IpAddressTracker } from "./IpAddressTracker";

const server = setupTestServer();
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
  expect(
    within(screen.getByRole("region", { name: "Map" })).queryByRole("img", {
      name: "Location of the IP address",
    }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText(LOOKING_UP)).not.toBeInTheDocument();
};

describe("IP 주소 추적기 첫 조회 실패 뒤 검색 중 다시 시도", () => {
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
