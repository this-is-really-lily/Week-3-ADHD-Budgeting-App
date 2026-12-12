import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  requestPasswordReset,
  signIn,
  signOut,
  signUp,
  updatePassword,
} from "@/app/actions/auth";
import { MESSAGES } from "@/lib/auth/messages";
import { getBasicSettings } from "@/lib/auth/settings";
import { seedSampleData } from "@/lib/sample-data/store";

// A pretend Supabase, so these tests never touch real accounts.
const fake = vi.hoisted(() => {
  const upsert = vi.fn();
  return {
    upsert,
    client: {
      auth: {
        signUp: vi.fn(),
        signInWithPassword: vi.fn(),
        signOut: vi.fn(),
        resetPasswordForEmail: vi.fn(),
        getUser: vi.fn(),
        updateUser: vi.fn(),
      },
      from: vi.fn(() => ({ upsert })),
    },
  };
});

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => fake.client }));

// Next.js's redirect() stops the action by throwing; we copy that.
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
}));

// Sample data and settings reads have their own tests; here we only check they're used.
vi.mock("@/lib/sample-data/store", () => ({ seedSampleData: vi.fn(async () => true) }));
vi.mock("@/lib/auth/settings", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/settings")>()),
  getBasicSettings: vi.fn(async () => null),
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ origin: "http://localhost:3000" }),
}));

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  Object.entries(fields).forEach(([key, value]) => data.set(key, value));
  return data;
}

const USER = { id: "11111111-1111-1111-1111-111111111111", email: "alex.test@example.com" };

beforeEach(() => {
  vi.clearAllMocks();
  fake.upsert.mockResolvedValue({ error: null });
  vi.mocked(getBasicSettings).mockResolvedValue(null);
});

describe("sign up", () => {
  it("refuses a 7-character password without calling Supabase", async () => {
    const result = await signUp({}, form({ email: "alex.test@example.com", password: "1234567" }));

    expect(result.fieldErrors?.password).toBe("Use at least 8 characters.");
    expect(result.email).toBe("alex.test@example.com");
    expect(fake.client.auth.signUp).not.toHaveBeenCalled();
  });

  it("creates the account, saves the time zone, adds sample data, and shows the privacy screen", async () => {
    fake.client.auth.signUp.mockResolvedValue({
      data: { user: USER, session: { access_token: "x" } },
      error: null,
    });

    await expect(
      signUp(
        {},
        form({
          email: "alex.test@example.com",
          password: "12345678",
          timeZone: "America/Chicago",
        }),
      ),
    ).rejects.toThrow(/^REDIRECT \/privacy$/);

    expect(fake.client.from).toHaveBeenCalledWith("settings");
    expect(seedSampleData).toHaveBeenCalledWith(
      fake.client,
      USER.id,
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    );
    expect(fake.upsert).toHaveBeenCalledWith(
      { user_id: USER.id, time_zone: "America/Chicago" },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
  });

  it("kindly says when the email already has an account", async () => {
    fake.client.auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: "user_already_exists" },
    });

    const result = await signUp({}, form({ email: "alex.test@example.com", password: "12345678" }));
    expect(result.formError).toBe(MESSAGES.emailAlreadyUsed);
  });
});

