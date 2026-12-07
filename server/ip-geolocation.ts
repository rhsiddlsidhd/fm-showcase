const IPIFY_URL = "https://geo.ipify.org/api/v2/country,city";
const NO_STORE = { "Cache-Control": "no-store" };

// Vercel Node.js 런타임은 default export 객체의 fetch에만 Web Request를 넘긴다.
// default export 함수에는 Node의 (req, res)를 넘겨 request.url이 상대 경로가 된다.
export default { fetch: handleRequest };

async function handleRequest(request: Request): Promise<Response> {
  const respond = (status: number, body?: string) =>
    new Response(body ?? null, { status, headers: NO_STORE });

  if (request.method !== "GET") return respond(405);

  const incoming = new URL(request.url).searchParams;
  const ipAddress = incoming.get("ipAddress");
  const domain = incoming.get("domain");
  if (!isValidQuery(ipAddress, domain)) return respond(400);

  const apiKey = process.env.IPIFY_API_KEY;
  if (!apiKey) return respond(503);

  const params = new URLSearchParams({ apiKey });
  if (ipAddress !== null) {
    params.set("ipAddress", ipAddress);
  } else if (domain !== null) {
    params.set("domain", domain);
  } else {
    const client = clientAddress(request);
    if (client) params.set("ipAddress", client);
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 5000);

  try {
    const upstream = await fetch(`${IPIFY_URL}?${params}`, {
      method: "GET",
      signal: controller.signal,
    });
    if (upstream.status === 200) {
      const body: unknown = await upstream.json();
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { ...NO_STORE, "Content-Type": "application/json" },
      });
    }
    return respond(failureStatus(upstream.status));
  } catch {
    return respond(timedOut ? 504 : 502);
  } finally {
    clearTimeout(timeout);
  }
}

// ipAddress와 domain은 둘 중 하나만, 빈 값 없이 받는다. 둘 다 없으면 요청한 사용자의 주소를 조회한다.
function isValidQuery(ipAddress: string | null, domain: string | null) {
  if (ipAddress === "" || domain === "") return false;
  return ipAddress === null || domain === null;
}

// 프록시가 넘긴 사용자 주소. 로컬 주소는 IPify가 조회할 수 없어 버린다.
function clientAddress(request: Request) {
  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  if (!forwarded) return undefined;
  const loopback =
    /^127\./.test(forwarded) ||
    forwarded === "::1" ||
    /^::ffff:127\./i.test(forwarded);
  return loopback ? undefined : forwarded;
}

function failureStatus(upstreamStatus: number) {
  if (upstreamStatus === 429) return 429;
  if (upstreamStatus === 401 || upstreamStatus === 403) return 503;
  if (upstreamStatus >= 400 && upstreamStatus < 500) return 400;
  return 502;
}
