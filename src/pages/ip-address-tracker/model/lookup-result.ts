export type LookupResult = {
  ip: string;
  location: string;
  timezone: string;
  isp: string;
  coordinates: { latitude: number; longitude: number } | null;
};

export type IpifyResponse = {
  ip: string;
  location?: {
    city?: string;
    region?: string;
    postalCode?: string;
    timezone?: string;
    lat?: unknown;
    lng?: unknown;
  };
  isp?: string;
};

export const toLookupResult = (response: IpifyResponse): LookupResult => {
  const location = response.location;
  const city = location?.city ?? "";
  const region = location?.region ?? "";
  const postalCode = location?.postalCode ?? "";
  const locationDetails = [region, postalCode].filter(Boolean).join(" ");
  const locationLabel = [city, locationDetails].filter(Boolean).join(", ");
  const latitude = location?.lat;
  const longitude = location?.lng;

  return {
    ip: response.ip,
    location: locationLabel || "—",
    timezone: location?.timezone ? `UTC ${location.timezone}` : "—",
    isp: response.isp || "—",
    coordinates:
      typeof latitude === "number" &&
      Number.isFinite(latitude) &&
      typeof longitude === "number" &&
      Number.isFinite(longitude)
        ? { latitude, longitude }
        : null,
  };
};
