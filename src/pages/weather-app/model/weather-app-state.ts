import type { Forecast } from "../api/forecast";
import type { Place } from "../api/geocoding";
import { BERLIN, placeLabel } from "./place";

// 화면 본문에 무엇을 보일지. 결과 없음과 지역 날씨는 함께 참이 될 수 없다.
export type Content =
  | { kind: "empty" }
  | { kind: "noResult" }
  | { kind: "place"; place: Place; forecast: Forecast | null };

// 알림 영역(role="status")이 알리는 내용.
export type Announcement =
  | { kind: "none" }
  | { kind: "searching" }
  | { kind: "loading" }
  | { kind: "noResult" }
  | { kind: "weather"; label: string };

// 알림 영역에 지역 날씨를 알릴 시점. 두 시점은 함께 참이 될 수 없다.
type WeatherNotice = "none" | "onForecast" | "onSearchResults";

// rateLimited는 호출 한도 초과로 실패했을 때만 둔다. 오류 화면이 기다렸다 다시 하라고 안내한다.
export type AppError = {
  kind: "search" | "weather";
  query: string | null;
  rateLimited?: true;
};

// 검색창이 알리는 검색 한 번의 진행 단계.
export type SearchEvent =
  | { type: "searchStarted"; query: string }
  | { type: "searchResults" }
  | { type: "searchNoResult" }
  | { type: "searchFailed"; query: string; rateLimited?: true };

export type WeatherAppEvent =
  | SearchEvent
  | { type: "placeSelected"; place: Place }
  | { type: "forecastLoaded"; place: Place; forecast: Forecast }
  | { type: "forecastFailed"; rateLimited?: true }
  | { type: "retried" };

export type WeatherAppState = {
  content: Content;
  announcement: Announcement;
  error: AppError | null;
  // 날씨를 다시 요청할 때마다 늘어난다.
  forecastAttempt: number;
  // 오류 화면 뒤 검색창을 다시 띄울 때 넘기는 검색어.
  retry: { query: string | null } | undefined;
  // 진행 중인 검색의 검색어. 검색 중이 아니면 null.
  searchingQuery: string | null;
  // 현재 지역의 날씨를 알림 영역에 언제 알릴지.
  // onForecast는 다음 날씨 응답이 도착할 때, onSearchResults는 진행 중인 검색이 후보를 받을 때.
  weatherNotice: WeatherNotice;
};

export const initialWeatherAppState: WeatherAppState = {
  content: { kind: "place", place: BERLIN, forecast: null },
  announcement: { kind: "none" },
  error: null,
  forecastAttempt: 0,
  retry: undefined,
  searchingQuery: null,
  weatherNotice: "none",
};

const NONE: Announcement = { kind: "none" };

const weatherOf = (place: Place): Announcement => ({
  kind: "weather",
  label: placeLabel(place),
});

export const placeOf = (content: Content) =>
  content.kind === "place" ? content.place : null;

const onSearchResults = (state: WeatherAppState): WeatherAppState => {
  return {
    ...state,
    searchingQuery: null,
    announcement:
      state.weatherNotice === "onSearchResults" &&
      state.content.kind === "place"
        ? weatherOf(state.content.place)
        : NONE,
    weatherNotice:
      state.weatherNotice === "onSearchResults" ? "none" : state.weatherNotice,
    content:
      state.content.kind === "noResult" ? { kind: "empty" } : state.content,
  };
};

const onForecastLoaded = (
  state: WeatherAppState,
  event: Extract<WeatherAppEvent, { type: "forecastLoaded" }>,
): WeatherAppState => {
  // 검색이 실패한 동안 도착한 날씨는 버리고 다시 시도 때 다시 요청한다.
  if (state.error?.kind === "search") return state;
  if (state.content.kind !== "place") return state;
  const weather = weatherOf(event.place);
  const announce = state.weatherNotice === "onForecast";
  const { announcement } = state;
  return {
    ...state,
    content: { ...state.content, forecast: event.forecast },
    weatherNotice: !announce
      ? state.weatherNotice
      : state.searchingQuery !== null
        ? "onSearchResults"
        : "none",
    announcement:
      announcement.kind === "loading" ||
      (announce && announcement.kind === "none")
        ? weather
        : announcement,
  };
};

const onRetried = (state: WeatherAppState): WeatherAppState => {
  const { error, content } = state;
  if (!error) return state;
  const forecast = content.kind === "place" ? content.forecast : null;
  const refetch = error.kind === "weather" || !forecast;
  return {
    ...state,
    weatherNotice: refetch
      ? "onForecast"
      : content.kind === "place"
        ? "onSearchResults"
        : state.weatherNotice,
    forecastAttempt: refetch
      ? state.forecastAttempt + 1
      : state.forecastAttempt,
    retry: { query: error.query },
    error: null,
  };
};

export const weatherAppReducer = (
  state: WeatherAppState,
  event: WeatherAppEvent,
): WeatherAppState => {
  switch (event.type) {
    case "searchStarted":
      return {
        ...state,
        searchingQuery: event.query,
        announcement: { kind: "searching" },
      };
    case "searchResults":
      return onSearchResults(state);
    case "searchNoResult":
      return {
        ...state,
        searchingQuery: null,
        weatherNotice: "none",
        content: { kind: "noResult" },
        announcement: { kind: "noResult" },
      };
    case "searchFailed":
      return {
        ...state,
        searchingQuery: null,
        error: {
          kind: "search",
          query: event.query,
          ...(event.rateLimited && { rateLimited: true }),
        },
        announcement: NONE,
      };
    case "placeSelected":
      return {
        ...state,
        searchingQuery: null,
        weatherNotice: "onForecast",
        content: { kind: "place", place: event.place, forecast: null },
        announcement: { kind: "loading" },
      };
    case "forecastLoaded":
      return onForecastLoaded(state, event);
    case "forecastFailed":
      return {
        ...state,
        error: state.error ?? {
          kind: "weather",
          query: state.searchingQuery,
          ...(event.rateLimited && { rateLimited: true }),
        },
        searchingQuery: null,
        announcement: NONE,
      };
    case "retried":
      return onRetried(state);
  }
};
