import { describe, expect, it } from "vitest";
import { isSignedOutOnlyPath, needsSignIn, safeNextPath } from "@/lib/auth/routes";

describe("which pages need sign-in", () => {
  it.each(["/", "/more", "/reset-password", "/reset-password/done"])(
    "%s needs a signed-in person",
    (path) => {
      expect(needsSignIn(path)).toBe(true);
    },
  );

  it.each(["/sign-in", "/sign-up", "/forgot-password", "/forgot-password/sent", "/auth/callback"])(
    "%s is open to signed-out visitors",
    (path) => {
      expect(needsSignIn(path)).toBe(false);
    },
  );

  it("sends signed-in people away from the sign-in pages, but not from the email link", () => {
    expect(isSignedOutOnlyPath("/sign-in")).toBe(true);
    expect(isSignedOutOnlyPath("/auth/callback")).toBe(false);
  });
});

describe("safe 'go here next' addresses", () => {
  it("allows addresses inside the app", () => {
    expect(safeNextPath("/reset-password")).toBe("/reset-password");
  });

  it.each([null, "", "https://evil.example", "//evil.example", "/\\evil.example", "reset"])(
    "sends %s Home instead of leaving the app",
    (next) => {
      expect(safeNextPath(next)).toBe("/");
    },
  );
});
