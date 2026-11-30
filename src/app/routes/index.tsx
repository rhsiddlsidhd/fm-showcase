import { createBrowserRouter, type RouteObject } from "react-router";
import { loadInitialForecast } from "@/pages/weather-app/api/forecast";

const weatherAppLoader = () => loadInitialForecast();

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
    HydrateFallback: () => (
      <p
        role="status"
        className="flex min-h-dvh items-center justify-center gap-2 bg-primary text-primary-foreground"
      >
        <img
          src="/weather-app/images/icon-loading.svg"
          alt=""
          width={16}
          height={16}
        />
        Loading...
      </p>
    ),
    lazy: async () => ({
      Component: (await import("@/pages/weather-app")).WeatherAppPage,
    }),
  },
];

export const router = createBrowserRouter(routes);
