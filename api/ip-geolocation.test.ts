// @vitest-environment node
import { delay, http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import handler from "./ip-geolocation.ts";

// API 명세의 직접 호출 계약: Web Request를 받고 Web Response를 반환한다.
// Vercel Node.js 런타임은 default export 객체의 fetch에만 Web Request를 넘긴다.
// default export 함수에는 Node의 (req, res)를 넘긴다.
const handleRequest: (request: Request) => Response | Promise<Response> = (
  request,
) => handler.fetch(request);
const IPIFY_URL = "https://geo.ipify.org/api/v2/country,city";
const API_KEY = "test-ipify-server-secret";
// .sdd/ip-address-tracker/api-spec.md의 IPify Country + City 문서 예시.
const successBody = {
  ip: "8.8.8.8",
  location: {
    country: "US",
    region: "California",
    city: "Mountain View",
    lat: 37.40599,
    lng: -122.078514,
    postalCode: "94043",
    timezone: "-07:00",
    geonameId: 5375481,
  },
  domains: [
    "0d2.net",
    "003725.com",
    "0f6.b0094c.cn",
    "007515.com",
    "0guhi.jocose.cn",
  ],
  as: {
    asn: 15169,
    name: "Google LLC",
    route: "8.8.8.0/24",
    domain: "https://about.google/intl/en/",
    type: "Content",
  },
  isp: "Google LLC",
};

const server = setupServer();
const received: Request[] = [];
const unhandled: string[] = [];

beforeAll(() => {
  server.listen({
    onUnhandledFrame({ frame, defaults }) {
      unhandled.push(String(frame.protocol));
      defaults.error();
    },
  });
});

beforeEach(() => {
  vi.stubEnv("IPIFY_API_KEY", API_KEY);
  received.length = 0;
});

afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  const unexpected = unhandled.splice(0);
  if (unexpected.length > 0) {
    throw new Error(`처리되지 않은 요청: ${unexpected.join(", ")}`);
  }
});

afterAll(() => server.close());

type Reply = (request: Request) => Response | Promise<Response>;
const stubIpify = (reply: Reply = () => HttpResponse.json(successBody)) => {
  server.use(
    http.all(IPIFY_URL, ({ request }) => {
      received.push(request);
      return reply(request);
    }),
  );
};

const request = (query = "", headers?: HeadersInit, method = "GET") =>
  new Request(`https://showcase.example/api/ip-geolocation${query}`, {
    method,
    ...(headers === undefined ? {} : { headers }),
  });

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

