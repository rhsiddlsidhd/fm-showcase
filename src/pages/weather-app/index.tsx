import "@fontsource-variable/dm-sans";
import "@fontsource/dm-sans/600-italic.css";
import "@fontsource/bricolage-grotesque/700.css";
import "./ui/theme.css";
import { useLoaderData } from "react-router";
import type { Forecast } from "./api/forecast";
import { WeatherApp } from "./ui/WeatherApp";
import type { RequestResult } from "@/shared/api";

export const WeatherAppPage = () => {
  const { forecast } = useLoaderData<{
    forecast: Promise<RequestResult<Forecast>>;
  }>();
  return <WeatherApp initialForecast={forecast} />;
};
