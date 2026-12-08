import type { Ref } from "react";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import {
  addOns,
  plans,
  type AddOnId,
  type BillingCycle,
  type PlanId,
} from "../model/catalog";
import { calculateTotal } from "../model/total";

type SummaryStepProps = {
  headingRef: Ref<HTMLHeadingElement>;
  planId: PlanId;
  billingCycle: BillingCycle;
  addOnIds: readonly AddOnId[];
  onChangePlan: () => void;
};

export const SummaryStep = ({
  headingRef,
  planId,
  billingCycle,
  addOnIds,
  onChangePlan,
}: SummaryStepProps) => {
  const plan = plans[planId];
  const isYearly = billingCycle === "yearly";
  const cycleName = isYearly ? "Yearly" : "Monthly";
  const period = isYearly ? "year" : "month";
  const unit = isYearly ? "yr" : "mo";
  const totalPrefix = isYearly ? "" : "+";
  const total = calculateTotal({ planId, billingCycle, addOnIds });
  const selectedAddOns = (Object.keys(addOns) as AddOnId[]).filter((id) =>
    addOnIds.includes(id),
  );

  return (
    <>
      <header>
        <h1
          className="text-2xl font-bold lg:text-3xl"
          ref={headingRef}
          tabIndex={-1}
        >
          Finishing up
        </h1>
        <p className="mt-2 text-muted-foreground">
          Double-check everything looks OK before confirming.
        </p>
      </header>
      <div className="flex flex-col gap-5">
        <Card className="rounded-lg border-none bg-(--summary-background) p-4 lg:px-6">
          <dl className="flex items-center justify-between gap-3 text-sm font-medium lg:text-base">
            <dt className="flex flex-col">
              <span>{`${plan.name} (${cycleName})`}</span>
              <Button
                className="self-start rounded-sm px-0 text-sm font-normal text-muted-foreground underline hover:text-secondary"
                size="xs"
                type="button"
                variant="link"
                onClick={onChangePlan}
              >
                Change
              </Button>
            </dt>
            <dd className="shrink-0 font-bold">{`$${plan[billingCycle]}/${unit}`}</dd>
          </dl>
          {selectedAddOns.length > 0 && (
            <dl className="mt-3 flex flex-col gap-3 border-t pt-3 text-sm lg:mt-4 lg:gap-4 lg:pt-4">
              {selectedAddOns.map((id) => (
                <div className="flex justify-between gap-3" key={id}>
                  <dt className="text-muted-foreground">{addOns[id].name}</dt>
                  <dd className="shrink-0">{`+$${addOns[id][billingCycle]}/${unit}`}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>
        <dl className="flex items-center justify-between gap-3 px-4 lg:px-6">
          <dt className="text-sm text-muted-foreground">{`Total (per ${period})`}</dt>
          <dd className="shrink-0 font-bold text-secondary lg:text-xl">{`${totalPrefix}$${total}/${unit}`}</dd>
        </dl>
      </div>
    </>
  );
};
