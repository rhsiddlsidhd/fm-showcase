import { fetchForecast } from "../api/forecast";
import type { Place } from "../api/geocoding";
import { BERLIN } from "./place";

// 라우트 로더가 페이지 코드보다 먼저 시작한 첫 날씨 요청.
// 페이지 코드를 받는 동안 응답을 기다리게 해, 첫 화면이 날씨를 그리는 시점을 앞당긴다.
let pending: ReturnType<typeof fetchForecast> | null = null;

export const startInitialForecast = () => {
  pending = fetchForecast(BERLIN);
};

// 첫 지역의 요청만 이어받고, 한 번 가져가면 비운다. 다시 시도나 다른 지역은 새로 요청한다.
export const takeInitialForecast = (place: Place) => {
  const taken = place === BERLIN ? pending : null;
  pending = null;
  return taken;
};
