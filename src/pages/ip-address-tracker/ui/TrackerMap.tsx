import { Component, lazy, Suspense, useState, type ReactNode } from "react";
import type { LookupResult } from "../model/lookup-result";

// Leaflet은 첫 화면 JS에서 빼서 따로 받는다. 지도 영역은 먼저 같은 크기로 그려 두어
// 지도를 받는 동안에도 배치가 바뀌지 않게 한다.
const LeafletMap = lazy(() =>
  import("./LeafletMap").then((module) => ({ default: module.LeafletMap })),
);

// 지도 모듈을 받지 못하면 지도 영역만 빈 상자로 두고, 검색과 정보 카드는 계속 쓸 수 있게 한다.
// 이 경계가 없으면 오류가 라우트까지 올라가 페이지 전체가 오류 화면으로 바뀐다.
class MapLoadBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export const TrackerMap = ({
  coordinates,
  verticalOffset,
}: {
  coordinates: LookupResult["coordinates"];
  verticalOffset: number;
}) => {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);

  return (
    <div
      ref={setContainer}
      role="region"
      aria-label="Map"
      className="isolate min-h-[360px] flex-1 bg-muted"
    >
      {container && (
        <MapLoadBoundary>
          {/* Leaflet이 이 div의 자식을 직접 관리하므로 React는 여기에 노드를 넣지 않는다(fallback null). */}
          <Suspense fallback={null}>
            <LeafletMap
              container={container}
              coordinates={coordinates}
              verticalOffset={verticalOffset}
            />
          </Suspense>
        </MapLoadBoundary>
      )}
    </div>
  );
};
