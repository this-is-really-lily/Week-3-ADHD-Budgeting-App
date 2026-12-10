import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/server";

/**
 * The reset email's link lands here with a one-time code. The server swaps the
 * code for a sign-in session, then sends the person on, usually to
 * "Make a new password." If the link is old or already used, they go back to
 * Forgot password with a kind note.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
    console.error("Could not use a reset link.", { code: error.code });
  }

  // The Forgot password page sees "link=expired" and shows a kind note.
  const expired = new URL("/forgot-password", origin);
  expired.searchParams.set("link", "expired");
  return NextResponse.redirect(expired);
}
