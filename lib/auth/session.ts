import type { User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SIGN_IN_PATH } from "./routes";

/**
 * The real "who is this?" check for signed-in pages. getUser() asks Supabase
 * to confirm the cookie, so it can't be faked. Signed-out visitors go to
 * Sign in (ADR-0007).
 */
export async function requireUser(): Promise<User> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    redirect(SIGN_IN_PATH);
  }
  return data.user;
}
