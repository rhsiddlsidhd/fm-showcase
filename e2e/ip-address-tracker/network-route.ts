import type { Page } from "@playwright/test";

// preview는 함수(/api/*)를 실행하지 않고, 지도 타일 서버(OpenStreetMap)는 통제할 수 없어
// 경로 가로채기로 응답을 돌려준다.
const lookupPattern = "**/api/ip-geolocation*";
const tilePattern = "https://tile.openstreetmap.org/**";
const tileFile = "e2e/ip-address-tracker/tile.png";

// api-spec.md의 Country + City 예시와 lookup-search 사례.
export const initialBody = {
  ip: "8.8.8.8",
  location: {
    city: "Mountain View",
    region: "California",
    postalCode: "94043",
    timezone: "-07:00",
    lat: 37.40599,
    lng: -122.078514,
  },
  isp: "Google LLC",
};
export const searchBody = {
  ip: "192.212.174.101",
  location: {
    city: "Brooklyn",
    region: "New York",
    postalCode: "10001",
    timezone: "-05:00",
    lat: 40.6782,
    lng: -73.9442,
  },
  isp: "SpaceX Starlink",
};

// 조회 요청마다 body를 돌려준다.
export async function routeLookup(page: Page, body: object = initialBody) {
  await page.route(lookupPattern, (route) => route.fulfill({ json: body }));
}

// 조회 요청이 모두 HTTP 503으로 실패한다.
export async function routeLookupToHttp503(page: Page) {
  await page.route(lookupPattern, (route) => route.fulfill({ status: 503 }));
}

// 이후 조회 요청의 응답을 붙잡아 두었다가 release()를 부르면 body로 돌려준다.
// 나중에 등록한 경로가 먼저 적용되므로 기존 경로 위에 덮어 쓴다.
export async function holdLookup(page: Page, body: object) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(lookupPattern, async (route) => {
    await released;
    await route.fulfill({ json: body });
  });
  return release;
}

// 타일 요청마다 같은 이미지를 돌려주고, 요청한 경로를 순서대로 모은다.
export async function routeTiles(page: Page) {
  const requests: string[] = [];
  await page.route(tilePattern, (route) => {
    requests.push(new URL(route.request().url()).pathname);
    return route.fulfill({ path: tileFile });
  });
  return requests;
}
