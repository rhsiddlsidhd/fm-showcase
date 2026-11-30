import { useEffect, useReducer } from "react";
import { fetchForecast, type Forecast } from "../api/forecast";
import type { RequestResult } from "@/shared/api";
import { BERLIN } from "./place";
import {
  initialWeatherAppState,
  placeOf,
  weatherAppReducer,
} from "./weather-app-state";

// 화면 상태와 날씨 요청 시점을 묶는다. 지역이 바뀌거나 다시 시도할 때 날씨를 요청한다.
// 첫 지역의 첫 시도는 라우트 로더가 시작한 요청을 이어받는다.
export const useWeatherApp = (
  initialForecast?: Promise<RequestResult<Forecast>>,
) => {
  const [state, dispatch] = useReducer(
    weatherAppReducer,
    initialWeatherAppState,
  );
  const place = placeOf(state.content);
  const { forecastAttempt } = state;

  useEffect(() => {
    if (!place) return;
    const controller = new AbortController();
    const request =
      initialForecast && forecastAttempt === 0 && place === BERLIN
        ? initialForecast
        : fetchForecast(place, controller.signal);
    void request.then((result) => {
      if (controller.signal.aborted) return;
      if (result.ok) {
        dispatch({ type: "forecastLoaded", place, forecast: result.data });
        return;
      }
      dispatch({
        type: "forecastFailed",
        ...(result.failure === "rateLimited" && { rateLimited: true }),
      });
    });
    return () => controller.abort();
  }, [place, forecastAttempt, initialForecast]);

  return { state, dispatch };
};
