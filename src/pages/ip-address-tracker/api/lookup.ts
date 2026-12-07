import { requestJson, type RequestResult } from "@/shared/api";
import type { IpifyResponse } from "../model/lookup-result";
import type { SearchQuery } from "../model/search-query";

const LOOKUP_URL = "/api/ip-geolocation";

export const fetchLookup = (
  query?: SearchQuery,
  signal?: AbortSignal,
): Promise<RequestResult<IpifyResponse>> => {
  const url = new URL(LOOKUP_URL, window.location.origin);
  if (query) {
    url.searchParams.set(
      query.kind === "domain" ? "domain" : "ipAddress",
      query.value,
    );
  }
  return requestJson<IpifyResponse>(url, signal, { noRetryStatuses: [503] });
};

export const loadInitialLookup = () => fetchLookup();
