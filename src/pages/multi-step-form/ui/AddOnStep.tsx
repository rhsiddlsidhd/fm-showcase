import { useId, type Ref } from "react";
import { Checkbox } from "@/shared/ui/checkbox";
import { FieldGroup, FieldLabel } from "@/shared/ui/field";
import { addOns, type AddOnId, type BillingCycle } from "../model/catalog";

type AddOnStepProps = {
  headingRef: Ref<HTMLHeadingElement>;
  billingCycle: BillingCycle;
  selectedIds: readonly AddOnId[];
  onToggle: (addOnId: AddOnId) => void;
};

export const AddOnStep = ({
  headingRef,
  billingCycle,
  selectedIds,
  onToggle,
}: AddOnStepProps) => {
  const id = useId();
  const unit = billingCycle === "yearly" ? "yr" : "mo";

  return (
    <>
      <header>
        <h1
          className="text-2xl font-bold lg:text-3xl"
          ref={headingRef}
          tabIndex={-1}
        >
          Pick add-ons
        </h1>
        <p className="mt-2 text-muted-foreground">
          Add-ons help enhance your gaming experience.
        </p>
      </header>
      <FieldGroup className="gap-3 lg:gap-4">
        {(Object.keys(addOns) as AddOnId[]).map((addOnId) => {
          const { name, description, [billingCycle]: price } = addOns[addOnId];
          const inputId = `${id}-${addOnId}`;
          const labelId = `${inputId}-label`;
          const detailsId = `${inputId}-details`;
          const priceId = `${inputId}-price`;

          return (
            <FieldLabel
              key={addOnId}
              className="w-full cursor-pointer gap-3 rounded-lg border bg-card p-3 hover:border-(--selection-border) has-data-checked:border-(--selection-border) has-data-checked:bg-(--choice-background) has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring lg:gap-5 lg:p-4"
              htmlFor={inputId}
            >
              <Checkbox
                aria-describedby={`${detailsId} ${priceId}`}
                aria-labelledby={labelId}
                checked={selectedIds.includes(addOnId)}
                className="size-5 cursor-pointer transition-none after:hidden data-checked:border-secondary data-checked:bg-secondary data-checked:bg-[url(/multi-step-form/images/icon-checkmark.svg)] data-checked:bg-center data-checked:bg-no-repeat [&_svg]:hidden"
                id={inputId}
                name="add-ons"
                value={addOnId}
                onCheckedChange={() => onToggle(addOnId)}
              />
              <span className="flex flex-1 flex-col gap-1">
                <span className="lg:text-base" id={labelId}>
                  {name}
                </span>
                <span
                  className="font-normal text-muted-foreground"
                  id={detailsId}
                >
                  {description}
                </span>
              </span>
              <span
                className="shrink-0 font-normal text-secondary"
                id={priceId}
              >
                {`+$${price}/${unit}`}
              </span>
            </FieldLabel>
          );
        })}
      </FieldGroup>
    </>
  );
};
