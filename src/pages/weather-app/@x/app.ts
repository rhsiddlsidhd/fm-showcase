import { startInitialForecast } from "../model/initial-forecast";

// app/routes 전용 public API(adr/0014-directory-structure-page-app-route-loader.md).
// 진입 코드에 들어가므로 화면 코드와 스타일은 가져오지 않는다.
// 라우트에 들어오는 순간 첫 날씨 요청을 시작하고, 페이지가 그 요청을 이어받는다.
export const weatherAppLoader = () => {
  startInitialForecast();
  return null;
};
