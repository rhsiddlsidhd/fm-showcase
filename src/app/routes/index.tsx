import { createBrowserRouter, type RouteObject } from "react-router";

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
    lazy: async () => ({
      Component: (await import("@/pages/weather-app")).WeatherAppPage,
    }),
  },
];

export const router = createBrowserRouter(routes);
