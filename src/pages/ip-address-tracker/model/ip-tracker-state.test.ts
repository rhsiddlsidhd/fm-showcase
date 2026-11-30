import { describe, expect, it } from "vitest";
import type { RequestFailure, RequestResult } from "@/shared/api";
import {
  initialIpTrackerState,
  ipTrackerReducer,
  type IpTrackerEvent,
} from "./ip-tracker-state";
import type { LookupResult } from "./lookup-result";

// 기능 설계서의 A~F 전이 표를 초기 상태부터 사건으로 재현한다.
const ownIp: LookupResult = {
  ip: "8.8.8.8",
  location: "Mountain View, California 94043",
  timezone: "UTC -07:00",
  isp: "Google LLC",
  coordinates: { latitude: 37.40599, longitude: -122.078514 },
};
const firstSearch: LookupResult = {
  ip: "1.1.1.1",
  location: "Sydney, New South Wales 2000",
  timezone: "UTC +10:00",
  isp: "Cloudflare, Inc.",
  coordinates: { latitude: -33.8688, longitude: 151.2093 },
};
const lastSearch: LookupResult = {
  ip: "9.9.9.9",
  location: "Berkeley, California 94704",
  timezone: "UTC -07:00",
  isp: "Quad9",
  coordinates: { latitude: 37.8716, longitude: -122.2727 },
};

const success = (data: LookupResult): RequestResult<LookupResult> => ({
  ok: true,
  data,
});
const failure = (reason: RequestFailure): RequestResult<LookupResult> => ({
  ok: false,
  failure: reason,
});
const submitted = (input: string): IpTrackerEvent => ({
  type: "submitted",
  input,
});
const initialFinished = (
  result: RequestResult<LookupResult>,
  attempt = 0,
): IpTrackerEvent => ({ type: "initialLookupFinished", attempt, result });
const searchFinished = (
  result: RequestResult<LookupResult>,
  submission = 1,
): IpTrackerEvent => ({ type: "searchLookupFinished", submission, result });
const retried: IpTrackerEvent = { type: "retried" };
const run = (...events: IpTrackerEvent[]) =>
  events.reduce(ipTrackerReducer, initialIpTrackerState);

const loaded = initialFinished(success(ownIp));
const failed = initialFinished(failure("rateLimited"));
const searching = submitted("1.1.1.1");
const resultCard = { kind: "result", result: ownIp };
const failureCard = { kind: "failure", rateLimited: true };
const loadingCard = { kind: "loading" };

const states: { name: string; events: IpTrackerEvent[] }[] = [
  { name: "첫 화면 조회 중", events: [] },
  { name: "첫 화면 실패", events: [failed] },
  { name: "결과 표시", events: [loaded] },
  { name: "결과가 있는 검색 중", events: [loaded, searching] },
  { name: "첫 화면 실패 뒤 검색 중", events: [failed, searching] },
  { name: "첫 화면을 대체한 검색 중", events: [searching] },
];
const completions = [
  { name: "성공", result: success(firstSearch) },
  { name: "일반 실패", result: failure("request") },
  { name: "한도 초과", result: failure("rateLimited") },
];

