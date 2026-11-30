import type { RequestResult } from "@/shared/api";
import { Card } from "@/shared/ui/card";
import type { IpifyResponse } from "../model/lookup-result";
import { useIpTracker } from "../model/use-ip-tracker";
import { SearchForm } from "./SearchForm";

const LABELS = ["IP Address", "Location", "Timezone", "ISP"] as const;

export const IpAddressTracker = ({
  initialLookup,
}: {
  initialLookup: Promise<RequestResult<IpifyResponse>> | undefined;
}) => {
  const { state, dispatch, announcement } = useIpTracker(initialLookup);
  const result = state.card.kind === "result" ? state.card.result : null;

  return (
    <main className="theme-ip-address-tracker min-h-dvh bg-background font-sans text-base text-foreground">
      <section className="relative z-10 flex min-h-[300px] flex-col items-center gap-6 bg-(--hero-surface) px-6 py-8 text-(--hero-foreground) md:min-h-[280px]">
        <h1 className="font-heading text-4xl font-medium">
          IP Address Tracker
        </h1>
        <SearchForm state={state} dispatch={dispatch} />
        <Card className="w-full max-w-6xl rounded-(--radius) border-0 bg-card p-6 text-card-foreground shadow-(--card-shadow)">
          {result ? (
            <dl className="grid gap-6 md:grid-cols-4">
              {LABELS.map((label, index) => (
                <div key={label} className="min-w-0">
                  <dt className="text-sm font-bold tracking-widest text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="mt-2 text-xl font-medium break-words">
                    {[result.ip, result.location, result.timezone, result.isp][
                      index
                    ] ?? "—"}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-center text-muted-foreground">
              Looking up your IP address…
            </p>
          )}
        </Card>
      </section>
      <div role="region" aria-label="Map" className="min-h-[360px] bg-muted" />
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </main>
  );
};
