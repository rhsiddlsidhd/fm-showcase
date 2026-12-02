import { describe, expect, it } from "vitest";
import { parseSearchQuery } from "./search-query";

describe("IPv4 검색어 판정", () => {
  it.each(["8.8.8.8", "0.0.0.0", "255.255.255.255"])(
    "%s는 IPv4 검색어로 조회할 수 있다",
    (value) => {
      expect(parseSearchQuery(value)).toEqual({ kind: "ipv4", value });
    },
  );

  it.each([
    "256.1.1.1",
    "1.256.1.1",
    "1.1.256.1",
    "1.1.1.256",
    "999.1.1.1",
    "01.2.3.4",
    "1.02.3.4",
    "1.2.03.4",
    "1.2.3.04",
    "1.2.3",
    "1.2.3.4.5",
    "-1.2.3.4",
    "+1.2.3.4",
    "1e0.2.3.4",
  ])("%s는 유효한 IPv4 검색어가 아니다", (value) => {
    expect(parseSearchQuery(value)).toBeNull();
  });
});

describe("IPv6 검색어 판정", () => {
  it.each([
    "2001:db8::1",
    "::1",
    "1::2",
    "::",
    "::ffff:1.2.3.4",
    "2001:DB8::1",
    "1:2:3:4:5:6:7:8",
    "ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff",
    "::2:3:4:5:6:7:8",
    "1::3:4:5:6:7:8",
    "1:2::4:5:6:7:8",
    "1:2:3::5:6:7:8",
    "1:2:3:4::6:7:8",
    "1:2:3:4:5::7:8",
    "1:2:3:4:5:6::8",
    "1:2:3:4:5:6:7::",
    "1:2:3:4:5:6:1.2.3.4",
    "1:2:3:4:5::1.2.3.4",
    "::0.0.0.0",
    "::ffff:255.255.255.255",
  ])("%s는 IPv6 검색어로 조회할 수 있다", (value) => {
    expect(parseSearchQuery(value)).toEqual({ kind: "ipv6", value });
  });

  it.each([
    "fe80::1%eth0",
    "[::1]",
    "1:2:3:4:5:6:7:8:9",
    "12345::1",
    "1::2::3",
    ":::",
    ":1::2",
    "1::2:",
    ":1::",
    "::1:",
    "1:2:3:4:5:6:7",
    "1:2:3:4:5:6:7:8::",
    "1:2:3:4:5:6:7:8:",
    ":1:2:3:4:5:6:7:8",
    "gggg::1",
    "::ffff:256.2.3.4",
    "::ffff:01.2.3.4",
    "1:2:3:4:5:6::1.2.3.4",
    "1:2:3:4:5:1.2.3.4",
    "1.2.3.4::",
  ])("%s는 유효한 IPv6 검색어가 아니다", (value) => {
    expect(parseSearchQuery(value)).toBeNull();
  });
});

describe("도메인 검색어 판정", () => {
  it.each([
    "example.com",
    "a-b.example.co.kr",
    "EXAMPLE.COM",
    "a.b",
    "123.example",
    "example.1a",
  ])("%s는 도메인 검색어로 조회할 수 있다", (value) => {
    expect(parseSearchQuery(value)).toEqual({ kind: "domain", value });
  });

  it("63자 레이블이 든 도메인은 조회할 수 있다", () => {
    const value = `${"a".repeat(63)}.com`;

    expect(parseSearchQuery(value)).toEqual({ kind: "domain", value });
  });

  it("전체 길이가 253자인 도메인은 조회할 수 있다", () => {
    const value = [
      "a".repeat(63),
      "b".repeat(63),
      "c".repeat(63),
      "d".repeat(61),
    ].join(".");

    expect(parseSearchQuery(value)).toEqual({ kind: "domain", value });
  });

  it.each([
    "example",
    "https://example.com",
    "example.com/path",
    "-a.com",
    "a-.com",
    "a..com",
    "example .com",
    "example.123",
    ".example.com",
    "example.com.",
    "example_com.org",
    "example.com:443",
  ])("%s는 유효한 도메인 검색어가 아니다", (value) => {
    expect(parseSearchQuery(value)).toBeNull();
  });

  it("64자 레이블이 든 도메인은 형식 오류다", () => {
    const value = `${"a".repeat(64)}.com`;

    expect(parseSearchQuery(value)).toBeNull();
  });

  it("각 레이블 길이가 허용 범위여도 전체 길이가 254자면 형식 오류다", () => {
    const value = [
      "a".repeat(63),
      "b".repeat(63),
      "c".repeat(63),
      "d".repeat(62),
    ].join(".");

    expect(parseSearchQuery(value)).toBeNull();
  });

  it.each(["xn--3e0b707e.kr", "xn--p1ai.example"])(
    "%s는 퓨니코드 도메인 검색어로 조회할 수 있다",
    (value) => {
      expect(parseSearchQuery(value)).toEqual({ kind: "domain", value });
    },
  );

  it.each(["한국.kr", "münchen.de", "例え.jp"])(
    "%s는 ASCII가 아닌 문자가 있어 형식 오류다",
    (value) => {
      expect(parseSearchQuery(value)).toBeNull();
    },
  );
});

describe("검색 입력 공백과 형식 오류 판정", () => {
  it.each([
    { input: " 8.8.8.8 ", kind: "ipv4", value: "8.8.8.8" },
    { input: "\t8.8.8.8\n", kind: "ipv4", value: "8.8.8.8" },
    { input: " example.com ", kind: "domain", value: "example.com" },
    { input: " 2001:DB8::1 ", kind: "ipv6", value: "2001:DB8::1" },
  ])(
    "'$input'은 앞뒤 공백을 제거한 $value로 조회할 수 있다",
    ({ input, kind, value }) => {
      expect(parseSearchQuery(input)).toEqual({ kind, value });
    },
  );

  it.each(["", "   ", "\t"])("빈 입력 '%s'은 형식 오류다", (value) => {
    expect(parseSearchQuery(value)).toBeNull();
  });

  it("IP 주소와 도메인 어느 형식에도 맞지 않는 입력은 형식 오류다", () => {
    expect(parseSearchQuery("not a domain")).toBeNull();
  });
});
