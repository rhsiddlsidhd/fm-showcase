import { requestJson, type RequestResult } from "@/shared/api";

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";

export type Place = {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
};

export async function searchPlaces(
  name: string,
  signal?: AbortSignal,
): Promise<RequestResult<Place[]>> {
  const url = new URL(GEOCODING_URL);
  url.search = new URLSearchParams({
    name,
    count: "5",
    language: "en",
    format: "json",
  }).toString();
  // 응답 형태는 Open-Meteo 계약을 믿는다. 런타임 검증은 하지 않는다.
  const result = await requestJson<{ results?: Place[] }>(url, signal);
  return result.ok ? { ok: true, data: result.data.results ?? [] } : result;
}
