import type { ReactNode, Ref } from "react";

type StepHeadingProps = {
  headingRef: Ref<HTMLHeadingElement>;
  id?: string | undefined;
  children: ReactNode;
};

export const StepHeading = ({ headingRef, id, children }: StepHeadingProps) => (
  <h1
    className="text-2xl font-bold lg:text-3xl"
    id={id}
    ref={headingRef}
    tabIndex={-1}
  >
    {children}
  </h1>
);

type StepHeaderProps = {
  headingRef: Ref<HTMLHeadingElement>;
  headingId?: string | undefined;
  title: string;
  description: string;
};

export const StepHeader = ({
  headingRef,
  headingId,
  title,
  description,
}: StepHeaderProps) => (
  <header>
    <StepHeading headingRef={headingRef} id={headingId}>
      {title}
    </StepHeading>
    <p className="mt-2 text-muted-foreground">{description}</p>
  </header>
);
