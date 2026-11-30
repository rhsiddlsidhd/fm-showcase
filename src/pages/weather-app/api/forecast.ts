import { requestJson, type RequestResult } from "@/shared/api";
import { BERLIN } from "../model/place";

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

export type Forecast = {
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    precipitation: number;
    weather_code: number;
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
  };
};

export async function fetchForecast(
  coordinates: { latitude: number; longitude: number },
  signal?: AbortSignal,
): Promise<RequestResult<Forecast>> {
  const url = new URL(FORECAST_URL);
  url.search = new URLSearchParams({
    latitude: String(coordinates.latitude),
    longitude: String(coordinates.longitude),
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,precipitation,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    hourly: "temperature_2m,weather_code",
    timezone: "auto",
    forecast_days: "7",
  }).toString();
  // 응답 형태는 Open-Meteo 계약을 믿는다. 런타임 검증은 하지 않는다.
  return requestJson<Forecast>(url, signal);
}

export const loadInitialForecast = () => fetchForecast(BERLIN);
