import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { WeatherApp } from "./WeatherApp";

export const renderWeatherApp = () =>
  render(
    <RouterProvider
      router={createMemoryRouter([{ path: "/", Component: WeatherApp }])}
    />,
  );
