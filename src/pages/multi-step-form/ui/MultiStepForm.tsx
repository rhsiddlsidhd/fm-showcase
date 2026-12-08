import { cn } from "cn";
import { useLayoutEffect, useReducer, useRef, type SubmitEvent } from "react";
import { Button } from "@/shared/ui/button";
import {
  formReducer,
  initialFormState,
  previousStepOf,
  stepNumbers,
  type PersonalInfoErrors,
} from "../model/form-state";
import { AddOnStep } from "./AddOnStep";
import { PersonalInfoStep } from "./PersonalInfoStep";
import { PlanStep } from "./PlanStep";
import { StepIndicator } from "./StepIndicator";
import { SummaryStep } from "./SummaryStep";
import { ThankYouStep } from "./ThankYouStep";

const requiredError = "This field is required";

export const MultiStepForm = () => {
  const [state, dispatch] = useReducer(formReducer, initialFormState);
  const {
    step,
    stepChanges,
    personalInfo,
    errors,
    planId,
    billingCycle,
    showPlanError,
    addOnIds,
    announcement,
  } = state;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isSummary = step === "summary";
  const previousStep = previousStepOf(step);

  useLayoutEffect(() => {
    if (stepChanges === 0) return;

    headingRef.current?.focus();
  }, [stepChanges]);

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

    dispatch({ type: "personalInfoSubmitted", errors: nextErrors });
  }

  function submitStep(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    switch (step) {
      case "personal-info":
        submitPersonalInfo(event);
        break;
      case "plan":
        dispatch({ type: "planSubmitted" });
        break;
      case "add-ons":
        dispatch({ type: "addOnsSubmitted" });
        break;
      case "summary":
        dispatch({ type: "summaryConfirmed" });
        break;
    }
  }

  return (
    <main className="theme-multi-step-form flex min-h-dvh flex-col bg-background font-sans text-base text-foreground lg:grid lg:place-items-center lg:p-8">
      <p className="sr-only" role="status">
        {announcement}
      </p>
      <div className="flex w-full flex-1 flex-col lg:grid lg:min-h-[37.5rem] lg:max-w-(--form-shell-width) lg:grid-cols-[var(--step-panel-width)_minmax(0,1fr)] lg:rounded-(--shell-radius) lg:bg-card lg:p-4 lg:shadow-xl lg:shadow-foreground/5">
        <StepIndicator currentStep={stepNumbers[step]} />
        <form
          className="flex min-w-0 flex-1 flex-col lg:mx-auto lg:w-full lg:max-w-(--content-width) lg:pt-10 lg:pb-4"
          noValidate
          onSubmit={submitStep}
        >
          <div className="relative mx-(--mobile-gutter) -mt-[4.5625rem] mb-6 flex min-w-0 flex-col gap-6 rounded-lg bg-card px-6 py-8 shadow-xl shadow-foreground/5 sm:mx-auto sm:w-full sm:max-w-(--content-width) lg:mx-0 lg:mt-0 lg:mb-0 lg:gap-8 lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none lg:only:my-auto">
            {step === "personal-info" && (
              <PersonalInfoStep
                errors={errors}
                headingRef={headingRef}
                values={personalInfo}
                onChange={(field, value) =>
                  dispatch({ type: "personalInfoChanged", field, value })
                }
              />
            )}
            {step === "plan" && (
              <PlanStep
                billingCycle={billingCycle}
                headingRef={headingRef}
                planId={planId}
                showPlanError={showPlanError}
                onBillingCycleChange={(nextBillingCycle) =>
                  dispatch({
                    type: "billingCycleChanged",
                    billingCycle: nextBillingCycle,
                  })
                }
                onPlanChange={(nextPlanId) =>
                  dispatch({ type: "planSelected", planId: nextPlanId })
                }
              />
            )}
            {step === "add-ons" && (
              <AddOnStep
                billingCycle={billingCycle}
                headingRef={headingRef}
                selectedIds={addOnIds}
                onToggle={(addOnId) =>
                  dispatch({ type: "addOnToggled", addOnId })
                }
              />
            )}
            {isSummary && planId !== null && (
              <SummaryStep
                addOnIds={addOnIds}
                billingCycle={billingCycle}
                headingRef={headingRef}
                planId={planId}
                onChangePlan={() => dispatch({ type: "planChangeRequested" })}
              />
            )}
            {step === "complete" && <ThankYouStep headingRef={headingRef} />}
          </div>
          {step !== "complete" && (
            <footer className="mt-auto flex w-full items-center gap-4 bg-card p-(--mobile-gutter) lg:bg-transparent lg:px-0 lg:pt-4 lg:pb-0">
              {previousStep && (
                <Button
                  className="h-10 px-0 text-muted-foreground hover:bg-transparent hover:text-foreground lg:h-12 lg:text-base"
                  type="button"
                  variant="ghost"
                  onClick={() => dispatch({ type: "wentBack" })}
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
            </footer>
          )}
        </form>
      </div>
    </main>
  );
};
