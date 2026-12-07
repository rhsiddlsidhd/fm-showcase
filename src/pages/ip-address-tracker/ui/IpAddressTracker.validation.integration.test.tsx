import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { loadInitialLookup } from "../api/lookup";
import type { IpifyResponse } from "../model/lookup-result";
import { setupTestServer } from "@/shared/test";
import { IpAddressTracker } from "./IpAddressTracker";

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

describe("IP 주소 추적기 입력 오류", () => {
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
