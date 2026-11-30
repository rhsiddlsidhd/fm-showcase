import { useEffect, useReducer } from "react";
import { fetchForecast, type Forecast } from "../api/forecast";
import type { RequestResult } from "@/shared/api";
import { BERLIN } from "./place";
import {
  initialWeatherAppState,
  placeOf,
  weatherAppReducer,
} from "./weather-app-state";

const initialState = (result: RequestResult<Forecast> | undefined) => {
  if (!result) return initialWeatherAppState;
  return weatherAppReducer(
    initialWeatherAppState,
    result.ok
      ? { type: "forecastLoaded", place: BERLIN, forecast: result.data }
      : {
          type: "forecastFailed",
          ...(result.failure === "rateLimited" && { rateLimited: true }),
        },
  );
};

// 화면 상태와 날씨 요청 시점을 묶는다. 지역이 바뀌거나 다시 시도할 때 날씨를 요청한다.
export const useWeatherApp = (initialForecast?: RequestResult<Forecast>) => {
  const [state, dispatch] = useReducer(
    weatherAppReducer,
    initialForecast,
    initialState,
  );
  const place = placeOf(state.content);
  const { forecastAttempt } = state;

  useEffect(() => {
    if (!place) return;
    if (initialForecast && forecastAttempt === 0 && place === BERLIN) return;
    const controller = new AbortController();
    const request = fetchForecast(place, controller.signal);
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
