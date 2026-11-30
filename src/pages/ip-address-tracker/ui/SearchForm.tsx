import { useState } from "react";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import type { IpTrackerEvent, IpTrackerState } from "../model/ip-tracker-state";

const FORMAT_ERROR = "Enter a valid IPv4 address, IPv6 address, or domain.";
const LOOKUP_ERROR =
  "Something went wrong while looking up that address. Please try again.";
const RATE_LIMIT_ERROR = "Too many requests. Please try again in a moment.";
const FORM_ERROR_ID = "ip-address-tracker-form-error";

export const SearchForm = ({
  state,
  dispatch,
}: {
  state: IpTrackerState;
  dispatch: (event: IpTrackerEvent) => void;
}) => {
  const [input, setInput] = useState("");
  const errorText =
    state.formError?.kind === "invalid"
      ? FORMAT_ERROR
      : state.formError?.kind === "lookup"
        ? state.formError.rateLimited
          ? RATE_LIMIT_ERROR
          : LOOKUP_ERROR
        : null;
  const isInvalid = state.formError?.kind === "invalid";

  return (
    <form
      role="search"
      className="flex w-full max-w-[555px] flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        dispatch({ type: "submitted", input });
      }}
    >
      <div className="flex w-full">
        <Input
          aria-label="IP address or domain"
          aria-invalid={isInvalid || undefined}
          aria-describedby={isInvalid ? FORM_ERROR_ID : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Search for any IP address or domain"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          className="h-[58px] rounded-l-(--radius) rounded-r-none border-0 bg-background px-6 text-base text-foreground shadow-none placeholder:text-muted-foreground aria-invalid:ring-destructive md:text-base"
        />
        <Button
          type="submit"
          aria-label="Search"
          aria-busy={state.pending?.kind === "search" || undefined}
          className="h-[58px] w-[58px] shrink-0 rounded-l-none rounded-r-(--radius) bg-primary p-0 text-base text-primary-foreground hover:bg-(--primary-hover) focus-visible:ring-(--ring-on-card)"
        >
          Search
        </Button>
      </div>
      {errorText && (
        <Alert
          key={state.submissionCount}
          variant="destructive"
          className="border-0 bg-card px-4 py-3"
        >
          <AlertDescription id={isInvalid ? FORM_ERROR_ID : undefined}>
            {errorText}
          </AlertDescription>
        </Alert>
      )}
    </form>
  );
};
