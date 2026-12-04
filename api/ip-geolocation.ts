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
  if (
    (ipAddress !== null && ipAddress === "") ||
    (domain !== null && domain === "") ||
    (ipAddress !== null && domain !== null)
  ) {
    return respond(400);
  }

  const apiKey = process.env.IPIFY_API_KEY;
  if (!apiKey) return respond(503);

  const params = new URLSearchParams({ apiKey });
  if (ipAddress !== null) {
    params.set("ipAddress", ipAddress);
  } else if (domain !== null) {
    params.set("domain", domain);
  } else {
    const forwarded = request.headers
      .get("x-forwarded-for")
      ?.split(",")[0]
      ?.trim();
    if (
      forwarded &&
      !/^127\./.test(forwarded) &&
      forwarded !== "::1" &&
      !/^::ffff:127\./i.test(forwarded)
    ) {
      params.set("ipAddress", forwarded);
    }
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
    if (upstream.status === 429) return respond(429);
    if (upstream.status === 401 || upstream.status === 403) return respond(503);
    if (upstream.status >= 400 && upstream.status < 500) return respond(400);
    return respond(502);
  } catch {
    return respond(timedOut ? 504 : 502);
  } finally {
    clearTimeout(timeout);
  }
}
