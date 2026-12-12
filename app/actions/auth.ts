"use server";

// Server actions: the server code that the sign-in forms send their answers to.
// Only this server code talks to Supabase; the browser never does
// (CLAUDE.md rule 5, ADR-0007).

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ensureSettingsRow, getBasicSettings } from "@/lib/auth/settings";
import { HOME_PATH, PRIVACY_PATH } from "@/lib/auth/routes";
import { todayIn } from "@/lib/dates";
import { seedSampleData } from "@/lib/sample-data/store";
import { MESSAGES, isRateLimitCode, messageForAuthError } from "@/lib/auth/messages";
import {
  checkEmail,
  checkExistingPassword,
  checkNewPassword,
  cleanEmail,
  cleanTimeZone,
  hasErrors,
  readPassword,
  type FieldErrors,
} from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/server";

/** What a form gets back when something needs fixing. Never holds the password. */
export type AuthFormState = {
  email?: string;
  fieldErrors?: FieldErrors;
  formError?: string;
};

export async function signUp(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = cleanEmail(formData.get("email"));
  const password = readPassword(formData.get("password"));
  const fieldErrors = { email: checkEmail(email), password: checkNewPassword(password) };
  if (hasErrors(fieldErrors)) return { email, fieldErrors };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return { email, formError: messageForAuthError(error) };

  // Email confirmation is off (ADR-0006), so a session should come back.
  if (!data.session || !data.user) {
    return { email, formError: "Your account is ready. Please sign in to continue." };
  }

  const timeZone = cleanTimeZone(formData.get("timeZone"));
  await ensureSettingsRow(supabase, data.user.id, timeZone);
  // Every new person starts with clearly labeled sample data (ADR-0002).
  // If it can't be saved, sign-up still works; Home just has no sample data.
  await seedSampleData(supabase, data.user.id, todayIn(timeZone));
  // First visit: privacy screen, then Home (docs/architecture.md, "First visit").
  redirect(PRIVACY_PATH);
}

export async function signIn(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = cleanEmail(formData.get("email"));
  const password = readPassword(formData.get("password"));
  const fieldErrors = { email: checkEmail(email), password: checkExistingPassword(password) };
  if (hasErrors(fieldErrors)) return { email, fieldErrors };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { email, formError: messageForAuthError(error) };

  // In case saving settings failed at sign-up, try again now.
  await ensureSettingsRow(supabase, data.user.id, cleanTimeZone(formData.get("timeZone")));
  // The privacy screen keeps showing until "Got it" is tapped once
  // (decided Dec 11, 2026). If settings can't be read, go Home.
  const settings = await getBasicSettings(supabase, data.user.id);
  // A later step adds "Welcome back" for people away 7+ days (5.1).
  redirect(settings && !settings.privacySeenAt ? PRIVACY_PATH : HOME_PATH);
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/sign-in?signedOut=1");
}

export async function requestPasswordReset(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = cleanEmail(formData.get("email"));
  const emailError = checkEmail(email);
  if (emailError) return { email, fieldErrors: { email: emailError } };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=/reset-password`,
  });

  if (error && isRateLimitCode(error.code)) {
    return { email, formError: MESSAGES.tooManyTries };
  }
  if (error) {
    console.error("Could not send a reset email.", { code: error.code });
  }
  // Always the same next screen, so nobody can use this form to find out
  // which emails have an account.
  redirect("/forgot-password/sent");
}

export async function updatePassword(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const password = readPassword(formData.get("password"));
  const passwordError = checkNewPassword(password);
  if (passwordError) return { fieldErrors: { password: passwordError } };

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { formError: MESSAGES.linkExpired };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { formError: messageForAuthError(error) };

  redirect("/reset-password/done");
}

// The address of this app (localhost on your computer, or the Vercel address),
// so the reset email links back here. Supabase only allows the addresses on its
// redirect list (docs/architecture.md, open question 3).
async function siteOrigin(): Promise<string> {
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  if (origin) return origin;
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "https";
  return `${protocol}://${host}`;
}
