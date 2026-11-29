import { useEffect, useReducer } from "react";
import { fetchForecast } from "../api/forecast";
import { takeInitialForecast } from "./initial-forecast";
import {
  initialWeatherAppState,
  placeOf,
  weatherAppReducer,
} from "./weather-app-state";

// 화면 상태와 날씨 요청 시점을 묶는다. 지역이 바뀌거나 다시 시도할 때 날씨를 요청한다.
export const useWeatherApp = () => {
  const [state, dispatch] = useReducer(
    weatherAppReducer,
    initialWeatherAppState,
  );
  const place = placeOf(state.content);
  const { forecastAttempt } = state;

  useEffect(() => {
    if (!place) return;
    const controller = new AbortController();
    // 라우트 로더가 먼저 시작한 첫 요청이 있으면 이어받는다. 그 요청은 취소하지 않고 결과만 버린다.
    const request =
      (forecastAttempt === 0 && takeInitialForecast(place)) ||
      fetchForecast(place, controller.signal);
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
  }, [place, forecastAttempt]);

  return { state, dispatch };
};
