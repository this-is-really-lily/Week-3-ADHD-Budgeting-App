// Saves, counts, and clears sample data. Server code only (CLAUDE.md rule 5).
// Every call runs as the signed-in person, so Row Level Security also makes
// sure people only ever touch their own rows.

import type { SupabaseClient } from "@supabase/supabase-js";
import { buildSampleData } from "./build";

/** Every table that can hold sample rows (category_rules never does). */
export const SAMPLE_TABLES = [
  "money_setup",
  "transactions",
  "bills",
  "subscriptions",
  "wishlist_items",
] as const;

export type SampleCounts = {
  transactions: number;
  bills: number;
  subscriptions: number;
  wishlistItems: number;
  /** Rows in all tables, including the sample money setup. */
  total: number;
};

/**
 * Adds the sample data for a new person. If any part fails to save, it removes
 * whatever was saved, so nobody is left with half the sample data. Returns
 * false if it couldn't save; sign-up still continues.
 */
export async function seedSampleData(
  supabase: SupabaseClient,
  userId: string,
  today: string,
): Promise<boolean> {
  const data = buildSampleData(today);
  const withOwner = <T extends object>(rows: T[]) => rows.map((row) => ({ ...row, user_id: userId }));

  const steps: [string, object[]][] = [
    ["money_setup", withOwner([{ ...data.moneySetup, balance_set_at: new Date().toISOString() }])],
    ["transactions", withOwner(data.transactions)],
    ["bills", withOwner(data.bills)],
    ["subscriptions", withOwner(data.subscriptions)],
    ["wishlist_items", withOwner(data.wishlistItems)],
  ];

  for (const [table, rows] of steps) {
    const { error } = await supabase.from(table).insert(rows);
    if (error) {
      // Only the table name and error code: never amounts or names.
      console.error("Could not save sample data.", { table, code: error.code });
      await clearSampleData(supabase, userId);
      return false;
    }
  }
  return true;
}

/** Deletes only rows marked as sample, and only this person's. */
export async function clearSampleData(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const results = await Promise.all(
    SAMPLE_TABLES.map((table) =>
      supabase.from(table).delete().eq("user_id", userId).eq("is_sample", true),
    ),
  );

  const failed = results.findIndex((result) => result.error);
  if (failed !== -1) {
    console.error("Could not clear sample data.", {
      table: SAMPLE_TABLES[failed],
      code: results[failed].error?.code,
    });
    return false;
  }
  return true;
}

/** How many sample rows the person still has, or null if it couldn't check. */
export async function countSampleRows(
  supabase: SupabaseClient,
  userId: string,
): Promise<SampleCounts | null> {
  const results = await Promise.all(
    SAMPLE_TABLES.map((table) =>
      supabase
        .from(table)
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("is_sample", true),
    ),
  );

  if (results.some((result) => result.error || result.count === null)) {
    console.error("Could not count sample data.");
    return null;
  }

  const [moneySetup, transactions, bills, subscriptions, wishlistItems] = results.map(
    (result) => result.count ?? 0,
  );
  return {
    transactions,
    bills,
    subscriptions,
    wishlistItems,
    total: moneySetup + transactions + bills + subscriptions + wishlistItems,
  };
}
