import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import forecastBerlin7d from "../api/fixtures/forecast-berlin-7d.json";
import { loadInitialForecast } from "../api/forecast";
import { setupTestServer } from "@/shared/test";
import { WeatherAppPage } from "../index";

const server = setupTestServer();

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

const createWeatherRouter = () =>
  createMemoryRouter(
    [
      {
        path: "/weather-app",
        loader: loadInitialForecast,
        Component: WeatherAppPage,
        HydrateFallback: () => <p role="status">Loading...</p>,
      },
    ],
    { initialEntries: ["/weather-app"] },
  );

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
    expect(Object.values(router.state.loaderData)).toEqual([
      { ok: true, data: forecastBerlin7d },
    ]);
    expect(screen.getAllByText("3°").length).toBeGreaterThan(0);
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