describe("새 검색으로 진행 중 조회 대체", () => {
  it.each([
    { name: "첫 화면 조회", events: [], card: loadingCard, submission: 1 },
    {
      name: "내 IP 재조회",
      events: [failed, retried],
      card: loadingCard,
      submission: 1,
    },
    {
      name: "결과가 있는 검색",
      events: [loaded, searching],
      card: resultCard,
      submission: 2,
    },
    {
      name: "첫 화면 실패 뒤 검색",
      events: [failed, searching],
      card: failureCard,
      submission: 2,
    },
    {
      name: "첫 화면을 대체한 검색",
      events: [searching],
      card: loadingCard,
      submission: 2,
    },
  ])(
    "$name 중 새 검색을 제출하면 카드와 함께 마지막 검색을 기다린다",
    ({ events, card, submission }) => {
      const state = run(...events, submitted("9.9.9.9"));

      expect(state).toMatchObject({
        card,
        pending: {
          kind: "search",
          query: { kind: "ipv4", value: "9.9.9.9" },
          submission,
        },
        formError: null,
        submissionCount: submission,
      });
    },
  );

  it.each(completions)(
    "새 검색을 기다릴 때 이전 검색의 $name 응답이 상태를 바꾸지 않는다",
    ({ result }) => {
      const before = run(loaded, searching, submitted("9.9.9.9"));

      expect(ipTrackerReducer(before, searchFinished(result))).toEqual(before);
    },
  );

  it.each(completions)(
    "마지막 검색이 성공한 뒤 이전 검색의 $name 응답이 결과를 덮어쓰지 않는다",
    ({ result }) => {
      const state = run(
        loaded,
        searching,
        submitted("9.9.9.9"),
        searchFinished(success(lastSearch), 2),
        searchFinished(result),
      );

      expect(state).toMatchObject({
        card: { kind: "result", result: lastSearch },
        pending: null,
        formError: null,
      });
    },
  );

  it.each(completions)(
    "첫 화면을 검색으로 대체하면 늦은 로더의 $name 응답을 무시한다",
    ({ result }) => {
      const before = run(searching);

      expect(before.card).toEqual(loadingCard);
      expect(ipTrackerReducer(before, initialFinished(result))).toEqual(before);
    },
  );

  it("형식 오류 뒤 정상 제출을 하면 폼 오류를 지우고 새 검색을 기다린다", () => {
    const state = run(loaded, submitted(""), submitted("9.9.9.9"));

    expect(state).toMatchObject({
      pending: {
        kind: "search",
        query: { kind: "ipv4", value: "9.9.9.9" },
        submission: 2,
      },
      formError: null,
      submissionCount: 2,
    });
  });
});

describe("조회 중 형식 오류 제출", () => {
  it.each(["", "not a domain"])(
    "결과가 있는 검색 중 잘못된 값 '%s'을 제출하면 직전 결과와 형식 오류를 보인다",
    (input) => {
      const state = run(loaded, searching, submitted(input));

      expect(state).toMatchObject({
        card: resultCard,
        pending: null,
        formError: { kind: "invalid" },
        submissionCount: 2,
      });
    },
  );

  it("두 번째 검색 성공 뒤 형식 오류로 세 번째 검색을 끝내면 마지막 성공 결과를 유지한다", () => {
    const state = run(
      loaded,
      searching,
      searchFinished(success(firstSearch)),
      submitted("9.9.9.9"),
      submitted(""),
    );

    expect(state.card).toEqual({ kind: "result", result: firstSearch });
  });

  it.each(completions)(
    "형식 오류로 끝낸 검색의 늦은 $name 응답이 상태를 바꾸지 않는다",
    ({ result }) => {
      const before = run(loaded, searching, submitted(""));

      expect(ipTrackerReducer(before, searchFinished(result))).toEqual(before);
    },
  );

  it.each([
    { name: "실패 카드", events: [failed] },
    { name: "결과 카드", events: [loaded] },
  ])(
    "진행 중 조회가 없는 $name에서 어떤 조회 끝도 상태를 바꾸지 않는다",
    ({ events }) => {
      const before = run(...events);

      for (const { result } of completions) {
        expect(ipTrackerReducer(before, initialFinished(result))).toEqual(
          before,
        );
        expect(ipTrackerReducer(before, searchFinished(result))).toEqual(
          before,
        );
      }
    },
  );

  // 실제 훅은 aborted를 사건으로 보내지 않는다. 잘못 전달돼도 상태는 보존한다.
  it.each(states)(
    "$name에서 취소된 조회가 전달돼도 상태를 바꾸지 않는다",
    ({ events }) => {
      const before = run(...events);

      expect(
        ipTrackerReducer(before, initialFinished(failure("aborted"))),
      ).toEqual(before);
      expect(
        ipTrackerReducer(before, searchFinished(failure("aborted"))),
      ).toEqual(before);
    },
  );

  it("첫 화면 실패 뒤 검색 중 형식 오류를 제출하면 기존 실패 카드를 유지한다", () => {
    const state = run(failed, searching, submitted(""));

    expect(state).toMatchObject({
      card: failureCard,
      pending: null,
      formError: { kind: "invalid" },
    });
  });

  it.each([
    { name: "첫 화면 조회", events: [] },
    { name: "내 IP 재조회", events: [failed, retried] },
  ])(
    "$name 중 형식 오류를 제출하면 일반 실패 카드와 형식 오류를 보인다",
    ({ events }) => {
      const state = run(...events, submitted(""));

      expect(state).toMatchObject({
        card: { kind: "failure", rateLimited: false },
        pending: null,
        formError: { kind: "invalid" },
      });
    },
  );

  it("첫 화면 조회 중 형식 오류로 끝낸 뒤 늦은 로더 성공을 무시한다", () => {
    const before = run(submitted(""));

    expect(ipTrackerReducer(before, loaded)).toEqual(before);
  });

  it("첫 화면을 대체한 검색 중 형식 오류를 제출하면 일반 실패 카드와 형식 오류를 보인다", () => {
    const state = run(searching, submitted(""));

    expect(state).toMatchObject({
      card: { kind: "failure", rateLimited: false },
      pending: null,
      formError: { kind: "invalid" },
    });
  });
});

