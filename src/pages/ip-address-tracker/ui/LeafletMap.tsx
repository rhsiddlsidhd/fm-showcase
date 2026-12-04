import { useEffect, useRef } from "react";
import * as L from "leaflet";
import type { LookupResult } from "../model/lookup-result";

// 지도 영역(TrackerMap)에 Leaflet 지도를 붙인다. Leaflet은 첫 화면 JS에서 빼려고
// TrackerMap이 이 모듈을 lazy로 받는다. 지도 영역은 TrackerMap이 먼저 그려 두므로
// 이 컴포넌트는 DOM을 그리지 않는다.
const DEFAULT_CENTER: L.LatLngTuple = [0, 0];
const DEFAULT_ZOOM = 2;
const LOCATION_ZOOM = 13;
const LOCATION_ICON = L.icon({
  iconUrl: "/ip-address-tracker/images/icon-location.svg",
  iconSize: [46, 56],
  iconAnchor: [23, 56],
});

export const LeafletMap = ({
  container,
  coordinates,
  verticalOffset,
}: {
  container: HTMLDivElement;
  coordinates: LookupResult["coordinates"];
  verticalOffset: number;
}) => {
  const mapRef = useRef<L.Map | null>(null);

  // container는 TrackerMap의 지도 영역 div로, 이 컴포넌트가 살아 있는 동안 바뀌지 않는다고 가정한다.
  // 바뀌면 지도를 다시 만들지만, 표식 effect는 mapRef만 읽어 그 시점에 다시 그려지지 않는다.
  // Leaflet이 그 div의 자식을 직접 관리하므로 TrackerMap의 Suspense fallback은 null로 둔다.
  useEffect(() => {
    const map = L.map(container, {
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
  }, [container]);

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

  return null;
};
