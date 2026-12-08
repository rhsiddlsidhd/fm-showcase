import { cn } from "cn";
import { useLayoutEffect, useRef, useState, type SubmitEvent } from "react";
import { Button } from "@/shared/ui/button";
import {
  addOns,
  plans,
  type AddOnId,
  type BillingCycle,
  type PlanId,
} from "../model/catalog";
import { calculateTotal } from "../model/total";
import { AddOnStep } from "./AddOnStep";
import {
  PersonalInfoStep,
  type PersonalInfo,
  type PersonalInfoErrors,
} from "./PersonalInfoStep";
import { PlanStep } from "./PlanStep";
import { StepIndicator } from "./StepIndicator";
import { SummaryStep } from "./SummaryStep";
import { ThankYouStep } from "./ThankYouStep";

const requiredError = "This field is required";

type Step = "personal-info" | "plan" | "add-ons" | "summary" | "complete";

const previousSteps = {
  plan: "personal-info",
  "add-ons": "plan",
  summary: "add-ons",
} satisfies Record<Exclude<Step, "personal-info" | "complete">, Step>;

const stepNumbers = {
  "personal-info": 1,
  plan: 2,
  "add-ons": 3,
  summary: 4,
  complete: 4,
} satisfies Record<Step, number>;

export const MultiStepForm = () => {
  const [personalInfo, setPersonalInfo] = useState<PersonalInfo>({
    name: "",
    email: "",
    phone: "",
  });
  const [errors, setErrors] = useState<PersonalInfoErrors>({});
  const [step, setStep] = useState<Step>("personal-info");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousRenderedStep = useRef(step);
  const [planId, setPlanId] = useState<PlanId | null>(null);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [showPlanError, setShowPlanError] = useState(false);
  const [addOnIds, setAddOnIds] = useState<AddOnId[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const [previousSummaryTotal, setPreviousSummaryTotal] = useState<
    string | null
  >(null);
  const isSummary = step === "summary";
  const previousStep =
    step === "personal-info" || step === "complete"
      ? null
      : previousSteps[step];

  useLayoutEffect(() => {
    if (previousRenderedStep.current === step) return;

    previousRenderedStep.current = step;
    headingRef.current?.focus();
  }, [step]);

  function submitPersonalInfo(event: SubmitEvent<HTMLFormElement>) {
    const email = event.currentTarget.elements.namedItem("email");
    const nextErrors: PersonalInfoErrors = {};

    if (!personalInfo.name.trim()) nextErrors.name = requiredError;
    if (!personalInfo.phone.trim()) nextErrors.phone = requiredError;
    if (!personalInfo.email.trim()) {
      nextErrors.email = requiredError;
    } else if (
      email instanceof HTMLInputElement &&
      email.validity.typeMismatch
    ) {
      nextErrors.email = "Please enter a valid email address";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) setStep("plan");
  }

  function submitStep(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    switch (step) {
      case "personal-info":
        submitPersonalInfo(event);
        break;
      case "plan":
        if (planId === null) setShowPlanError(true);
        else setStep("add-ons");
        break;
      case "add-ons":
        openSummary();
        break;
      case "summary":
        setStep("complete");
        break;
    }
  }

  function openSummary() {
    if (planId === null) return;

    const total = calculateTotal({ planId, billingCycle, addOnIds });
    const period = billingCycle === "yearly" ? "year" : "month";
    const summaryTotal = `$${total} per ${period}`;
    if (
      previousSummaryTotal !== null &&
      summaryTotal !== previousSummaryTotal
    ) {
      setAnnouncement(`Total updated to ${summaryTotal}.`);
    }
    setPreviousSummaryTotal(summaryTotal);
    setStep("summary");
  }

  function selectPlan(nextPlanId: PlanId) {
    setPlanId(nextPlanId);
    setShowPlanError(false);
    setAnnouncement(`${plans[nextPlanId].name} plan selected.`);
  }

  function changeBillingCycle(nextBillingCycle: BillingCycle) {
    setBillingCycle(nextBillingCycle);
    const cycle = nextBillingCycle === "yearly" ? "Yearly" : "Monthly";
    setAnnouncement(`${cycle} billing selected.`);
  }

  function toggleAddOn(addOnId: AddOnId) {
    const isSelected = addOnIds.includes(addOnId);
    setAddOnIds(
      isSelected
        ? addOnIds.filter((id) => id !== addOnId)
        : [...addOnIds, addOnId],
    );
    setAnnouncement(
      `${addOns[addOnId].name} ${isSelected ? "removed" : "selected"}.`,
    );
  }

  return (
    <div className="theme-multi-step-form min-h-dvh bg-background font-sans text-base text-foreground">
      <p className="sr-only" role="status">
        {announcement}
      </p>
      <div className="mx-auto w-full max-w-(--content-width) p-(--mobile-gutter)">
        <StepIndicator currentStep={stepNumbers[step]} />
        <form className="flex flex-col gap-6" noValidate onSubmit={submitStep}>
          {step === "personal-info" && (
            <>
              <header>
                <h1
                  className="text-2xl font-bold lg:text-3xl"
                  ref={headingRef}
                  tabIndex={-1}
                >
                  Personal info
                </h1>
                <p className="mt-2 text-muted-foreground">
                  Please provide your name, email address, and phone number.
                </p>
              </header>
              <PersonalInfoStep
                values={personalInfo}
                errors={errors}
                onChange={(name, value) =>
                  setPersonalInfo((previous) => ({
                    ...previous,
                    [name]: value,
                  }))
                }
              />
            </>
          )}
          {step === "plan" && (
            <PlanStep
              billingCycle={billingCycle}
              headingRef={headingRef}
              planId={planId}
              showPlanError={showPlanError}
              onBillingCycleChange={changeBillingCycle}
              onPlanChange={selectPlan}
            />
          )}
          {step === "add-ons" && (
            <AddOnStep
              billingCycle={billingCycle}
              headingRef={headingRef}
              selectedIds={addOnIds}
              onToggle={toggleAddOn}
            />
          )}
          {isSummary && planId !== null && (
            <SummaryStep
              addOnIds={addOnIds}
              billingCycle={billingCycle}
              headingRef={headingRef}
              planId={planId}
              onChangePlan={() => setStep("plan")}
            />
          )}
          {step === "complete" ? (
            <ThankYouStep headingRef={headingRef} />
          ) : (
            <div className="flex items-center gap-4">
              {previousStep && (
                <Button
                  className="h-10 px-0 text-muted-foreground hover:bg-transparent hover:text-foreground lg:h-12 lg:text-base"
                  type="button"
                  variant="ghost"
                  onClick={() => setStep(previousStep)}
                >
                  Go Back
                </Button>
              )}
              <Button
                className={cn(
                  "ml-auto h-10 px-4 lg:h-12 lg:px-6 lg:text-base",
                  isSummary
                    ? "hover:bg-(--confirm-hover)"
                    : "hover:bg-(--next-hover)",
                )}
                type="submit"
                variant={isSummary ? "secondary" : "default"}
              >
                {isSummary ? "Confirm" : "Next Step"}
              </Button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
