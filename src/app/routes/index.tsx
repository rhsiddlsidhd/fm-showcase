import { createBrowserRouter, type RouteObject } from "react-router";
import { ShowcasePage } from "@/pages/showcase";

// 챌린지 페이지는 라우트에 들어갈 때 불러온다. 챌린지마다 따로 청크가 나뉘어,
// 한 라우트가 처음 받는 JS에 다른 챌린지의 코드가 섞이지 않는다.
// 쇼케이스는 첫 화면이라 진입 청크에 함께 둔다. 지연 로드하면 첫 카드가 그려지기까지 요청 왕복이 하나 더 생긴다.
export const routes: RouteObject[] = [
  { path: "/", Component: ShowcasePage },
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
