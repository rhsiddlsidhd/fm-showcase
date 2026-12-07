import forecastBerlin7d from "./api/fixtures/forecast-berlin-7d.json";
import { render, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { setupTestServer } from "@/shared/test";
import { WeatherApp } from "./ui/WeatherApp";

const server = setupTestServer();

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";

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

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// 글자 내용 전체가 parts를 이 순서로만 담은(사이에는 공백과 "/"만) 가장 안쪽 묶음을 찾는다.
// withImage면 이미지를 포함하는 묶음 중에서 고른다.
const getGroup = (parts: string[], { withImage = false } = {}) => {
  const pattern = new RegExp(
    `^\\s*${parts.map(escapeRegExp).join("[\\s/]*")}\\s*$`,
  );
  const groups = screen
    .getAllByText((_, element) => pattern.test(element?.textContent ?? ""))
    .filter(
      (group) => !withImage || within(group).queryAllByRole("img").length > 0,
    );
  expect(groups.length).toBeGreaterThan(0);
  return groups[groups.length - 1];
};

const DAY_ABBREVIATIONS = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/;

// 일별 한 칸: 요일 약어, 아이콘, 최고°/최저°.
const getDailyCell = (abbreviation: string, max: string, min: string) =>
  getGroup([abbreviation, max, min], { withImage: true });

describe("Daily forecast", () => {
  it("오늘부터 7일의 요일 약어를 날짜순으로 보여준다", async () => {
    useOpenMeteo(forecastBerlin7d);
    renderApp();
    await waitForBerlinWeather();

    expect(
      screen.getAllByText(DAY_ABBREVIATIONS).map((el) => el.textContent),
    ).toEqual(["Wed", "Thu", "Fri", "Sat", "Sun", "Mon", "Tue"]);
  });

  it.each([
    ["Wed", "Drizzle", "5°", "2°"],
    ["Thu", "Drizzle", "7°", "3°"],
    ["Fri", "Overcast", "8°", "3°"],
    ["Sat", "Overcast", "7°", "3°"],
    ["Sun", "Rain", "7°", "1°"],
    ["Mon", "Rain", "8°", "5°"],
    ["Tue", "Rain", "10°", "6°"],
  ])(
    "%s 칸에 %s 아이콘과 최고 %s·최저 %s를 보여준다",
    async (abbreviation, iconName, max, min) => {
      useOpenMeteo(forecastBerlin7d);
      renderApp();
      await waitForBerlinWeather();

      const cell = getDailyCell(abbreviation, max, min);

      expect(
        within(cell!).getByRole("img", { name: iconName }),
      ).toBeInTheDocument();
    },
  );
});
