import { useState, type SubmitEvent } from "react";
import { Button } from "@/shared/ui/button";
import {
  PersonalInfoStep,
  type PersonalInfo,
  type PersonalInfoErrors,
} from "./PersonalInfoStep";

const requiredError = "This field is required";

export const MultiStepForm = () => {
  const [personalInfo, setPersonalInfo] = useState<PersonalInfo>({
    name: "",
    email: "",
    phone: "",
  });
  const [errors, setErrors] = useState<PersonalInfoErrors>({});
  const [isPlanStep, setIsPlanStep] = useState(false);

  function submitPersonalInfo(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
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
    if (Object.keys(nextErrors).length === 0) setIsPlanStep(true);
  }

  return (
    <div className="theme-multi-step-form min-h-dvh bg-background font-sans text-base text-foreground">
      <div className="mx-auto w-full max-w-(--content-width) p-(--mobile-gutter)">
        {isPlanStep ? (
          <h1 className="text-2xl font-bold lg:text-3xl">Select your plan</h1>
        ) : (
          <form
            className="flex flex-col gap-6"
            noValidate
            onSubmit={submitPersonalInfo}
          >
            <header>
              <h1 className="text-2xl font-bold lg:text-3xl">Personal info</h1>
              <p className="mt-2 text-muted-foreground">
                Please provide your name, email address, and phone number.
              </p>
            </header>
            <PersonalInfoStep
              values={personalInfo}
              errors={errors}
              onChange={(name, value) =>
                setPersonalInfo((previous) => ({ ...previous, [name]: value }))
              }
            />
            <Button
              className="h-10 self-end px-4 hover:bg-(--next-hover) lg:h-12 lg:px-6 lg:text-base"
              type="submit"
            >
              Next Step
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};
