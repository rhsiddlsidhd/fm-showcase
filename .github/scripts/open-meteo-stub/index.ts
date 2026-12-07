// 성능 측정(Lighthouse)에서 Open-Meteo 대신 fixture를 응답하는 HTTPS 대역 서버.
// 사용법: node .github/scripts/open-meteo-stub/index.ts <키 파일> <인증서 파일> [포트]
//
// 측정하는 Chrome이 --host-resolver-rules로 api.open-meteo.com과 geocoding-api.open-meteo.com을
// 이 서버로 보낸다(lighthouserc.json). 요청 주소와 출처는 실제와 같아서, 외부 도메인에 새로 연결하는
// 비용은 Lighthouse 시뮬레이션에 그대로 남는다. 외부 API가 응답하지 않아 로딩 화면이 LCP로 잡히는
// 거짓 결과를 막고, 늘 날씨 카드까지 그린 상태를 잰다.
import { readFileSync } from "node:fs";
import { createServer } from "node:https";

const [keyPath, certPath, portArg] = process.argv.slice(2);
if (!keyPath || !certPath) {
  console.error("키 파일과 인증서 파일을 인자로 넘긴다");
  process.exit(1);
}

// E2E와 같은 fixture를 쓴다. 예보는 실제 앱 요청(forecast_days=7)에 맞춰 7일치를 쓴다.
const fixtureDir = new URL(
  "../../../src/pages/weather-app/api/fixtures/",
  import.meta.url,
);
const tile = readFileSync(
  new URL("../../../e2e/ip-address-tracker/tile.png", import.meta.url),
);
const fixtures: Record<string, string> = {
  "api.open-meteo.com": readFileSync(
    new URL("forecast-berlin-7d.json", fixtureDir),
    "utf8",
  ),
  "geocoding-api.open-meteo.com": readFileSync(
    new URL("geocoding-berlin.json", fixtureDir),
    "utf8",
  ),
};

const port = Number(portArg ?? 8443);

createServer(
  { key: readFileSync(keyPath), cert: readFileSync(certPath) },
  (request, response) => {
    const host = (request.headers.host ?? "").split(":")[0] ?? "";
    if (host === "tile.openstreetmap.org") {
      response.writeHead(200, { "content-type": "image/png" }).end(tile);
      return;
    }
    const body = fixtures[host];
    response.setHeader("access-control-allow-origin", "*");
    if (!body) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" }).end(body);
  },
).listen(port, () => {
  console.log(`open-meteo stub listening on ${port}`);
});
