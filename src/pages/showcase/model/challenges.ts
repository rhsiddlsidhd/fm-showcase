import type { Challenge } from "./challenge";

export const challenges: Challenge[] = [
  {
    slug: "room-homepage",
    title: "Room homepage",
    description: "가구 소개 슬라이드를 탐색하는 홈페이지입니다.",
    difficulty: "Intermediate",
    stack: ["TypeScript", "React", "Tailwind CSS"],
  },
  {
    slug: "weather-app",
    title: "Weather app",
    description: "지역을 검색해 현재 날씨와 7일·시간별 예보를 봅니다.",
    difficulty: "Intermediate",
    stack: ["TypeScript", "React", "Tailwind CSS"],
  },
  {
    slug: "ip-address-tracker",
    title: "IP Address Tracker",
    description:
      "IP 주소나 도메인을 검색해 위치와 네트워크 정보를 지도에서 확인합니다.",
    difficulty: "Intermediate",
    stack: ["TypeScript", "React", "CSS"],
  },
  {
    slug: "multi-step-form",
    title: "Multi-step form",
    description:
      "개인 정보, 요금제, 부가 서비스를 차례로 골라 구독 내용을 확인하는 폼입니다.",
    difficulty: "Advanced",
    stack: ["TypeScript", "React", "Tailwind CSS"],
  },
];
