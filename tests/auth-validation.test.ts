import { describe, expect, it } from "vitest";
import {
  FALLBACK_TIME_ZONE,
  checkEmail,
  checkExistingPassword,
  checkNewPassword,
  cleanEmail,
  cleanTimeZone,
} from "@/lib/auth/validation";

describe("email check", () => {
  it("accepts a normal email and trims spaces around it", () => {
    expect(cleanEmail("  alex.test@example.com ")).toBe("alex.test@example.com");
    expect(checkEmail("alex.test@example.com")).toBeUndefined();
  });

  it("asks for an email when the box is empty", () => {
    expect(checkEmail("")).toBe("Please type your email.");
  });

  it.each(["alex", "alex@example", "alex @example.com", "@example.com"])(
    "kindly refuses %s",
    (email) => {
      expect(checkEmail(email)).toMatch(/doesn't look quite right/);
    },
  );

  it("treats a missing value as empty", () => {
    expect(cleanEmail(null)).toBe("");
  });
});

describe("new password check (8+ characters)", () => {
  it("refuses 7 characters", () => {
    expect(checkNewPassword("1234567")).toBe("Use at least 8 characters.");
  });

  it("accepts exactly 8 characters", () => {
    expect(checkNewPassword("12345678")).toBeUndefined();
  });

  it("refuses more than 72 characters, which Supabase can't use", () => {
    expect(checkNewPassword("a".repeat(72))).toBeUndefined();
    expect(checkNewPassword("a".repeat(73))).toBe("Use 72 characters or fewer.");
  });

  it("asks for a password when the box is empty", () => {
    expect(checkNewPassword("")).toBe("Please type a password.");
  });
});

describe("sign-in password check", () => {
  it("only checks that something was typed", () => {
    expect(checkExistingPassword("")).toBe("Please type your password.");
    expect(checkExistingPassword("x")).toBeUndefined();
  });
});

describe("time zone check", () => {
  it("keeps a real time zone", () => {
    expect(cleanTimeZone("America/Chicago")).toBe("America/Chicago");
  });

  it.each([null, "", "Not/AZone", "x".repeat(65)])("falls back to UTC for %s", (value) => {
    expect(cleanTimeZone(value)).toBe(FALLBACK_TIME_ZONE);
  });
});
