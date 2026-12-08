import {
  addOns,
  plans,
  type AddOnId,
  type BillingCycle,
  type PlanId,
} from "./catalog";

type TotalSelection = {
  planId: PlanId;
  billingCycle: BillingCycle;
  addOnIds: readonly AddOnId[];
};

export const calculateTotal = ({
  planId,
  billingCycle,
  addOnIds,
}: TotalSelection): number =>
  addOnIds.reduce(
    (total, id) => total + addOns[id][billingCycle],
    plans[planId][billingCycle],
  );
