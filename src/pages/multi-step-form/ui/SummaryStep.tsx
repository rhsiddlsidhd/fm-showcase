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
import {
  formatAddOnPrice,
  formatCycleLabel,
  formatPrice,
  formatTotalLabel,
  formatTotalPrice,
} from "../model/price";
import { calculateTotal } from "../model/total";
import { StepHeader } from "./StepHeader";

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
  const total = calculateTotal({ planId, billingCycle, addOnIds });
  const selectedAddOns = (Object.keys(addOns) as AddOnId[]).filter((id) =>
    addOnIds.includes(id),
  );

  return (
    <>
      <StepHeader
        description="Double-check everything looks OK before confirming."
        headingRef={headingRef}
        title="Finishing up"
      />
      <div className="flex flex-col gap-5">
        <Card className="rounded-lg border-none bg-(--summary-background) p-4 lg:px-6">
          <dl className="flex items-center justify-between gap-3 text-sm font-medium lg:text-base">
            <dt className="flex flex-col">
              <span>{`${plan.name} (${formatCycleLabel(billingCycle)})`}</span>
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
            <dd className="shrink-0 font-bold">
              {formatPrice(plan[billingCycle], billingCycle)}
            </dd>
          </dl>
          {selectedAddOns.length > 0 && (
            <dl className="mt-3 flex flex-col gap-3 border-t pt-3 text-sm lg:mt-4 lg:gap-4 lg:pt-4">
              {selectedAddOns.map((id) => (
                <div className="flex justify-between gap-3" key={id}>
                  <dt className="text-muted-foreground">{addOns[id].name}</dt>
                  <dd className="shrink-0">
                    {formatAddOnPrice(addOns[id][billingCycle], billingCycle)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </Card>
        <dl className="flex items-center justify-between gap-3 px-4 lg:px-6">
          <dt className="text-sm text-muted-foreground">
            {formatTotalLabel(billingCycle)}
          </dt>
          <dd className="shrink-0 font-bold text-secondary lg:text-xl">
            {formatTotalPrice(total, billingCycle)}
          </dd>
        </dl>
      </div>
    </>
  );
};
