import { useState, type SubmitEvent } from "react";
import { Button } from "@/shared/ui/button";
import type { AddOnId, BillingCycle, PlanId } from "../model/catalog";
import { AddOnStep } from "./AddOnStep";
import {
  PersonalInfoStep,
  type PersonalInfo,
  type PersonalInfoErrors,
} from "./PersonalInfoStep";
import { PlanStep } from "./PlanStep";
import { SummaryStep } from "./SummaryStep";

const requiredError = "This field is required";

type Step = "personal-info" | "plan" | "add-ons" | "summary";

const previousSteps = {
  plan: "personal-info",
  "add-ons": "plan",
  summary: "add-ons",
} satisfies Record<Exclude<Step, "personal-info">, Step>;

export const MultiStepForm = () => {
  const [personalInfo, setPersonalInfo] = useState<PersonalInfo>({
    name: "",
    email: "",
    phone: "",
  });
  const [errors, setErrors] = useState<PersonalInfoErrors>({});
  const [step, setStep] = useState<Step>("personal-info");
  const [planId, setPlanId] = useState<PlanId | null>(null);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [showPlanError, setShowPlanError] = useState(false);
  const [addOnIds, setAddOnIds] = useState<AddOnId[]>([]);
  const previousStep = step === "personal-info" ? null : previousSteps[step];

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
        setStep("summary");
        break;
    }
  }

  function toggleAddOn(addOnId: AddOnId) {
    setAddOnIds((previous) =>
      previous.includes(addOnId)
        ? previous.filter((id) => id !== addOnId)
        : [...previous, addOnId],
    );
  }

  return (
    <div className="theme-multi-step-form min-h-dvh bg-background font-sans text-base text-foreground">
      <div className="mx-auto w-full max-w-(--content-width) p-(--mobile-gutter)">
        <form className="flex flex-col gap-6" noValidate onSubmit={submitStep}>
          {step === "personal-info" && (
            <>
              <header>
                <h1 className="text-2xl font-bold lg:text-3xl">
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
              planId={planId}
              showPlanError={showPlanError}
              onBillingCycleChange={setBillingCycle}
              onPlanChange={(nextPlanId) => {
                setPlanId(nextPlanId);
                setShowPlanError(false);
              }}
            />
          )}
          {step === "add-ons" && (
            <AddOnStep
              billingCycle={billingCycle}
              selectedIds={addOnIds}
              onToggle={toggleAddOn}
            />
          )}
          {step === "summary" && planId !== null && (
            <SummaryStep
              addOnIds={addOnIds}
              billingCycle={billingCycle}
              planId={planId}
              onChangePlan={() => setStep("plan")}
            />
          )}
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
            {step !== "summary" && (
              <Button
                className="ml-auto h-10 px-4 hover:bg-(--next-hover) lg:h-12 lg:px-6 lg:text-base"
                type="submit"
              >
                Next Step
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
