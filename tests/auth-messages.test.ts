import { describe, expect, it } from "vitest";
import { MESSAGES, isRateLimitCode, messageForAuthError } from "@/lib/auth/messages";

describe("kind messages for Supabase errors", () => {
  it.each([
    ["invalid_credentials", MESSAGES.wrongEmailOrPassword],
    ["user_already_exists", MESSAGES.emailAlreadyUsed],
    ["email_exists", MESSAGES.emailAlreadyUsed],
    ["over_request_rate_limit", MESSAGES.tooManyTries],
    ["over_email_send_rate_limit", MESSAGES.tooManyTries],
    ["weak_password", MESSAGES.weakPassword],
    ["same_password", MESSAGES.samePassword],
    ["email_address_invalid", MESSAGES.emailLooksWrong],
  ])("turns %s into plain words", (code, message) => {
    expect(messageForAuthError({ code })).toBe(message);
  });

  it("uses a calm general message for anything unexpected", () => {
    expect(messageForAuthError({ code: "something_new" })).toBe(MESSAGES.somethingWentWrong);
    expect(messageForAuthError(null)).toBe(MESSAGES.somethingWentWrong);
  });

  it("never shows red-flag words or technical codes", () => {
    for (const message of Object.values(MESSAGES)) {
      expect(message).not.toMatch(/error|invalid|fail|_/i);
    }
  });

  it("knows which codes mean 'too many tries'", () => {
    expect(isRateLimitCode("over_request_rate_limit")).toBe(true);
    expect(isRateLimitCode("invalid_credentials")).toBe(false);
  });
});
