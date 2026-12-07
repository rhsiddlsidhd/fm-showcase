import { createBrowserRouter, type RouteObject } from "react-router";
import { loadInitialLookup } from "@/pages/ip-address-tracker/api/lookup";
import { loadInitialForecast } from "@/pages/weather-app/api/forecast";

// 응답을 기다리지 않고 요청만 넘긴다. 페이지는 청크가 오면 바로 그려지고,
// 응답 전에는 페이지의 로딩 상태를 보인다.
const weatherAppLoader = () => ({ forecast: loadInitialForecast() });
const ipAddressTrackerLoader = () => ({ initialLookup: loadInitialLookup() });

// 페이지는 라우트에 들어갈 때 불러온다. 페이지마다 따로 청크가 나뉘어,
// 한 라우트가 처음 받는 JS에 다른 페이지의 코드가 섞이지 않는다.
export const routes: RouteObject[] = [
  {
    path: "/",
    lazy: async () => ({
      Component: (await import("@/pages/showcase")).ShowcasePage,
    }),
  },
  {
    path: "/room-homepage",
    lazy: async () => ({
      Component: (await import("@/pages/room-homepage")).RoomHomepagePage,
    }),
  },
  {
    path: "/weather-app",
    // 로더는 진입 코드에 있어, 페이지 청크를 받는 동안 첫 날씨 요청을 함께 진행한다.
    loader: weatherAppLoader,
    // 첫 진입에서 페이지 청크를 받는 동안은 그리지 않는다. 로딩 상태는 페이지가 보인다.
    HydrateFallback: () => null,
    lazy: async () => ({
      Component: (await import("@/pages/weather-app")).WeatherAppPage,
    }),
  },
  {
    path: "/ip-address-tracker",
    loader: ipAddressTrackerLoader,
    HydrateFallback: () => null,
    lazy: async () => ({
      Component: (await import("@/pages/ip-address-tracker"))
        .IpAddressTrackerPage,
    }),
  },
  {
    path: "/multi-step-form",
    lazy: async () => ({
      Component: (await import("@/pages/multi-step-form")).MultiStepFormPage,
    }),
  },
];

export const router = createBrowserRouter(routes);
