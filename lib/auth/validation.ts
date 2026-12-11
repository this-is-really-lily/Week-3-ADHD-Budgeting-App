// Checks what people type before anything is sent to Supabase (T5).
// The messages are kind and say how to fix the problem (T9).

export const PASSWORD_MIN_LENGTH = 8; // Decided Nov 24, 2026 (docs/architecture.md)
export const PASSWORD_MAX_LENGTH = 72; // Supabase can't use longer passwords
export const EMAIL_MAX_LENGTH = 254;
const TIME_ZONE_MAX_LENGTH = 64; // Matches the settings.time_zone column check
export const FALLBACK_TIME_ZONE = "UTC";

// Deliberately simple: something@something.something, with no spaces.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type FieldErrors = {
  email?: string;
  password?: string;
};

export function cleanEmail(raw: FormDataEntryValue | null): string {
  return typeof raw === "string" ? raw.trim() : "";
}

export function readPassword(raw: FormDataEntryValue | null): string {
  return typeof raw === "string" ? raw : "";
}

export function checkEmail(email: string): string | undefined {
  if (email === "") return "Please type your email.";
  if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    return "That email doesn't look quite right. Check it and try again.";
  }
  return undefined;
}

/** For new passwords: sign up and reset. */
export function checkNewPassword(password: string): string | undefined {
  if (password === "") return "Please type a password.";
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`;
  }
  return undefined;
}

/** For signing in: only checks that something was typed. */
export function checkExistingPassword(password: string): string | undefined {
  return password === "" ? "Please type your password." : undefined;
}

/**
 * The browser sends its time zone, like "America/Chicago". The server checks it
 * is real before saving it (database design, assumption 11). If it isn't, we
 * use UTC so sign-up still works, and the person can change it later.
 */
export function cleanTimeZone(raw: FormDataEntryValue | null): string {
  if (typeof raw !== "string" || raw === "" || raw.length > TIME_ZONE_MAX_LENGTH) {
    return FALLBACK_TIME_ZONE;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: raw });
    return raw;
  } catch {
    return FALLBACK_TIME_ZONE;
  }
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.values(errors).some(Boolean);
}
