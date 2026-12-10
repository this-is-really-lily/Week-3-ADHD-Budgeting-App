import type { SupabaseClient } from "@supabase/supabase-js";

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
