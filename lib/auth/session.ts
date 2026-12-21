import type { SupabaseClient, User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SIGN_IN_PATH } from "./routes";

/**
 * The real "who is this?" check for signed-in pages and actions. getUser() asks
 * Supabase to confirm the cookie, so it can't be faked. Signed-out visitors go
 * to Sign in (ADR-0007). Returns the person and a Supabase client that acts as
 * them, so Row Level Security applies to every query.
 */
export async function requireSignedIn(): Promise<{ supabase: SupabaseClient; user: User }> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    redirect(SIGN_IN_PATH);
  }
  return { supabase, user: data.user };
}

/** Same check, when only the person is needed. */
export async function requireUser(): Promise<User> {
  const { user } = await requireSignedIn();
  return user;
}
