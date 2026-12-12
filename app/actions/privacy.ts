"use server";

import { redirect } from "next/navigation";
import { HOME_PATH } from "@/lib/auth/routes";
import { requireSignedIn } from "@/lib/auth/session";

/**
 * "Got it, take me Home" on the privacy screen. Saves when it was first seen,
 * so it isn't shown again (6.2). The ".is(null)" part means a later visit from
 * More → Your data never changes the first date.
 */
export async function acknowledgePrivacy(): Promise<void> {
  const { supabase, user } = await requireSignedIn();

  const { error } = await supabase
    .from("settings")
    .update({ privacy_seen_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("privacy_seen_at", null);

  if (error) {
    // Not a blocker: the screen just shows again at the next sign-in.
    console.error("Could not save that the privacy screen was seen.", { code: error.code });
  }
  redirect(HOME_PATH);
}
