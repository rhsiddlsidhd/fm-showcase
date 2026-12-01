import { useEffect, useRef } from "react";
import * as L from "leaflet";
import type { LookupResult } from "../model/lookup-result";

const DEFAULT_CENTER: L.LatLngTuple = [0, 0];
const DEFAULT_ZOOM = 2;
const LOCATION_ZOOM = 13;
const LOCATION_ICON = L.icon({
  iconUrl: "/ip-address-tracker/images/icon-location.svg",
  iconSize: [46, 56],
  iconAnchor: [23, 56],
});

export const TrackerMap = ({
  coordinates,
  verticalOffset,
}: {
  coordinates: LookupResult["coordinates"];
  verticalOffset: number;
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!coordinates) {
      map.setView(DEFAULT_CENTER, DEFAULT_ZOOM, { animate: false });
      return;
    }

    const position: L.LatLngTuple = [
      coordinates.latitude,
      coordinates.longitude,
    ];
    map.setView(position, LOCATION_ZOOM, { animate: false });
    if (verticalOffset > 0) {
      map.panBy([0, -verticalOffset / 2], { animate: false });
    }
    const marker = L.marker(position, {
      icon: LOCATION_ICON,
      alt: "Location of the IP address",
      interactive: false,
      keyboard: false,
    }).addTo(map);

    return () => {
      marker.remove();
    };
  }, [coordinates, verticalOffset]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Map"
      className="isolate min-h-[360px] bg-muted"
    />
  );
};
