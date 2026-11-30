// 외부 API 실패 처리 기준(docs/spec/api-spec.md#실패-처리-기준)을 따르는 JSON GET 요청.
// 실패는 throw하지 않고 실패 값으로 돌려준다.

export type RequestFailure =
  "timeout" | "transient" | "rateLimited" | "request" | "aborted";

export type RequestResult<T> =
  { ok: true; data: T } | { ok: false; failure: RequestFailure };

export const REQUEST_TIMEOUT_MS = 5000;
const RETRY_DELAY_MS = 500;

type Options = {
  timeoutMs?: number;
  retryDelayMs?: number;
  noRetryStatuses?: number[];
};

// 한 번의 시도 결과. retry는 다시 시도할 수 있는 일시적 실패다.
type Attempt<T> = RequestResult<T> | { ok: false; failure: "retry" };

// AbortSignal.any·AbortSignal.timeout은 지원 브라우저(Safari 16.4) 일부에 없어 직접 묶는다.
async function attempt<T>(
  url: string | URL,
  signal: AbortSignal | undefined,
  timeoutMs: number,
  noRetryStatuses: number[],
): Promise<Attempt<T>> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const abortFromCaller = () => controller.abort();
  signal?.addEventListener("abort", abortFromCaller);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (response.status === 429) return { ok: false, failure: "rateLimited" };
    if (response.status >= 500) {
      return noRetryStatuses.includes(response.status)
        ? { ok: false, failure: "transient" }
        : { ok: false, failure: "retry" };
    }
    if (!response.ok) return { ok: false, failure: "request" };
    try {
      // 응답 형태는 각 API의 계약을 믿는다. 런타임 검증은 하지 않는다.
      return { ok: true, data: (await response.json()) as T };
    } catch {
      if (signal?.aborted) return { ok: false, failure: "aborted" };
      if (timedOut) return { ok: false, failure: "timeout" };
      return { ok: false, failure: "request" };
    }
  } catch {
    if (signal?.aborted) return { ok: false, failure: "aborted" };
    if (timedOut) return { ok: false, failure: "timeout" };
    // fetch가 응답 없이 실패했다. 네트워크 오류다.
    return { ok: false, failure: "retry" };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abortFromCaller);
  }
}

// 기다리는 동안 호출부가 취소하면 false로 끝난다.
const wait = (ms: number, signal: AbortSignal | undefined) =>
  new Promise<boolean>((resolve) => {
    if (signal?.aborted) return resolve(false);
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });

export async function requestJson<T>(
  url: string | URL,
  signal?: AbortSignal,
  {
    timeoutMs = REQUEST_TIMEOUT_MS,
    retryDelayMs = RETRY_DELAY_MS,
    noRetryStatuses = [],
  }: Options = {},
): Promise<RequestResult<T>> {
  const first = await attempt<T>(url, signal, timeoutMs, noRetryStatuses);
  if (first.ok || first.failure !== "retry") return first;
  if (!(await wait(retryDelayMs, signal))) {
    return { ok: false, failure: "aborted" };
  }
  const second = await attempt<T>(url, signal, timeoutMs, noRetryStatuses);
  if (second.ok || second.failure !== "retry") return second;
  return { ok: false, failure: "transient" };
}
