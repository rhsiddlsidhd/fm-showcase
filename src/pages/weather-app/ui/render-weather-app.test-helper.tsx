import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { WeatherApp } from "./WeatherApp";

// 페이지 상호작용 테스트용 라우터 문맥이다. 실제 라우트와 로더의 연결은 app/routes 테스트가 검증한다.
export const renderWeatherApp = () =>
  render(
    <RouterProvider
      router={createMemoryRouter([{ path: "/", Component: WeatherApp }])}
    />,
  );
