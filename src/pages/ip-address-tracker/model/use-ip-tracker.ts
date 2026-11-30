import { useEffect, useReducer, useState } from "react";
import type { RequestResult } from "@/shared/api";
import { fetchLookup, loadInitialLookup } from "../api/lookup";
import type { IpifyResponse } from "../model/lookup-result";
import { toLookupResult } from "./lookup-result";
import { initialIpTrackerState, ipTrackerReducer } from "./ip-tracker-state";

const resultAnnouncement = (result: ReturnType<typeof toLookupResult>) =>
  `IP Address ${result.ip}, Location ${result.location}, Timezone ${result.timezone}, ISP ${result.isp}`;

export const useIpTracker = (
  initialLookup?: Promise<RequestResult<IpifyResponse>>,
) => {
  const [state, dispatch] = useReducer(ipTrackerReducer, initialIpTrackerState);
  const [announcement, setAnnouncement] = useState({
    text: "",
    submission: 0,
  });

  useEffect(() => {
    let active = true;
    const pending = state.pending;
    if (!pending) return;

    const controller = new AbortController();
    const request =
      pending.kind === "initial"
        ? pending.attempt === 0 && initialLookup
          ? initialLookup
          : pending.attempt === 0
            ? loadInitialLookup()
            : fetchLookup(undefined, controller.signal)
        : fetchLookup(pending.query, controller.signal);

    void request.then((response) => {
      if (!active || controller.signal.aborted) return;
      const result: RequestResult<ReturnType<typeof toLookupResult>> =
        response.ok
          ? { ok: true, data: toLookupResult(response.data) }
          : response;
      if (pending.kind === "initial") {
        dispatch({
          type: "initialLookupFinished",
          attempt: pending.attempt,
          result,
        });
      } else {
        dispatch({
          type: "searchLookupFinished",
          submission: pending.submission,
          result,
        });
      }
      if (result.ok) {
        setAnnouncement({
          text: resultAnnouncement(result.data),
          submission: state.submissionCount,
        });
      } else {
        setAnnouncement({ text: "", submission: state.submissionCount });
      }
    });
    return () => {
      active = false;
      if (pending.kind !== "initial" || pending.attempt > 0) {
        controller.abort();
      }
    };
  }, [initialLookup, state.pending, state.submissionCount]);

  return {
    state,
    dispatch,
    announcement:
      state.pending?.kind === "search"
        ? "Searching…"
        : state.formError?.kind === "invalid" &&
            announcement.submission < state.submissionCount
          ? ""
          : announcement.text,
  };
};
