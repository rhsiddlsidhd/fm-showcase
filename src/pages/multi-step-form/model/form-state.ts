import {
  addOns,
  plans,
  type AddOnId,
  type BillingCycle,
  type PlanId,
} from "./catalog";
import { validatePersonalInfo } from "./personal-info";
import { formatCycleLabel, formatPeriodTotal } from "./price";
import { calculateTotal } from "./total";

export type Step =
  "personal-info" | "plan" | "add-ons" | "summary" | "complete";

type PersonalInfoField = "name" | "email" | "phone";
export type PersonalInfo = Record<PersonalInfoField, string>;
export type PersonalInfoErrors = Partial<PersonalInfo>;

const previousSteps = {
  plan: "personal-info",
  "add-ons": "plan",
  summary: "add-ons",
} satisfies Record<Exclude<Step, "personal-info" | "complete">, Step>;

export const stepNumbers = {
  "personal-info": 1,
  plan: 2,
  "add-ons": 3,
  summary: 4,
  complete: 4,
} satisfies Record<Step, number>;

export const previousStepOf = (step: Step): Step | null =>
  step === "personal-info" || step === "complete" ? null : previousSteps[step];

export type FormEvent =
  | { type: "personalInfoChanged"; field: PersonalInfoField; value: string }
  | { type: "personalInfoSubmitted" }
  | { type: "planSelected"; planId: PlanId }
  | { type: "billingCycleChanged"; billingCycle: BillingCycle }
  | { type: "planSubmitted" }
  | { type: "addOnToggled"; addOnId: AddOnId }
  | { type: "addOnsSubmitted" }
  | { type: "planChangeRequested" }
  | { type: "summaryConfirmed" }
  | { type: "wentBack" };

export type FormState = {
  step: Step;
  // 단계가 바뀐 횟수. 첫 마운트와 구분해 제목에 포커스를 옮길 시점을 알린다.
  stepChanges: number;
  personalInfo: PersonalInfo;
  errors: PersonalInfoErrors;
  planId: PlanId | null;
  billingCycle: BillingCycle;
  showPlanError: boolean;
  // 진행에 실패한 횟수. 같은 오류로 다시 실패해도 오류 요소를 새로 만들어 다시 알린다.
  failedSubmits: number;
  addOnIds: AddOnId[];
  announcement: string;
  // 요약을 마지막으로 보여 준 때의 총액. 다시 열 때 달라졌는지 비교한다.
  shownSummary: { total: number; billingCycle: BillingCycle } | null;
};

export const initialFormState: FormState = {
  step: "personal-info",
  stepChanges: 0,
  personalInfo: { name: "", email: "", phone: "" },
  errors: {},
  planId: null,
  billingCycle: "monthly",
  showPlanError: false,
  failedSubmits: 0,
  addOnIds: [],
  announcement: "",
  shownSummary: null,
};

const goTo = (state: FormState, step: Step): FormState => ({
  ...state,
  step,
  stepChanges: state.stepChanges + 1,
});

const openSummary = (state: FormState): FormState => {
  const { planId, billingCycle, addOnIds, shownSummary } = state;
  if (planId === null) return state;

  const total = calculateTotal({ planId, billingCycle, addOnIds });
  const summaryTotal = formatPeriodTotal(total, billingCycle);
  const changed =
    shownSummary !== null &&
    summaryTotal !==
      formatPeriodTotal(shownSummary.total, shownSummary.billingCycle);

  return goTo(
    {
      ...state,
      announcement: changed
        ? `Total updated to ${summaryTotal}.`
        : state.announcement,
      shownSummary: { total, billingCycle },
    },
    "summary",
  );
};

export const formReducer = (state: FormState, event: FormEvent): FormState => {
  switch (event.type) {
    case "personalInfoChanged":
      return {
        ...state,
        personalInfo: { ...state.personalInfo, [event.field]: event.value },
      };
    case "personalInfoSubmitted": {
      const errors = validatePersonalInfo(state.personalInfo);
      return Object.keys(errors).length === 0
        ? goTo({ ...state, errors }, "plan")
        : { ...state, errors, failedSubmits: state.failedSubmits + 1 };
    }
    case "planSelected":
      return {
        ...state,
        planId: event.planId,
        showPlanError: false,
        announcement: `${plans[event.planId].name} plan selected.`,
      };
    case "billingCycleChanged":
      return {
        ...state,
        billingCycle: event.billingCycle,
        announcement: `${formatCycleLabel(event.billingCycle)} billing selected.`,
      };
    case "planSubmitted":
      return state.planId === null
        ? {
            ...state,
            showPlanError: true,
            failedSubmits: state.failedSubmits + 1,
          }
        : goTo(state, "add-ons");
    case "addOnToggled": {
      const isSelected = state.addOnIds.includes(event.addOnId);
      return {
        ...state,
        addOnIds: isSelected
          ? state.addOnIds.filter((id) => id !== event.addOnId)
          : [...state.addOnIds, event.addOnId],
        announcement: `${addOns[event.addOnId].name} ${isSelected ? "removed" : "selected"}.`,
      };
    }
    case "addOnsSubmitted":
      return openSummary(state);
    case "planChangeRequested":
      return goTo(state, "plan");
    case "summaryConfirmed":
      return goTo(state, "complete");
    case "wentBack": {
      const previousStep = previousStepOf(state.step);
      return previousStep === null
        ? state
        : goTo({ ...state, showPlanError: false }, previousStep);
    }
  }
};
