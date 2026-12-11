import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "./config";
import { HOME_PATH, SIGN_IN_PATH, isSignedOutOnlyPath, needsSignIn } from "@/lib/auth/routes";

/**
 * Runs before every page (from proxy.ts). It does two quick jobs:
 * 1. Refreshes the sign-in cookie so people stay signed in (T3).
 * 2. Sends signed-out visitors to Sign in, and signed-in people away from
 *    the sign-in pages.
 * This is only a first check. Every signed-in page and action checks again
 * before touching data (ADR-0007).
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const { url, publishableKey } = getSupabaseConfig();

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // getUser() asks Supabase to confirm the cookie is real, not just read it.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (!user && needsSignIn(pathname)) {
    return redirectKeepingCookies(request, response, SIGN_IN_PATH);
  }
  if (user && isSignedOutOnlyPath(pathname)) {
    return redirectKeepingCookies(request, response, HOME_PATH);
  }
  return response;
}

// A redirect must carry any refreshed cookie, or the person would be signed out.
function redirectKeepingCookies(
  request: NextRequest,
  response: NextResponse,
  pathname: string,
): NextResponse {
  const target = request.nextUrl.clone();
  target.pathname = pathname;
  target.search = "";
  const redirect = NextResponse.redirect(target);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}
