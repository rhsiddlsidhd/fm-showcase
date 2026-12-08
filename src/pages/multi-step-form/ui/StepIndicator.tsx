import { cn } from "cn";

const stepLabels = ["Your info", "Select plan", "Add-ons", "Summary"];

export const StepIndicator = ({ currentStep }: { currentStep: number }) => (
  <ol
    aria-label="Form steps"
    className="flex h-43 shrink-0 list-decimal items-start justify-center gap-4 bg-secondary bg-[url(/multi-step-form/images/bg-sidebar-mobile.svg)] bg-cover bg-top px-(--mobile-gutter) pt-8 text-sm text-primary-foreground lg:h-auto lg:flex-col lg:justify-start lg:gap-8 lg:rounded-lg lg:bg-[url(/multi-step-form/images/bg-sidebar-desktop.svg)] lg:bg-bottom lg:px-8 lg:pt-10"
  >
    {stepLabels.map((label, index) => {
      const number = index + 1;
      const isCurrent = number === currentStep;

      return (
        <li
          aria-current={isCurrent ? "step" : undefined}
          aria-label={`Step ${number}, ${label}`}
          className="flex items-center gap-4"
          key={label}
        >
          <span
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-full border border-(--sidebar-step-border) font-bold",
              isCurrent && "border-accent bg-accent text-accent-foreground",
            )}
          >
            {number}
          </span>
          <div className="hidden leading-tight uppercase lg:block">
            <p className="text-xs text-primary-foreground/70">Step {number}</p>
            <p className="font-bold tracking-wider">{label}</p>
          </div>
        </li>
      );
    })}
  </ol>
);
