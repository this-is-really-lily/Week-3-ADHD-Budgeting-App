// Reads the Supabase settings from .env.local (on your computer) or Vercel's
// settings (online). These names have no NEXT_PUBLIC_ prefix, so Next.js never
// sends them to the browser (ADR-0003, ADR-0007).

export type SupabaseConfig = {
  url: string;
  publishableKey: string;
};

export function getSupabaseConfig(): SupabaseConfig {
  const url = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;

  const missing = [
    !url && "SUPABASE_URL",
    !publishableKey && "SUPABASE_PUBLISHABLE_KEY",
  ].filter(Boolean);

  if (missing.length > 0 || !url || !publishableKey) {
    // Names only, never values, so this message is safe to show in logs.
    throw new Error(
      `Missing ${missing.join(" and ")}. Add ${missing.length > 1 ? "them" : "it"} to .env.local ` +
        "(see .env.example), then restart the app.",
    );
  }

  return { url, publishableKey };
}
