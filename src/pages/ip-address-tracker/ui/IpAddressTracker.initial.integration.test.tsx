import { render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { loadInitialLookup } from "../api/lookup";
import type { IpifyResponse } from "../model/lookup-result";
import { setupTestServer } from "@/shared/test";
import { IpAddressTracker } from "./IpAddressTracker";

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

const waitForResult = () => screen.findByText("IP Address", { selector: "dt" });

const getResultValue = (label: string) => {
  const terms = screen.getAllByRole("term");
  const index = terms.findIndex((term) => term.textContent === label);
  expect(index).toBeGreaterThanOrEqual(0);
  return screen.getAllByRole("definition")[index]!;
};

describe("IP 주소 추적기 첫 화면", () => {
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
