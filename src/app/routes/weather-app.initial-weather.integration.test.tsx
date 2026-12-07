import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeAll, describe, expect, it } from "vitest";
import forecastBerlin7d from "@/pages/weather-app/api/fixtures/forecast-berlin-7d.json";
import { setupTestServer } from "@/shared/test";
import { routes } from "./index";

const server = setupTestServer();

// lazy 라우트가 처음 불러오는 페이지 모듈을 미리 받아 둔다. 병렬 실행 부하에서 첫 테스트가
// 모듈 로딩까지 기다리느라 첫 화면 대기 시간을 넘기지 않게 한다.
beforeAll(async () => {
  await import("@/pages/weather-app");
}, 30_000);

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

const createWeatherRouter = () =>
  createMemoryRouter(routes, { initialEntries: ["/weather-app"] });

const countForecastRequests = () => {
  const counter = { count: 0 };
  server.use(
    http.get(FORECAST_URL, () => {
      counter.count += 1;
      return HttpResponse.json(forecastBerlin7d);
    }),
  );
  return counter;
};

describe("첫 날씨 요청", () => {
  it("라우트 로더가 받은 날씨를 페이지의 첫 화면에 전달하고 중복 요청하지 않는다", async () => {
    const requests = countForecastRequests();
    const router = createWeatherRouter();
    render(<RouterProvider router={router} />);
    await screen.findByText("Berlin, Germany", {}, { timeout: 5000 });

    expect(requests.count).toBe(1);
    const [loaderData] = Object.values(router.state.loaderData) as [
      { forecast: Promise<unknown> },
    ];
    await expect(loaderData.forecast).resolves.toEqual({
      ok: true,
      data: forecastBerlin7d,
    });
    expect(screen.getAllByText("3°").length).toBeGreaterThan(0);
  });

  it("날씨 응답이 오기 전에 페이지를 그리고 응답이 오면 날씨를 채운다", async () => {
    let respond = () => {};
    const responded = new Promise<void>((resolve) => {
      respond = resolve;
    });
    let requests = 0;
    server.use(
      http.get(FORECAST_URL, async () => {
        requests += 1;
        await responded;
        return HttpResponse.json(forecastBerlin7d);
      }),
    );
    render(<RouterProvider router={createWeatherRouter()} />);

    expect(
      await screen.findByRole(
        "heading",
        { name: "How's the sky looking today?" },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Berlin, Germany")).not.toBeInTheDocument();

    respond();
    expect(await screen.findByText("Berlin, Germany")).toBeInTheDocument();
    expect(requests).toBe(1);
  });

  it("초기 요청이 한도 초과로 실패하면 오류를 보이고 Retry로 다시 요청한다", async () => {
    let requests = 0;
    server.use(
      http.get(FORECAST_URL, () => {
        requests += 1;
        return requests === 1
          ? HttpResponse.json({}, { status: 429 })
          : HttpResponse.json(forecastBerlin7d);
      }),
    );
    const router = createWeatherRouter();
    render(<RouterProvider router={router} />);

    expect(await screen.findByText(/Too many requests/)).toBeInTheDocument();
    expect(requests).toBe(1);

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Berlin, Germany")).toBeInTheDocument();
    expect(requests).toBe(2);
  });
});
