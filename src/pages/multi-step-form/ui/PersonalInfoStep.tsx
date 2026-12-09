import { useId, type Ref } from "react";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import type { PersonalInfo, PersonalInfoErrors } from "../model/form-state";
import { StepHeader } from "./StepHeader";

const fields = [
  {
    name: "name",
    label: "Name",
    type: "text",
    autoComplete: "name",
    placeholder: "e.g. Stephen King",
  },
  {
    name: "email",
    label: "Email Address",
    type: "email",
    autoComplete: "email",
    placeholder: "e.g. stephenking@lorem.com",
  },
  {
    name: "phone",
    label: "Phone Number",
    type: "tel",
    autoComplete: "tel",
    placeholder: "e.g. +1 234 567 890",
  },
] as const;

type PersonalInfoStepProps = {
  headingRef: Ref<HTMLHeadingElement>;
  values: PersonalInfo;
  errors: PersonalInfoErrors;
  failedSubmits: number;
  onChange: (name: keyof PersonalInfo, value: string) => void;
};

export const PersonalInfoStep = ({
  headingRef,
  values,
  errors,
  failedSubmits,
  onChange,
}: PersonalInfoStepProps) => {
  const id = useId();

  return (
    <>
      <StepHeader
        description="Please provide your name, email address, and phone number."
        headingRef={headingRef}
        title="Personal info"
      />
      <FieldGroup className="gap-4 lg:gap-6">
        {fields.map(({ name, label, type, autoComplete, placeholder }) => {
          const inputId = `${id}-${name}`;
          const errorId = `${inputId}-error`;
          const error = errors[name];

          return (
            <Field key={name} className="gap-1 lg:gap-2">
              <div className="flex flex-wrap justify-between gap-x-3">
                <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
                {error && (
                  <FieldError
                    key={failedSubmits}
                    id={errorId}
                    className="font-bold"
                  >
                    {error}
                  </FieldError>
                )}
              </div>
              <Input
                aria-describedby={error ? errorId : undefined}
                aria-invalid={error ? true : undefined}
                autoComplete={autoComplete}
                className="rounded-lg font-medium shadow-none lg:h-12 lg:px-4"
                id={inputId}
                name={name}
                placeholder={placeholder}
                required
                type={type}
                value={values[name]}
                onChange={(event) => onChange(name, event.currentTarget.value)}
              />
            </Field>
          );
        })}
      </FieldGroup>
    </>
  );
};
