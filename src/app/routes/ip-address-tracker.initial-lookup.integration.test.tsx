import { render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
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

  const holdLookup = () => {
    const requests: URL[] = [];
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get("/api/ip-geolocation", async ({ request }) => {
        requests.push(new URL(request.url));
        await gate;
        return HttpResponse.json(lookupBody);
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

  it("IP 주소 추적기에 들어가면 화면을 그리기 전에 내 IP 조회를 시작하고 그 한 번의 조회 결과를 보여준다", async () => {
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

  it("첫 조회 응답을 기다리는 동안 조회 중 화면을 먼저 그리고 응답 뒤 네 항목을 보여준다", async () => {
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
});
