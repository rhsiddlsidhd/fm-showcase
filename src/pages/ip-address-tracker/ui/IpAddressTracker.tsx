import { useEffect, useRef, useState } from "react";
import type { RequestResult } from "@/shared/api";
import { MotionConfig } from "motion/react";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import type { IpifyResponse } from "../model/lookup-result";
import { useIpTracker } from "../model/use-ip-tracker";
import { SearchForm } from "./SearchForm";
import { TrackerMap } from "./TrackerMap";

const LABELS = ["IP Address", "Location", "Timezone", "ISP"] as const;
const INITIAL_ERROR =
  "Something went wrong while looking up your IP address. Please try again.";
const RATE_LIMIT_ERROR = "Too many requests. Please try again in a moment.";

export const IpAddressTracker = ({
  initialLookup,
}: {
  initialLookup: Promise<RequestResult<IpifyResponse>> | undefined;
}) => {
  const { state, dispatch, announcement } = useIpTracker(initialLookup);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const layoutRef = useRef<HTMLElement>(null);
  const [mapOffset, setMapOffset] = useState(0);
  const result = state.card.kind === "result" ? state.card.result : null;

  useEffect(() => {
    const layout = layoutRef.current;
    const card = layout?.querySelector<HTMLElement>('[data-slot="card"]');
    const map = layout?.querySelector<HTMLElement>('[aria-label="Map"]');
    if (!layout || !card || !map || typeof ResizeObserver === "undefined")
      return;

    const measure = () => {
      const cardBottom = card.getBoundingClientRect().bottom;
      const mapTop = map.getBoundingClientRect().top;
      setMapOffset(Math.max(0, cardBottom - mapTop));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    observer.observe(map);
    measure();

    return () => observer.disconnect();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <main
        ref={layoutRef}
        className="theme-ip-address-tracker flex min-h-dvh flex-col bg-background font-sans text-base text-foreground"
      >
        <section className="relative z-10 flex h-[300px] flex-col items-center gap-6 bg-(--hero-surface) bg-[url('/ip-address-tracker/images/pattern-bg-mobile.avif')] bg-cover bg-center px-6 py-8 text-(--hero-foreground) md:h-[280px] md:bg-[url('/ip-address-tracker/images/pattern-bg-desktop.avif')]">
          <h1 className="font-heading text-2xl font-medium lg:text-4xl">
            IP Address Tracker
          </h1>
          <SearchForm
            state={state}
            dispatch={dispatch}
            inputRef={searchInputRef}
          />
          <Card className="mt-0 w-full max-w-[1110px] rounded-(--radius) border-0 bg-card p-6 text-card-foreground shadow-(--card-shadow) lg:mt-6 lg:p-8">
            {result ? (
              <dl className="grid gap-5 text-center lg:grid-cols-4 lg:gap-0 lg:text-left">
                {LABELS.map((label, index) => (
                  <div
                    key={label}
                    className="min-w-0 lg:border-l lg:border-border lg:pl-8 first:lg:border-l-0 first:lg:pl-0"
                  >
                    <dt className="text-xs font-bold tracking-widest text-muted-foreground lg:text-sm">
                      {label}
                    </dt>
                    <dd className="mt-2 text-xl font-medium break-words lg:text-3xl">
                      {[
                        result.ip,
                        result.location,
                        result.timezone,
                        result.isp,
                      ][index] ?? "—"}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : state.card.kind === "failure" ? (
              <Alert
                variant="destructive"
                className="flex flex-col items-center gap-3 border-0 bg-transparent p-0 text-center"
              >
                <AlertDescription>
                  {state.card.rateLimited ? RATE_LIMIT_ERROR : INITIAL_ERROR}
                </AlertDescription>
                <Button
                  type="button"
                  className="bg-primary text-base text-primary-foreground hover:bg-(--primary-hover) focus-visible:ring-(--ring-on-card)"
                  onClick={() => {
                    searchInputRef.current?.focus();
                    dispatch({ type: "retried" });
                  }}
                >
                  Try again
                </Button>
              </Alert>
            ) : (
              <p className="text-center text-muted-foreground">
                Looking up your IP address…
              </p>
            )}
          </Card>
        </section>
        <TrackerMap
          coordinates={result?.coordinates ?? null}
          verticalOffset={mapOffset}
        />
        <p role="status" className="sr-only">
          {announcement}
        </p>
      </main>
    </MotionConfig>
  );
};
