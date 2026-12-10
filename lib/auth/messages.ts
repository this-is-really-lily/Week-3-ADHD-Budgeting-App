// Turns Supabase's technical error codes into kind, plain words (T9, 5.1).
// People never see raw error codes.

export const MESSAGES = {
  wrongEmailOrPassword:
    "That email and password don't match. Try again, or reset your password.",
  emailAlreadyUsed: "That email already has an account. Want to sign in instead?",
  tooManyTries: "Too many tries. Take a short break and try again in a few minutes.",
  weakPassword: "That password is easy to guess. Try a longer one.",
  samePassword: "That's the password you already have. Pick a new one.",
  emailLooksWrong: "That email doesn't look quite right. Check it and try again.",
  linkExpired: "Your reset link has expired or was already used. Let's send a new one.",
  somethingWentWrong: "Something went wrong on our side. Please try again in a moment.",
} as const;

const MESSAGE_FOR_CODE: Record<string, string> = {
  invalid_credentials: MESSAGES.wrongEmailOrPassword,
  user_already_exists: MESSAGES.emailAlreadyUsed,
  email_exists: MESSAGES.emailAlreadyUsed,
  over_request_rate_limit: MESSAGES.tooManyTries,
  over_email_send_rate_limit: MESSAGES.tooManyTries,
  weak_password: MESSAGES.weakPassword,
  same_password: MESSAGES.samePassword,
  email_address_invalid: MESSAGES.emailLooksWrong,
};

export function isRateLimitCode(code: string | undefined): boolean {
  return code === "over_request_rate_limit" || code === "over_email_send_rate_limit";
}

export function messageForAuthError(error: { code?: string } | null | undefined): string {
  return (error?.code && MESSAGE_FOR_CODE[error.code]) || MESSAGES.somethingWentWrong;
}
