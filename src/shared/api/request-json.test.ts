import { delay, http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { setupTestServer } from "@/shared/test";
import { REQUEST_TIMEOUT_MS, requestJson } from "./request-json";

// 외부 API 실패 처리 기준(docs/spec/api-spec.md#실패-처리-기준)을 검증한다.
// 시간 값은 테스트가 오래 걸리지 않게 줄여서 넘긴다. 기본값은 기준 문서의 값과 맞는지 따로 본다.
const server = setupTestServer();

const URL_UNDER_TEST = "https://api.example.test/data";
const fast = { timeoutMs: 100, retryDelayMs: 10 };

type Reply = () => Response | Promise<Response>;

// 요청이 들어온 순서대로 replies를 하나씩 쓰고, 받은 요청 수를 센다.
const stub = (...replies: Reply[]) => {
  const calls = { count: 0 };
  server.use(
    http.get(URL_UNDER_TEST, () => {
      const reply = replies[calls.count] ?? replies[replies.length - 1]!;
      calls.count += 1;
      return reply();
    }),
  );
  return calls;
};

const ok = () => HttpResponse.json({ value: 1 });
const status = (code: number) => () =>
  HttpResponse.json({ error: true }, { status: code });
const networkError = () => HttpResponse.error();
const never = async () => {
  await delay("infinite");
  return HttpResponse.json({});
};

describe("requestJson", () => {
  it("기본 타임아웃은 시도당 5초다", () => {
    expect(REQUEST_TIMEOUT_MS).toBe(5000);
  });

  it("성공하면 응답 본문을 성공 값으로 돌려준다", async () => {
    const calls = stub(ok);

    const result = await requestJson(URL_UNDER_TEST, undefined, fast);

    expect(result).toEqual({ ok: true, data: { value: 1 } });
    expect(calls.count).toBe(1);
  });

  it.each([
    ["서버 오류(500)", status(500)],
    ["네트워크 오류", networkError],
  ])(
    "%s가 한 번 나면 한 번 다시 시도해 성공 값을 돌려준다",
    async (_, first) => {
      const calls = stub(first, ok);

      const result = await requestJson(URL_UNDER_TEST, undefined, fast);

      expect(result).toEqual({ ok: true, data: { value: 1 } });
      expect(calls.count).toBe(2);
    },
  );

  it.each([
    ["서버 오류(503)", status(503)],
    ["네트워크 오류", networkError],
  ])("%s가 다시 시도해도 나면 일시적 실패를 돌려준다", async (_, reply) => {
    const calls = stub(reply, reply);

    const result = await requestJson(URL_UNDER_TEST, undefined, fast);

    expect(result).toEqual({ ok: false, failure: "transient" });
    expect(calls.count).toBe(2);
  });

  it("호출 한도 초과(429)는 다시 시도하지 않고 한도 초과를 돌려준다", async () => {
    const calls = stub(status(429), ok);

    const result = await requestJson(URL_UNDER_TEST, undefined, fast);

    expect(result).toEqual({ ok: false, failure: "rateLimited" });
    expect(calls.count).toBe(1);
  });

  it("그 밖의 요청 오류(400)는 다시 시도하지 않고 요청 실패를 돌려준다", async () => {
    const calls = stub(status(400), ok);

    const result = await requestJson(URL_UNDER_TEST, undefined, fast);

    expect(result).toEqual({ ok: false, failure: "request" });
    expect(calls.count).toBe(1);
  });

  it("200이지만 본문이 JSON이 아니면 다시 시도하지 않고 요청 실패를 돌려준다", async () => {
    const calls = stub(
      () =>
        new HttpResponse("<html>not json</html>", {
          headers: { "Content-Type": "text/html" },
        }),
      ok,
    );

    const result = await requestJson(URL_UNDER_TEST, undefined, fast);

    expect(result).toEqual({ ok: false, failure: "request" });
    expect(calls.count).toBe(1);
  });

  it("타임아웃 안에 응답이 없으면 다시 시도하지 않고 응답 지연을 돌려준다", async () => {
    const calls = stub(never, ok);

    const result = await requestJson(URL_UNDER_TEST, undefined, fast);

    expect(result).toEqual({ ok: false, failure: "timeout" });
    expect(calls.count).toBe(1);
  });

  it("호출부가 요청을 취소하면 취소를 돌려준다", async () => {
    stub(never);
    const controller = new AbortController();

    const pending = requestJson(URL_UNDER_TEST, controller.signal, fast);
    controller.abort();

    expect(await pending).toEqual({ ok: false, failure: "aborted" });
  });

  it("503을 재시도에서 제외하면 다시 요청하지 않고 일시적 실패를 돌려준다", async () => {
    const calls = stub(status(503), ok);

    const result = await requestJson(URL_UNDER_TEST, undefined, {
      ...fast,
      noRetryStatuses: [503],
    });

    expect(result).toEqual({ ok: false, failure: "transient" });
    expect(calls.count).toBe(1);
  });

  it("재시도 제외 목록을 생략하면 503 뒤 한 번 다시 시도해 성공 값을 돌려준다", async () => {
    const calls = stub(status(503), ok);

    const result = await requestJson(URL_UNDER_TEST, undefined, fast);

    expect(result).toEqual({ ok: true, data: { value: 1 } });
    expect(calls.count).toBe(2);
  });

  it("재시도 제외 목록이 비어 있으면 503 뒤 한 번 다시 시도해 성공 값을 돌려준다", async () => {
    const calls = stub(status(503), ok);

    const result = await requestJson(URL_UNDER_TEST, undefined, {
      ...fast,
      noRetryStatuses: [],
    });

    expect(result).toEqual({ ok: true, data: { value: 1 } });
    expect(calls.count).toBe(2);
  });

  it("503만 재시도에서 제외하면 502는 한 번 다시 시도한 뒤 일시적 실패를 돌려준다", async () => {
    const calls = stub(status(502), status(502));

    const result = await requestJson(URL_UNDER_TEST, undefined, {
      ...fast,
      noRetryStatuses: [503],
    });

    expect(result).toEqual({ ok: false, failure: "transient" });
    expect(calls.count).toBe(2);
  });

  it("503을 재시도에서 제외해도 200은 한 번 요청해 성공 값을 돌려준다", async () => {
    const calls = stub(ok);

    const result = await requestJson(URL_UNDER_TEST, undefined, {
      ...fast,
      noRetryStatuses: [503],
    });

    expect(result).toEqual({ ok: true, data: { value: 1 } });
    expect(calls.count).toBe(1);
  });

  it.each([
    { list: "빈 목록", noRetryStatuses: [] },
    { list: "503", noRetryStatuses: [503] },
  ])(
    "재시도 제외 목록이 $list여도 429는 다시 시도하지 않고 한도 초과를 돌려준다",
    async ({ noRetryStatuses }) => {
      const calls = stub(status(429), ok);

      const result = await requestJson(URL_UNDER_TEST, undefined, {
        ...fast,
        noRetryStatuses,
      });

      expect(result).toEqual({ ok: false, failure: "rateLimited" });
      expect(calls.count).toBe(1);
    },
  );

  it.each([
    { list: "빈 목록", noRetryStatuses: [] },
    { list: "503", noRetryStatuses: [503] },
  ])(
    "재시도 제외 목록이 $list여도 400은 다시 시도하지 않고 요청 실패를 돌려준다",
    async ({ noRetryStatuses }) => {
      const calls = stub(status(400), ok);

      const result = await requestJson(URL_UNDER_TEST, undefined, {
        ...fast,
        noRetryStatuses,
      });

      expect(result).toEqual({ ok: false, failure: "request" });
      expect(calls.count).toBe(1);
    },
  );
});
