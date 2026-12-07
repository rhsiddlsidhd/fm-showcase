import type { RequestResult } from "@/shared/api";
import { parseSearchQuery, type SearchQuery } from "./search-query";
import type { LookupResult } from "./lookup-result";

type Card =
  | { kind: "loading" }
  | { kind: "failure"; rateLimited: boolean }
  | { kind: "result"; result: LookupResult };

type Pending =
  | { kind: "initial"; attempt: number }
  | { kind: "search"; query: SearchQuery; submission: number }
  | null;

type FormError =
  { kind: "invalid" } | { kind: "lookup"; rateLimited: boolean } | null;

export type IpTrackerState = {
  card: Card;
  pending: Pending;
  formError: FormError;
  submissionCount: number;
  initialAttempt: number;
};

export type IpTrackerEvent =
  | { type: "submitted"; input: string }
  | {
      type: "initialLookupFinished";
      attempt: number;
      result: RequestResult<LookupResult>;
    }
  | {
      type: "searchLookupFinished";
      submission: number;
      result: RequestResult<LookupResult>;
    }
  | { type: "retried" };

export const initialIpTrackerState: IpTrackerState = {
  card: { kind: "loading" },
  pending: { kind: "initial", attempt: 0 },
  formError: null,
  submissionCount: 0,
  initialAttempt: 0,
};

const isAborted = (result: RequestResult<LookupResult>) =>
  !result.ok && result.failure === "aborted";

export const ipTrackerReducer = (
  state: IpTrackerState,
  event: IpTrackerEvent,
): IpTrackerState => {
  switch (event.type) {
    case "submitted": {
      const submissionCount = state.submissionCount + 1;
      const query = parseSearchQuery(event.input);

      if (!query) {
        return {
          ...state,
          card:
            state.card.kind === "loading"
              ? { kind: "failure", rateLimited: false }
              : state.card,
          pending: null,
          formError: { kind: "invalid" },
          submissionCount,
        };
      }

      return {
        ...state,
        pending: { kind: "search", query, submission: submissionCount },
        formError: null,
        submissionCount,
      };
    }
    case "initialLookupFinished": {
      if (
        state.pending?.kind !== "initial" ||
        state.pending.attempt !== event.attempt ||
        isAborted(event.result)
      ) {
        return state;
      }

      return {
        ...state,
        card: event.result.ok
          ? { kind: "result", result: event.result.data }
          : {
              kind: "failure",
              rateLimited: event.result.failure === "rateLimited",
            },
        pending: null,
      };
    }
    case "searchLookupFinished": {
      if (
        state.pending?.kind !== "search" ||
        state.pending.submission !== event.submission ||
        isAborted(event.result)
      ) {
        return state;
      }

      if (event.result.ok) {
        return {
          ...state,
          card: { kind: "result", result: event.result.data },
          pending: null,
          formError: null,
        };
      }

      const rateLimited = event.result.failure === "rateLimited";
      return {
        ...state,
        card:
          state.card.kind === "loading"
            ? { kind: "failure", rateLimited }
            : state.card,
        pending: null,
        formError: { kind: "lookup", rateLimited },
      };
    }
    case "retried": {
      if (state.card.kind !== "failure") return state;
      const initialAttempt = state.initialAttempt + 1;
      return {
        ...state,
        card: { kind: "loading" },
        pending: { kind: "initial", attempt: initialAttempt },
        initialAttempt,
      };
    }
  }
};
