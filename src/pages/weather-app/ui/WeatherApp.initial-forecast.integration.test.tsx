import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import forecastBerlin7d from "../api/fixtures/forecast-berlin-7d.json";
import { setupTestServer } from "@/shared/test";
import { weatherAppLoader } from "../@x/app";
import { WeatherAppPage } from "../index";

// 라우트 로더는 페이지 코드를 받기 전에 첫 날씨 요청을 시작한다.
// 페이지는 그 요청을 이어받아, 같은 날씨를 두 번 요청하지 않는다.
const server = setupTestServer();

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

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
  it("라우트 로더가 시작한 요청을 페이지가 이어받아 다시 요청하지 않는다", async () => {
    const requests = countForecastRequests();
    weatherAppLoader();
    render(<WeatherAppPage />);
    await screen.findByText("Berlin, Germany");

    expect(requests.count).toBe(1);
  });

  it("로더가 시작한 요청은 한 번만 이어받는다", async () => {
    const requests = countForecastRequests();
    weatherAppLoader();
    const { unmount } = render(<WeatherAppPage />);
    await screen.findByText("Berlin, Germany");
    unmount();

    render(<WeatherAppPage />);
    await screen.findByText("Berlin, Germany");

    expect(requests.count).toBe(2);
  });
});