describe("sign in", () => {
  it("says the email and password don't match, and never returns the password", async () => {
    fake.client.auth.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: "invalid_credentials" },
    });

    const result = await signIn({}, form({ email: "alex.test@example.com", password: "wrongpass" }));

    expect(result.formError).toBe(MESSAGES.wrongEmailOrPassword);
    expect(JSON.stringify(result)).not.toContain("wrongpass");
  });

  it("asks for both boxes when they're empty", async () => {
    const result = await signIn({}, form({ email: "", password: "" }));

    expect(result.fieldErrors).toEqual({
      email: "Please type your email.",
      password: "Please type your password.",
    });
    expect(fake.client.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("goes Home when the email and password match and the privacy screen was seen", async () => {
    fake.client.auth.signInWithPassword.mockResolvedValue({
      data: { user: USER, session: {} },
      error: null,
    });
    vi.mocked(getBasicSettings).mockResolvedValue({
      timeZone: "America/Chicago",
      privacySeenAt: "2026-12-11T15:00:00Z",
    });

    await expect(
      signIn({}, form({ email: "alex.test@example.com", password: "12345678" })),
    ).rejects.toThrow(/^REDIRECT \/$/);
  });

  it("shows the privacy screen again if \"Got it\" was never tapped", async () => {
    fake.client.auth.signInWithPassword.mockResolvedValue({
      data: { user: USER, session: {} },
      error: null,
    });
    vi.mocked(getBasicSettings).mockResolvedValue({
      timeZone: "America/Chicago",
      privacySeenAt: null,
    });

    await expect(
      signIn({}, form({ email: "alex.test@example.com", password: "12345678" })),
    ).rejects.toThrow(/^REDIRECT \/privacy$/);
  });

  it("still signs in if saving settings fails, so nobody gets locked out", async () => {
    fake.client.auth.signInWithPassword.mockResolvedValue({
      data: { user: USER, session: {} },
      error: null,
    });
    fake.upsert.mockResolvedValue({ error: { code: "42501" } });
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      signIn({}, form({ email: "alex.test@example.com", password: "12345678" })),
    ).rejects.toThrow(/^REDIRECT \/$/);
    expect(quiet).toHaveBeenCalledWith("Could not save the settings row.", { code: "42501" });
    quiet.mockRestore();
  });
});

describe("sign out", () => {
  it("ends the session and goes to Sign in with a friendly note", async () => {
    fake.client.auth.signOut.mockResolvedValue({ error: null });

    await expect(signOut()).rejects.toThrow("REDIRECT /sign-in?signedOut=1");
    expect(fake.client.auth.signOut).toHaveBeenCalled();
  });
});

describe("forgot password", () => {
  it("sends a link back to this app's reset screen", async () => {
    fake.client.auth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });

    await expect(
      requestPasswordReset({}, form({ email: "alex.test@example.com" })),
    ).rejects.toThrow("REDIRECT /forgot-password/sent");
    expect(fake.client.auth.resetPasswordForEmail).toHaveBeenCalledWith("alex.test@example.com", {
      redirectTo: "http://localhost:3000/auth/callback?next=/reset-password",
    });
  });

  it("shows the same 'check your email' screen even if something went wrong", async () => {
    fake.client.auth.resetPasswordForEmail.mockResolvedValue({
      data: null,
      error: { code: "unexpected_failure" },
    });
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      requestPasswordReset({}, form({ email: "nobody.test@example.com" })),
    ).rejects.toThrow("REDIRECT /forgot-password/sent");
    quiet.mockRestore();
  });

  it("asks people to take a break after too many tries", async () => {
    fake.client.auth.resetPasswordForEmail.mockResolvedValue({
      data: null,
      error: { code: "over_email_send_rate_limit" },
    });

    const result = await requestPasswordReset({}, form({ email: "alex.test@example.com" }));
    expect(result.formError).toBe(MESSAGES.tooManyTries);
  });
});

describe("make a new password", () => {
  it("refuses a short new password", async () => {
    const result = await updatePassword({}, form({ password: "short" }));

    expect(result.fieldErrors?.password).toBe("Use at least 8 characters.");
    expect(fake.client.auth.updateUser).not.toHaveBeenCalled();
  });

  it("explains an expired link when nobody is signed in", async () => {
    fake.client.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });

    const result = await updatePassword({}, form({ password: "12345678" }));
    expect(result.formError).toBe(MESSAGES.linkExpired);
  });

  it("saves the new password and shows 'All set'", async () => {
    fake.client.auth.getUser.mockResolvedValue({ data: { user: USER }, error: null });
    fake.client.auth.updateUser.mockResolvedValue({ data: { user: USER }, error: null });

    await expect(updatePassword({}, form({ password: "12345678" }))).rejects.toThrow(
      "REDIRECT /reset-password/done",
    );
    expect(fake.client.auth.updateUser).toHaveBeenCalledWith({ password: "12345678" });
  });
});
