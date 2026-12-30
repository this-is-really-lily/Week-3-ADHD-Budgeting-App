// Which addresses need someone signed in, and which are for signed-out people.

export const HOME_PATH = "/";
export const SIGN_IN_PATH = "/sign-in";
export const PRIVACY_PATH = "/privacy";
export const YOUR_DATA_PATH = "/more/your-data";
export const START_FRESH_PATH = "/start-fresh";
export const SET_UP_BALANCE_PATH = "/set-up/balance";
export const SET_UP_PAYDAY_PATH = "/set-up/payday";
export const UPDATE_BALANCE_PATH = "/update-balance";
export const HOW_ITS_WORKED_OUT_PATH = "/how-its-worked-out";
export const TRANSACTIONS_PATH = "/transactions";
export const ADD_TRANSACTION_PATH = "/transactions/add";

export function editTransactionPath(id: string): string {
  return `${TRANSACTIONS_PATH}/${encodeURIComponent(id)}`;
}

export function deleteTransactionPath(id: string): string {
  return `${editTransactionPath(id)}/delete`;
}

export const BILLS_PATH = "/bills";
export const ADD_BILL_PATH = "/bills/add";

export function editBillPath(id: string): string {
  return `${BILLS_PATH}/${encodeURIComponent(id)}`;
}

export function removeBillPath(id: string): string {
  return `${editBillPath(id)}/remove`;
}

/** Edit a bill the app found. "from" is the entry it was found from. */
export function editFoundBillPath(from: string): string {
  return `${ADD_BILL_PATH}?from=${encodeURIComponent(from)}`;
}

/** Pages for people who aren't signed in. Signed-in people are sent Home. */
export const SIGNED_OUT_ONLY_PATHS = [
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/forgot-password/sent",
] as const;

/** Addresses anyone may open, signed in or not. */
export const OPEN_TO_ALL_PATHS = ["/auth/callback"] as const;

export function isSignedOutOnlyPath(pathname: string): boolean {
  return (SIGNED_OUT_ONLY_PATHS as readonly string[]).includes(pathname);
}

export function isOpenToAllPath(pathname: string): boolean {
  return (OPEN_TO_ALL_PATHS as readonly string[]).includes(pathname);
}

/** Everything else (Home, More, reset password) needs a signed-in person. */
export function needsSignIn(pathname: string): boolean {
  return !isSignedOutOnlyPath(pathname) && !isOpenToAllPath(pathname);
}

/**
 * Only allows a "go here next" address inside this app, like "/reset-password".
 * Blocks outside addresses ("https://…", "//evil.example") so a link can't send
 * people to another website after signing in (an "open redirect").
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return HOME_PATH;
  }
  return next;
}
