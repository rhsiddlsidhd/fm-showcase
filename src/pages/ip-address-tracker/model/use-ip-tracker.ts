import { useEffect, useReducer, useState } from "react";
import type { RequestResult } from "@/shared/api";
import { loadInitialLookup } from "../api/lookup";
import type { IpifyResponse } from "../model/lookup-result";
import { toLookupResult } from "./lookup-result";
import { initialIpTrackerState, ipTrackerReducer } from "./ip-tracker-state";

const resultAnnouncement = (result: ReturnType<typeof toLookupResult>) =>
  `IP Address ${result.ip}, Location ${result.location}, Timezone ${result.timezone}, ISP ${result.isp}`;

export const useIpTracker = (
  initialLookup?: Promise<RequestResult<IpifyResponse>>,
) => {
  const [state, dispatch] = useReducer(ipTrackerReducer, initialIpTrackerState);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    let active = true;
    const request = initialLookup ?? loadInitialLookup();
    void request.then((response) => {
      if (!active) return;
      const result: RequestResult<ReturnType<typeof toLookupResult>> =
        response.ok
          ? { ok: true, data: toLookupResult(response.data) }
          : response;
      dispatch({ type: "initialLookupFinished", attempt: 0, result });
      if (result.ok) setAnnouncement(resultAnnouncement(result.data));
    });
    return () => {
      active = false;
    };
  }, [initialLookup]);

  return { state, dispatch, announcement };
};
