import type { BillingCycle } from "./catalog";

const cycles = {
  monthly: { label: "Monthly", unit: "mo", period: "month", totalPrefix: "+" },
  yearly: { label: "Yearly", unit: "yr", period: "year", totalPrefix: "" },
} satisfies Record<BillingCycle, object>;

export const formatCycleLabel = (billingCycle: BillingCycle): string =>
  cycles[billingCycle].label;

export const formatPrice = (amount: number, billingCycle: BillingCycle) =>
  `$${amount}/${cycles[billingCycle].unit}`;

export const formatAddOnPrice = (amount: number, billingCycle: BillingCycle) =>
  `+${formatPrice(amount, billingCycle)}`;

export const formatTotalPrice = (amount: number, billingCycle: BillingCycle) =>
  `${cycles[billingCycle].totalPrefix}${formatPrice(amount, billingCycle)}`;

export const formatTotalLabel = (billingCycle: BillingCycle): string =>
  `Total (per ${cycles[billingCycle].period})`;

export const formatPeriodTotal = (amount: number, billingCycle: BillingCycle) =>
  `$${amount} per ${cycles[billingCycle].period}`;
