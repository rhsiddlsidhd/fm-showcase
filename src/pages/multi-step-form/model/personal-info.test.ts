import { describe, expect, it } from "vitest";
import { validatePersonalInfo } from "./personal-info";

const requiredError = "This field is required";
const emailError = "Please enter a valid email address";

const validInfo = {
  name: "Vanessa",
  email: "vanessa@example.com",
  phone: "+1 234 567 890",
};

describe("개인 정보 입력 검증", () => {
  it("세 항목이 모두 유효하면 오류가 없다", () => {
    expect(validatePersonalInfo(validInfo)).toStrictEqual({});
  });

  it("세 항목이 모두 비어 있으면 세 항목 모두에 필수 항목 오류가 나온다", () => {
    expect(
      validatePersonalInfo({ name: "", email: "", phone: "" }),
    ).toStrictEqual({
      name: requiredError,
      email: requiredError,
      phone: requiredError,
    });
  });

  it("이름이 공백뿐이면 이름에만 필수 항목 오류가 나온다", () => {
    expect(validatePersonalInfo({ ...validInfo, name: "   " })).toStrictEqual({
      name: requiredError,
    });
  });

  it("전화번호가 비어 있으면 전화번호에만 필수 항목 오류가 나온다", () => {
    expect(validatePersonalInfo({ ...validInfo, phone: "" })).toStrictEqual({
      phone: requiredError,
    });
  });

  it("전화번호가 공백뿐이면 전화번호에만 필수 항목 오류가 나온다", () => {
    expect(validatePersonalInfo({ ...validInfo, phone: "  " })).toStrictEqual({
      phone: requiredError,
    });
  });

  it("이메일이 공백뿐이면 형식 오류가 아니라 필수 항목 오류만 나온다", () => {
    expect(validatePersonalInfo({ ...validInfo, email: "  " })).toStrictEqual({
      email: requiredError,
    });
  });

  it.each([
    "vanessa@",
    "vanessaexample.com",
    "@example.com",
    "vanessa@exa mple.com",
    "vanessa@-example.com",
    "vanessa@example..com",
  ])(
    "이메일이 %s처럼 형식에 맞지 않으면 이메일에만 형식 오류가 나온다",
    (email) => {
      expect(validatePersonalInfo({ ...validInfo, email })).toStrictEqual({
        email: emailError,
      });
    },
  );

  it.each([
    "vanessa@example.com",
    "first.last+tag@mail.example.co",
    "vanessa@localhost",
  ])("이메일이 %s처럼 형식에 맞으면 오류가 없다", (email) => {
    expect(validatePersonalInfo({ ...validInfo, email })).toStrictEqual({});
  });

  it.each([
    ["스페이스", " vanessa@example.com "],
    ["탭", "\tvanessa@example.com\t"],
    ["줄바꿈", "\nvanessa@example.com\r\n"],
  ])(
    "유효한 이메일 앞뒤에 공백(%s)이 붙어 있어도 오류가 없다",
    (_whitespace, email) => {
      expect(validatePersonalInfo({ ...validInfo, email })).toStrictEqual({});
    },
  );

  it.each([
    ["앞 NBSP", " vanessa@example.com"],
    ["뒤 NBSP", "vanessa@example.com "],
    ["앞 전각 공백", "　vanessa@example.com"],
    ["뒤 전각 공백", "vanessa@example.com　"],
  ])(
    "유효한 이메일에 유니코드 공백(%s)이 붙어 있으면 이메일에만 형식 오류가 나온다",
    (_whitespace, email) => {
      expect(validatePersonalInfo({ ...validInfo, email })).toStrictEqual({
        email: emailError,
      });
    },
  );

  it.each([
    ["NBSP", "  "],
    ["전각 공백", "　　"],
  ])(
    "이메일이 %s뿐이면 형식 오류가 아니라 필수 항목 오류만 나온다",
    (_whitespace, email) => {
      expect(validatePersonalInfo({ ...validInfo, email })).toStrictEqual({
        email: requiredError,
      });
    },
  );

  it.each(["vanessa@münchen.de", "vanessa@例え.jp"])(
    "이메일이 %s처럼 국제화 도메인이면 이메일에만 형식 오류가 나온다",
    (email) => {
      expect(validatePersonalInfo({ ...validInfo, email })).toStrictEqual({
        email: emailError,
      });
    },
  );
});
