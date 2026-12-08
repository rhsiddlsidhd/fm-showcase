import type { Ref } from "react";

export const ThankYouStep = ({
  headingRef,
}: {
  headingRef: Ref<HTMLHeadingElement>;
}) => (
  <section className="flex flex-col items-center gap-4 py-12 text-center lg:py-20">
    <img
      alt=""
      className="size-14 lg:size-20"
      src="/multi-step-form/images/icon-thank-you.svg"
    />
    <h1
      className="text-2xl font-bold lg:text-3xl"
      ref={headingRef}
      tabIndex={-1}
    >
      Thank you!
    </h1>
    <p className="text-muted-foreground">
      Thanks for confirming your subscription! We hope you have fun using our
      platform. If you ever need support, please feel free to email us at
      support@loremgaming.com.
    </p>
  </section>
);
