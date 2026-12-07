type TotalSelection = {
  planId: "arcade" | "advanced" | "pro";
  billingCycle: "monthly" | "yearly";
  addOnIds: readonly (
    "online-service" | "larger-storage" | "customizable-profile"
  )[];
};

export const calculateTotal: (selection: TotalSelection) => number = () => 0;
