import { useState } from "react";
import type { RequestResult } from "@/shared/api";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import type { IpifyResponse } from "../model/lookup-result";
import { useIpTracker } from "../model/use-ip-tracker";

const LABELS = ["IP Address", "Location", "Timezone", "ISP"] as const;

export const IpAddressTracker = ({
  initialLookup,
}: {
  initialLookup: Promise<RequestResult<IpifyResponse>> | undefined;
}) => {
  const { state, dispatch, announcement } = useIpTracker(initialLookup);
  const [input, setInput] = useState("");
  const result = state.card.kind === "result" ? state.card.result : null;

  return (
    <main className="theme-ip-address-tracker min-h-dvh bg-background font-sans text-base text-foreground">
      <section className="relative z-10 flex min-h-[300px] flex-col items-center gap-6 bg-(--hero-surface) px-6 py-8 text-(--hero-foreground) md:min-h-[280px]">
        <h1 className="font-heading text-4xl font-medium">
          IP Address Tracker
        </h1>
        <form
          role="search"
          className="flex w-full max-w-[555px]"
          onSubmit={(event) => {
            event.preventDefault();
            dispatch({ type: "submitted", input });
          }}
        >
          <Input
            aria-label="IP address or domain"
            placeholder="Search for any IP address or domain"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            className="h-[58px] rounded-l-(--radius) rounded-r-none border-0 bg-background px-6 text-base text-foreground shadow-none placeholder:text-muted-foreground md:text-base"
          />
          <Button
            type="submit"
            aria-label="Search"
            className="h-[58px] w-[58px] rounded-l-none rounded-r-(--radius) bg-primary p-0 text-base text-primary-foreground hover:bg-(--primary-hover) focus-visible:ring-(--ring-on-card)"
          >
            Search
          </Button>
        </form>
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
