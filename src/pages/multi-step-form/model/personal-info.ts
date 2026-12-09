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
  // <input type="email">의 값 정리는 앞뒤 ASCII 공백만 지운다. 필수값 판정은 trim() 그대로다.
  const sanitizedEmail = info.email.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, "");

  if (info.name.trim() === "") errors.name = requiredError;
  if (info.email.trim() === "") errors.email = requiredError;
  else if (!validEmailPattern.test(sanitizedEmail)) errors.email = emailError;
  if (info.phone.trim() === "") errors.phone = requiredError;

  return errors;
};
