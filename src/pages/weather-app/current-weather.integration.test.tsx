import forecastBerlin1d from "./api/fixtures/forecast-berlin-1d.json";
import forecastBerlin7d from "./api/fixtures/forecast-berlin-7d.json";
import userEvent from "@testing-library/user-event";
import geocodingNoCountry from "./api/fixtures/geocoding-no-country.json";
import { render, screen, within, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { setupTestServer } from "@/shared/test";
import { WeatherApp } from "./ui/WeatherApp";

describe("첫 화면", () => {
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

  // 현재 날씨 카드: 지역명·국가, 날짜, 아이콘, 기온.
  const getCurrentCard = (date: string, temperature: string) =>
    getGroup(["Berlin, Germany", date, temperature], { withImage: true });

  describe("날씨 앱 최초 진입", () => {
    it("검색하지 않아도 지역 검색 없이 Berlin 좌표로 7일 예보를 요청한다", async () => {
      const { forecastRequests, geocodingRequests } =
        useOpenMeteo(forecastBerlin1d);
      renderApp();

      await waitForBerlinWeather();

      expect(geocodingRequests).toHaveLength(0);
      expect(forecastRequests).toHaveLength(1);
      const params = forecastRequests[0]!.searchParams;
      expect(params.get("latitude")).toBe("52.52437");
      expect(params.get("longitude")).toBe("13.41053");
      expect(params.get("current")).toBe(
        "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,precipitation,weather_code",
      );
      expect(params.get("daily")).toBe(
        "weather_code,temperature_2m_max,temperature_2m_min",
      );
      expect(params.get("hourly")).toBe("temperature_2m,weather_code");
      expect(params.get("timezone")).toBe("auto");
      expect(params.get("forecast_days")).toBe("7");
      expect(params.has("temperature_unit")).toBe(false);
      expect(params.has("wind_speed_unit")).toBe(false);
      expect(params.has("precipitation_unit")).toBe(false);
    });

    it("예보 응답 전에는 로딩 상태를 보이고 응답 뒤 Berlin, Germany 날씨로 바뀐다", async () => {
      let releaseForecast!: () => void;
      const forecastGate = new Promise<void>((resolve) => {
        releaseForecast = resolve;
      });
      useOpenMeteo(forecastBerlin1d, { forecastGate });
      renderApp();

      expect(
        await screen.findByText("Loading...", { ignore: '[role="status"]' }),
      ).toBeInTheDocument();
      expect(screen.queryByText("Berlin, Germany")).not.toBeInTheDocument();

      releaseForecast();

      expect(await screen.findByText("Berlin, Germany")).toBeInTheDocument();
      expect(
        screen.queryByText("Loading...", { ignore: '[role="status"]' }),
      ).not.toBeInTheDocument();
    });

    it("Berlin 날씨가 처음 표시될 때 화면 낭독기 알림 영역은 비어 있다", async () => {
      useOpenMeteo(forecastBerlin1d);
      renderApp();

      await waitForBerlinWeather();

      expect(screen.getByRole("status").textContent?.trim()).toBe("");
    });
  });

  describe("현재 날씨 카드", () => {
    it("지역명·국가와 현지 날짜, 반올림한 기온을 함께 보여준다", async () => {
      useOpenMeteo(forecastBerlin1d);
      renderApp();
      await waitForBerlinWeather();

      expect(
        getCurrentCard("Wednesday, Nov 11, 2026", "2°"),
      ).toBeInTheDocument();
    });

    it("현재 날씨 코드 3을 흐림 아이콘과 대체 텍스트 Overcast로 보여준다", async () => {
      useOpenMeteo(forecastBerlin1d);
      renderApp();
      await waitForBerlinWeather();

      const card = getCurrentCard("Wednesday, Nov 11, 2026", "2°");
      const icon = within(card!).getByRole("img", { name: "Overcast" });

      expect(icon).toHaveAttribute(
        "src",
        "/weather-app/images/icon-overcast.webp",
      );
    });

    it.each([
      ["Feels Like", "-1°"],
      ["Humidity", "87%"],
      ["Wind", "8 km/h"],
      ["Precipitation", "0 mm"],
    ])("카드 아래 %s 지표에 %s를 보여준다", async (label, value) => {
      useOpenMeteo(forecastBerlin1d);
      renderApp();
      await waitForBerlinWeather();

      expect(getGroup([label, value])).toBeInTheDocument();
    });
  });
});

describe("국가 정보가 없는 지역 선택", () => {
  const server = setupTestServer();

  const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
  const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";

  // 알림 영역(role="status")을 뺀 화면 글자를 찾는다.
  const OUTSIDE_STATUS = { ignore: '[role="status"]' };

  // 지역 검색은 국가 정보가 없는 후보 하나만 돌려준다.
  const stubOpenMeteo = () => {
    server.use(
      http.get(FORECAST_URL, () => HttpResponse.json(forecastBerlin7d)),
      http.get(GEOCODING_URL, () => HttpResponse.json(geocodingNoCountry)),
    );
  };

  // 최초 진입 날씨가 표시된 뒤 Nowhere를 검색해 하나뿐인 후보를 고른다.
  const selectNowhere = async () => {
    stubOpenMeteo();
    const user = userEvent.setup();
    render(<WeatherApp initialForecast={undefined} />);
    await screen.findByText("Berlin, Germany");

    await user.type(screen.getByRole("combobox"), "Nowhere{Enter}");
    const listbox = await screen.findByRole("listbox");
    const options = within(listbox).getAllByRole("option");
    expect(options).toHaveLength(1);

    await user.click(options[0]!);
    await waitFor(() =>
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument(),
    );
  };

  it("현재 날씨 카드가 국가 없이 지역명 Nowhere만 보여주고 undefined는 화면에 없다", async () => {
    await selectNowhere();

    expect(
      await screen.findByText("Nowhere", OUTSIDE_STATUS),
    ).toBeInTheDocument();
    expect(screen.queryByText("Berlin, Germany")).not.toBeInTheDocument();
    expect(screen.queryByText(/undefined/)).not.toBeInTheDocument();
  });

  it("날씨 응답이 도착하면 알림 영역이 Weather for Nowhere를 알린다", async () => {
    await selectNowhere();

    const status = screen.getByRole("status");
    await waitFor(() =>
      expect(status.textContent?.trim()).toBe("Weather for Nowhere"),
    );
  });
});
