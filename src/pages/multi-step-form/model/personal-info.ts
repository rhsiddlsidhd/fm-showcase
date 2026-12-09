import type { PersonalInfo, PersonalInfoErrors } from "./form-state";

export const validatePersonalInfo: (
  info: PersonalInfo,
) => PersonalInfoErrors = () => {
  throw new Error("validatePersonalInfo is not implemented");
};
