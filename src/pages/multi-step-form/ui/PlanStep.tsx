import { useId, type Ref } from "react";
import { FieldError } from "@/shared/ui/field";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/radio-group";
import { Switch } from "@/shared/ui/switch";
import { plans, type BillingCycle, type PlanId } from "../model/catalog";
import { formatPrice } from "../model/price";
import { StepHeader } from "./StepHeader";

type PlanStepProps = {
  headingRef: Ref<HTMLHeadingElement>;
  planId: PlanId | null;
  billingCycle: BillingCycle;
  showPlanError: boolean;
  failedSubmits: number;
  onPlanChange: (planId: PlanId) => void;
  onBillingCycleChange: (billingCycle: BillingCycle) => void;
};

export const PlanStep = ({
  headingRef,
  planId,
  billingCycle,
  showPlanError,
  failedSubmits,
  onPlanChange,
  onBillingCycleChange,
}: PlanStepProps) => {
  const id = useId();
  const headingId = `${id}-heading`;
  const errorId = `${id}-error`;
  const isYearly = billingCycle === "yearly";

  return (
    <>
      <StepHeader
        description="You have the option of monthly or yearly billing."
        headingId={headingId}
        headingRef={headingRef}
        title="Select your plan"
      />
      <div>
        {showPlanError && (
          <FieldError
            key={failedSubmits}
            className="mb-2 font-bold"
            id={errorId}
          >
            Please select a plan
          </FieldError>
        )}
        <RadioGroup
          aria-describedby={showPlanError ? errorId : undefined}
          aria-invalid={showPlanError || undefined}
          aria-labelledby={headingId}
          className="gap-3 lg:grid-cols-3 lg:gap-4"
          name="plan"
          required
          value={planId}
          onValueChange={onPlanChange}
        >
          {Object.entries(plans).map(([key, plan]) => {
            const labelId = `${id}-${key}-label`;
            const detailsId = `${id}-${key}-details`;

            return (
              <div
                key={key}
                className="relative flex items-start gap-3 rounded-lg border bg-card p-4 hover:border-(--selection-border) has-data-checked:border-(--selection-border) has-data-checked:bg-(--choice-background) has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring lg:flex-col lg:gap-10 lg:pt-5"
              >
                <RadioGroupItem
                  aria-describedby={detailsId}
                  aria-labelledby={labelId}
                  className="absolute inset-0 size-full cursor-pointer opacity-0 after:hidden"
                  value={key}
                />
                <img alt="" className="size-10" src={plan.icon} />
                <div>
                  <p className="font-medium" id={labelId}>
                    {plan.name}
                  </p>
                  <div className="text-sm" id={detailsId}>
                    <p className="text-muted-foreground">
                      {formatPrice(plan[billingCycle], billingCycle)}
                    </p>
                    {isYearly && <p className="mt-1 text-xs">2 months free</p>}
                  </div>
                </div>
              </div>
            );
          })}
        </RadioGroup>
      </div>
      <div className="flex items-center justify-center gap-5 rounded-lg bg-(--choice-background) py-3 text-sm font-medium text-muted-foreground">
        <span className={isYearly ? undefined : "text-foreground"}>
          Monthly
        </span>
        <Switch
          aria-label="Yearly billing"
          checked={isYearly}
          className="cursor-pointer transition-none data-unchecked:bg-primary [&_[data-slot=switch-thumb]]:bg-primary-foreground [&_[data-slot=switch-thumb]]:transition-none"
          onCheckedChange={(checked) =>
            onBillingCycleChange(checked ? "yearly" : "monthly")
          }
        />
        <span className={isYearly ? "text-foreground" : undefined}>Yearly</span>
      </div>
    </>
  );
};
