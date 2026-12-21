import type { SupabaseClient } from "@supabase/supabase-js";
import { FALLBACK_TIME_ZONE } from "./validation";

/**
 * Makes sure the person has their one settings row, with their time zone
 * (docs/architecture.md: "The browser's time zone is saved" at sign-up).
 * If the row already exists, nothing changes. Runs as the signed-in person,
 * so Row Level Security only lets them create their own row.
 *
 * Returns false if it couldn't save. Sign-in still continues: the next sign-in
 * tries again, so a short hiccup never locks anyone out.
 */
export async function ensureSettingsRow(
  supabase: SupabaseClient,
  userId: string,
  timeZone: string,
): Promise<boolean> {
  const { error } = await supabase
    .from("settings")
    .upsert(
      { user_id: userId, time_zone: timeZone },
      { onConflict: "user_id", ignoreDuplicates: true },
    );

  if (error) {
    // Only the error code: never emails, passwords, or other personal details.
    console.error("Could not save the settings row.", { code: error.code });
    return false;
  }
  return true;
}

export type BasicSettings = {
  timeZone: string;
  /** When the privacy screen was seen, or null if not yet. */
  privacySeenAt: string | null;
};

/** Reads the settings this feature needs, or null if they couldn't be read. */
export async function getBasicSettings(
  supabase: SupabaseClient,
  userId: string,
): Promise<BasicSettings | null> {
  const { data, error } = await supabase
    .from("settings")
    .select("time_zone, privacy_seen_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) {
    if (error) console.error("Could not read settings.", { code: error.code });
    return null;
  }
  return { timeZone: data.time_zone, privacySeenAt: data.privacy_seen_at };
}

/** The person's time zone, or UTC if it can't be read. */
export async function getTimeZone(supabase: SupabaseClient, userId: string): Promise<string> {
  return (await getBasicSettings(supabase, userId))?.timeZone ?? FALLBACK_TIME_ZONE;
}
