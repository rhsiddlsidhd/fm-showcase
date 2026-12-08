const stepLabels = ["Your info", "Select plan", "Add-ons", "Summary"];

export const StepIndicator = ({ currentStep }: { currentStep: number }) => (
  <ol
    aria-label="Form steps"
    className="mb-6 flex list-decimal flex-wrap gap-4 text-sm"
  >
    {stepLabels.map((label, index) => {
      const number = index + 1;

      return (
        <li
          aria-current={number === currentStep ? "step" : undefined}
          className="flex items-center gap-2 aria-[current=step]:font-bold"
          key={label}
        >
          <span>{number}</span>
          <span>{label}</span>
        </li>
      );
    })}
  </ol>
);