describe("첫 화면을 대체한 검색의 완료", () => {
  it.each(["request", "transient", "timeout"] as const)(
    "검색이 %s로 실패하면 일반 실패 카드와 검색 실패를 보인다",
    (reason) => {
      const state = run(searching, searchFinished(failure(reason)));

      expect(state).toMatchObject({
        card: { kind: "failure", rateLimited: false },
        pending: null,
        formError: { kind: "lookup", rateLimited: false },
      });
    },
  );

  it("검색이 한도 초과로 실패하면 카드와 폼 오류가 모두 한도 초과를 구분한다", () => {
    const state = run(searching, searchFinished(failure("rateLimited")));

    expect(state).toMatchObject({
      card: failureCard,
      pending: null,
      formError: { kind: "lookup", rateLimited: true },
    });
  });

  it("검색이 성공하면 조회 중 카드 대신 검색 결과를 보인다", () => {
    const state = run(searching, searchFinished(success(firstSearch)));

    expect(state).toMatchObject({
      card: { kind: "result", result: firstSearch },
      pending: null,
      formError: null,
    });
  });
});

describe("실패 카드에서 내 IP 다시 조회", () => {
  it("첫 화면 실패 뒤 검색 중 다시 시도하면 검색 대신 다음 내 IP 조회를 기다린다", () => {
    const before = run(failed, searching);
    const state = ipTrackerReducer(before, retried);

    expect(state).toMatchObject({
      card: loadingCard,
      pending: { kind: "initial", attempt: 1 },
      initialAttempt: 1,
      formError: null,
    });
  });

  it.each(completions)(
    "검색 중 다시 시도한 뒤 옛 검색의 $name 응답을 무시한다",
    ({ result }) => {
      const before = run(failed, searching, retried);

      expect(ipTrackerReducer(before, searchFinished(result))).toEqual(before);
    },
  );

  it("다시 조회한 내 IP 결과가 나온 뒤에도 옛 검색 결과를 무시한다", () => {
    const state = run(
      failed,
      searching,
      retried,
      initialFinished(success(ownIp), 1),
      searchFinished(success(firstSearch)),
    );

    expect(state.card).toEqual(resultCard);
  });

  it("실패 카드에서 다시 시도한 새 조회가 성공하면 내 IP 결과를 보인다", () => {
    const pending = run(failed, retried);
    const state = ipTrackerReducer(pending, initialFinished(success(ownIp), 1));

    expect(pending).toMatchObject({
      card: loadingCard,
      pending: { kind: "initial", attempt: 1 },
    });
    expect(state).toMatchObject({ card: resultCard, pending: null });
  });

  it("다시 시도할 때마다 내 IP 조회의 시도 번호가 하나씩 늘어난다", () => {
    const state = run(
      failed,
      retried,
      initialFinished(failure("request"), 1),
      retried,
    );

    expect(state).toMatchObject({
      pending: { kind: "initial", attempt: 2 },
      initialAttempt: 2,
    });
  });

  it.each(completions)(
    "다시 시도한 내 IP 조회 중 옛 로더의 $name 응답을 무시한다",
    ({ result }) => {
      const before = run(submitted(""), retried);

      expect(ipTrackerReducer(before, initialFinished(result))).toEqual(before);
    },
  );

  it.each([
    { name: "형식 오류", events: [submitted("")] },
    {
      name: "검색 실패",
      events: [searching, searchFinished(failure("request"))],
    },
  ])(
    "다시 시도와 내 IP 조회 완료는 폼 아래 $name 문구를 유지한다",
    ({ events }) => {
      const before = run(...events);
      const pending = ipTrackerReducer(before, retried);
      const state = ipTrackerReducer(
        pending,
        initialFinished(success(ownIp), 1),
      );

      expect(pending.formError).toEqual(before.formError);
      expect(state.formError).toEqual(before.formError);
    },
  );
});
