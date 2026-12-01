import { render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { StrictMode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { setupTestServer } from "@/shared/test";
import { routes } from "./index";

const server = setupTestServer();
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
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "IP Address",
    "Location",
    "Timezone",
    "ISP",
  ]);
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

describe("IP 주소 추적기 라우트의 첫 조회", () => {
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
