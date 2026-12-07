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
    let request: Promise<RequestResult<IpifyResponse>>;
    if (pending.kind === "search") {
      request = fetchLookup(pending.query, controller.signal);
    } else if (pending.attempt === 0) {
      request = initialLookup ?? loadInitialLookup();
    } else {
      request = fetchLookup(undefined, controller.signal);
    }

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
      setAnnouncement({
        text: result.ok ? resultAnnouncement(result.data) : "",
        submission: state.submissionCount,
      });
    });
    return () => {
      active = false;
      if (pending.kind !== "initial" || pending.attempt > 0) {
        controller.abort();
      }
    };
  }, [initialLookup, state.pending, state.submissionCount]);

  let announcementText = announcement.text;
  if (state.pending?.kind === "search") {
    announcementText = "Searching…";
  } else if (
    state.formError?.kind === "invalid" &&
    announcement.submission < state.submissionCount
  ) {
    announcementText = "";
  }

  return { state, dispatch, announcement: announcementText };
};
