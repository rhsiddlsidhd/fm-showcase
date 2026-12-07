import "@fontsource-variable/rubik";
import "leaflet/dist/leaflet.css";
import "./ui/theme.css";
import { useLoaderData } from "react-router";
import type { IpifyResponse } from "./model/lookup-result";
import type { RequestResult } from "@/shared/api";
import { IpAddressTracker } from "./ui/IpAddressTracker";

export const IpAddressTrackerPage = () => {
  const { initialLookup } = useLoaderData<{
    initialLookup: Promise<RequestResult<IpifyResponse>>;
  }>();
  return <IpAddressTracker initialLookup={initialLookup} />;
};