describe("IP 위치 조회 함수의 요청 전달", () => {
  it("IPv4 검색을 고정된 IPify 주소에 환경 변수의 키와 함께 GET으로 보낸다", async () => {
    stubIpify();

    await handleRequest(request("?ipAddress=8.8.8.8"));

    expect(received).toHaveLength(1);
    const upstream = received[0]!;
    const url = new URL(upstream.url);
    expect(upstream.method).toBe("GET");
    expect(`${url.origin}${url.pathname}`).toBe(IPIFY_URL);
    expect([...url.searchParams].sort()).toEqual([
      ["apiKey", API_KEY],
      ["ipAddress", "8.8.8.8"],
    ]);
  });

  it("도메인 검색은 전달된 클라이언트 IP 없이 도메인만 보낸다", async () => {
    stubIpify();

    await handleRequest(
      request("?domain=example.com", { "x-forwarded-for": "203.0.113.7" }),
    );

    expect(received).toHaveLength(1);
    expect([...new URL(received[0]!.url).searchParams].sort()).toEqual([
      ["apiKey", API_KEY],
      ["domain", "example.com"],
    ]);
  });

  it("요청에서 받은 키와 임의 파라미터와 주소를 버리고 허용된 검색어만 옮긴다", async () => {
    stubIpify();

    await handleRequest(
      request(
        "?apiKey=attacker&foo=bar&url=https%3A%2F%2Fattacker.example&ipAddress=8.8.8.8",
      ),
    );

    expect(received).toHaveLength(1);
    const url = new URL(received[0]!.url);
    expect(`${url.origin}${url.pathname}`).toBe(IPIFY_URL);
    expect([...url.searchParams].sort()).toEqual([
      ["apiKey", API_KEY],
      ["ipAddress", "8.8.8.8"],
    ]);
  });

  it.each([
    "203.0.113.7",
    "203.0.113.7, 10.0.0.1",
    " 203.0.113.7 , 10.0.0.1",
    "2001:db8::1",
    "126.255.255.255",
    "128.0.0.1",
  ])("검색어가 없으면 전달된 헤더 %s의 첫 IP를 조회한다", async (forwarded) => {
    stubIpify();

    await handleRequest(request("", { "x-forwarded-for": forwarded }));

    expect(received).toHaveLength(1);
    expect(new URL(received[0]!.url).searchParams.get("ipAddress")).toBe(
      forwarded.split(",")[0]!.trim(),
    );
  });

  it.each([
    undefined,
    "127.0.0.1",
    "127.255.255.255",
    "::1",
    "::ffff:127.0.0.1",
    "::ffff:127.255.255.255",
  ])("헤더가 %s이면 IP를 지정하지 않고 조회한다", async (forwarded) => {
    stubIpify();

    await handleRequest(
      request(
        "",
        forwarded === undefined ? undefined : { "x-forwarded-for": forwarded },
      ),
    );

    expect(received).toHaveLength(1);
    expect([...new URL(received[0]!.url).searchParams]).toEqual([
      ["apiKey", API_KEY],
    ]);
  });

  it("명시한 IP 검색어가 있으면 전달된 클라이언트 IP로 덮어쓰지 않는다", async () => {
    stubIpify();

    await handleRequest(
      request("?ipAddress=8.8.8.8", { "x-forwarded-for": "203.0.113.7" }),
    );

    expect(received).toHaveLength(1);
    expect(new URL(received[0]!.url).searchParams.get("ipAddress")).toBe(
      "8.8.8.8",
    );
  });

  it("IPify의 성공 본문을 사용하지 않는 필드까지 그대로 돌려준다", async () => {
    stubIpify();

    const response = await handleRequest(request("?ipAddress=8.8.8.8"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(successBody);
  });
});

type ResponseCase = {
  name: string;
  status: number;
  upstreamStatus?: number;
  query?: string;
  method?: string;
  missingKey?: boolean;
  networkError?: boolean;
  invalidJson?: boolean;
  timeout?: boolean;
  noUpstream?: boolean;
};

const responseCases: ResponseCase[] = [
  { name: "정상 조회", status: 200, upstreamStatus: 200 },
  ...[
    [400, 400],
    [422, 400],
    [404, 400],
    [401, 503],
    [403, 503],
    [429, 429],
    [500, 502],
    [502, 502],
  ].map(([upstreamStatus, status]) => ({
    name: `IPify ${upstreamStatus} 오류`,
    upstreamStatus: upstreamStatus!,
    status: status!,
  })),
  {
    name: "키 환경 변수 누락",
    status: 503,
    missingKey: true,
    noUpstream: true,
  },
  { name: "IPify 연결 끊김", status: 502, networkError: true },
  { name: "JSON이 아닌 성공 응답", status: 502, invalidJson: true },
  { name: "IPify 응답 지연", status: 504, timeout: true },
  { name: "POST 요청", status: 405, method: "POST", noUpstream: true },
  {
    name: "IP와 도메인의 동시 지정",
    status: 400,
    query: "?ipAddress=8.8.8.8&domain=example.com",
    noUpstream: true,
  },
  { name: "빈 IP 검색어", status: 400, query: "?ipAddress=", noUpstream: true },
  {
    name: "빈 도메인 검색어",
    status: 400,
    query: "?domain=",
    noUpstream: true,
  },
];

const runCase = async (scenario: ResponseCase): Promise<Response> => {
  if (scenario.missingKey) vi.stubEnv("IPIFY_API_KEY", undefined);
  if (scenario.timeout) {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const started = deferred<AbortSignal>();
    stubIpify(async (upstream) => {
      started.resolve(upstream.signal);
      await new Promise<void>((resolve) =>
        upstream.signal.addEventListener("abort", () => resolve(), {
          once: true,
        }),
      );
      return HttpResponse.json(successBody);
    });
    const pending = handleRequest(request());
    await started.promise;
    await vi.advanceTimersByTimeAsync(5000);
    return pending;
  }
  stubIpify(() => {
    if (scenario.networkError) return HttpResponse.error();
    if (scenario.invalidJson)
      return new HttpResponse("not json", { status: 200 });
    return scenario.upstreamStatus === 200
      ? HttpResponse.json(successBody)
      : new HttpResponse(null, { status: scenario.upstreamStatus ?? 200 });
  });
  return handleRequest(request(scenario.query, undefined, scenario.method));
};

describe.each(responseCases)("$name 응답", (scenario) => {
  it(`상태 ${scenario.status}을 돌려준다`, async () => {
    const response = await runCase(scenario);

    expect(response.status).toBe(scenario.status);
    if (scenario.noUpstream) expect(received).toHaveLength(0);
  });

  it("본문과 헤더에 서버 키를 싣지 않고 실패 본문을 비운다", async () => {
    const response = await runCase(scenario);
    const body = await response.text();

    expect(body).not.toContain(API_KEY);
    expect(JSON.stringify([...response.headers])).not.toContain(API_KEY);
    if (scenario.status !== 200) expect(body).toBe("");
  });

  it("다른 사용자의 결과를 재사용하지 않도록 캐시 저장을 막는다", async () => {
    const response = await runCase(scenario);

    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});

describe("IPify 응답 시간 경계", () => {
  it("5초가 되기 전에는 기다리고 5초가 되면 외부 요청을 취소해 504를 돌려준다", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const started = deferred<AbortSignal>();
    stubIpify(async (upstream) => {
      started.resolve(upstream.signal);
      await new Promise<void>((resolve) =>
        upstream.signal.addEventListener("abort", () => resolve(), {
          once: true,
        }),
      );
      return HttpResponse.json(successBody);
    });
    let settled = false;
    const pending = Promise.resolve(handleRequest(request())).then(
      (response) => {
        settled = true;
        return response;
      },
    );
    const signal = await started.promise;

    await vi.advanceTimersByTimeAsync(4999);
    expect(settled).toBe(false);
    expect(signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect((await pending).status).toBe(504);
    expect(signal.aborted).toBe(true);
  });

  it("4.9초에 도착한 성공 응답은 타임아웃으로 바꾸지 않는다", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const started = deferred<void>();
    stubIpify(async () => {
      started.resolve(undefined);
      await delay(4900);
      return HttpResponse.json(successBody);
    });
    const pending = handleRequest(request());
    await started.promise;

    await vi.advanceTimersByTimeAsync(4900);
    const response = await pending;

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(successBody);
  });
});
