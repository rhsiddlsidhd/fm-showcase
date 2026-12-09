import type { PersonalInfo, PersonalInfoErrors } from "./form-state";

const requiredError = "This field is required";
const emailError = "Please enter a valid email address";

// HTML Living Standard의 "valid email address" 정의. <input type="email">과 같은 판정이다.
const validEmailPattern =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

export const validatePersonalInfo = (
  info: PersonalInfo,
): PersonalInfoErrors => {
  const errors: PersonalInfoErrors = {};
  const email = info.email.trim();

  if (info.name.trim() === "") errors.name = requiredError;
  if (email === "") errors.email = requiredError;
  else if (!validEmailPattern.test(email)) errors.email = emailError;
  if (info.phone.trim() === "") errors.phone = requiredError;

  return errors;
};
