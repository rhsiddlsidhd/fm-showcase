export type BillingCycle = "monthly" | "yearly";

export const plans = {
  arcade: {
    name: "Arcade",
    monthly: 9,
    yearly: 90,
    icon: "/multi-step-form/images/icon-arcade.svg",
  },
  advanced: {
    name: "Advanced",
    monthly: 12,
    yearly: 120,
    icon: "/multi-step-form/images/icon-advanced.svg",
  },
  pro: {
    name: "Pro",
    monthly: 15,
    yearly: 150,
    icon: "/multi-step-form/images/icon-pro.svg",
  },
};

export const addOns = {
  "online-service": {
    name: "Online service",
    description: "Access to multiplayer games",
    monthly: 1,
    yearly: 10,
  },
  "larger-storage": {
    name: "Larger storage",
    description: "Extra 1TB of cloud save",
    monthly: 2,
    yearly: 20,
  },
  "customizable-profile": {
    name: "Customizable profile",
    description: "Custom theme on your profile",
    monthly: 2,
    yearly: 20,
  },
};

export type PlanId = keyof typeof plans;
export type AddOnId = keyof typeof addOns;
