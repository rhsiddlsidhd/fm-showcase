import { render, screen } from "@testing-library/react";
import forecastBerlin7d from "./api/fixtures/forecast-berlin-7d.json";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { setupTestServer } from "@/shared/test";
import { WeatherApp } from "./ui/WeatherApp";

describe("이미지 접근성", () => {
  const server = setupTestServer();

  const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
  const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";

  const WEATHER_ICON_NAMES = [
    "Clear",
    "Partly cloudy",
    "Overcast",
    "Fog",
    "Drizzle",
    "Rain",
    "Snow",
    "Thunderstorm",
  ];

  type ForecastBody = Record<string, unknown>;

  // Forecast·Geocoding 대역을 등록하고 받은 요청을 모은다.
  const useOpenMeteo = (
    forecastBody: ForecastBody,
    options: { forecastGate?: Promise<void> } = {},
  ) => {
    const forecastRequests: URL[] = [];
    const geocodingRequests: URL[] = [];
    server.use(
      http.get(FORECAST_URL, async ({ request }) => {
        forecastRequests.push(new URL(request.url));
        await options.forecastGate;
        return HttpResponse.json(forecastBody);
      }),
      http.get(GEOCODING_URL, ({ request }) => {
        geocodingRequests.push(new URL(request.url));
        return HttpResponse.json({ generationtime_ms: 0.1 });
      }),
    );
    return { forecastRequests, geocodingRequests };
  };

  const renderApp = () => render(<WeatherApp initialForecast={undefined} />);

  const waitForBerlinWeather = () => screen.findByText("Berlin, Germany");

  it("로고는 Weather Now로 읽힌다", async () => {
    useOpenMeteo(forecastBerlin7d);
    renderApp();
    await waitForBerlinWeather();

    expect(
      screen.getByRole("img", { name: "Weather Now" }),
    ).toBeInTheDocument();
  });

  it("검색·Units·드롭다운 화살표 아이콘은 화면에 있지만 이름 있는 이미지로 낭독되지 않는다", async () => {
    useOpenMeteo(forecastBerlin7d);
    renderApp();
    await waitForBerlinWeather();

    expect(
      screen.getByPlaceholderText("Search for a place..."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Units" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Wednesday" }),
    ).toBeInTheDocument();

    // alt=""인 이미지는 presentation 역할로 접근성 트리에서 이름 없이 빠진다.
    const decorativeSources = screen
      .getAllByRole("presentation")
      .map((image) => image.getAttribute("src"));
    expect(decorativeSources).toEqual(
      expect.arrayContaining([
        "/weather-app/images/icon-search.svg",
        "/weather-app/images/icon-units.svg",
        "/weather-app/images/icon-dropdown.svg",
      ]),
    );

    const namedImages = screen
      .getAllByRole("img")
      .map((image) => image.getAttribute("alt"));
    for (const name of namedImages) {
      expect(["Weather Now", ...WEATHER_ICON_NAMES]).toContain(name);
    }
  });
});

describe("이미지 크기", () => {
  // 크기가 정해지지 않은 이미지는 로드되면서 자리가 커져 아래 내용을 민다(CLS).
  // 성능 측정에서 머리글의 아이콘이 로드되며 화면 전체가 밀린 것을 확인했다.
  // 화면의 모든 이미지는 로드 전에도 자리를 잡도록 width·height 속성을 가진다.
  const server = setupTestServer();

  const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

  const expectEveryImageSized = () => {
    // 장식 이미지(alt="")는 presentation 역할이라 img 역할과 함께 모은다.
    const images = [
      ...screen.queryAllByRole("img"),
      ...screen.queryAllByRole("presentation"),
    ].filter((element) => element.tagName === "IMG");
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) {
      const label = image.getAttribute("src") ?? "";
      expect(image.getAttribute("width"), `${label}의 width`).toMatch(/^\d+$/);
      expect(image.getAttribute("height"), `${label}의 height`).toMatch(
        /^\d+$/,
      );
    }
  };

  it("날씨가 표시된 화면의 모든 이미지는 width와 height 속성을 가진다", async () => {
    server.use(
      http.get(FORECAST_URL, () => HttpResponse.json(forecastBerlin7d)),
    );
    render(<WeatherApp initialForecast={undefined} />);
    await screen.findByText("Berlin, Germany");

    expectEveryImageSized();
  });

  it("오류 화면의 모든 이미지는 width와 height 속성을 가진다", async () => {
    server.use(
      http.get(FORECAST_URL, () =>
        HttpResponse.json({ error: true }, { status: 400 }),
      ),
    );
    render(<WeatherApp initialForecast={undefined} />);
    await screen.findByRole("button", { name: "Retry" });

    expectEveryImageSized();
  });
});
