import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getSupabaseConfig } from "./config";

/**
 * A Supabase client for server code only: server pages, server actions, and
 * route handlers. It reads and writes the sign-in cookie for this visit.
 * The browser never gets this client or the key (CLAUDE.md rule 5, ADR-0007).
 */
export async function createClient() {
  // Wait for the real visit. Supabase checks the clock to see if a sign-in has
  // expired, and Next.js doesn't allow reading the time while it prepares a
  // page ahead of time (docs: 01-getting-started/08-caching.md, "Random values
  // and timestamps").
  await connection();
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseConfig();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Server pages can't change cookies, only actions and route handlers
          // can. That's fine: proxy.ts refreshes the cookie on every visit.
        }
      },
    },
  });
}
