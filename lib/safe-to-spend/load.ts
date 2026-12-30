// Reads what the safe-to-spend math needs. Server code only (CLAUDE.md rule 5).
// Runs as the signed-in person, so Row Level Security also limits every read
// to their own rows.

import type { SupabaseClient } from "@supabase/supabase-js";
import { FALLBACK_TIME_ZONE } from "@/lib/auth/validation";
import { addDays, todayIn } from "@/lib/dates";
import { calculateSafeToSpend, type MoneySetup, type SafeToSpend } from "./calculate";
import { isSafeToSpendView, type SafeToSpendView } from "./display";

/** Supabase sends at most this many rows at once. */
const MAX_ROWS = 1000;
/** Look back a little further, to spot a subscription paid a few days early. */
const EXTRA_DAYS = 3;

export type LoadedSafeToSpend = {
  result: SafeToSpend;
  view: SafeToSpendView;
  today: string;
  savingsCents: number;
  isSample: boolean;
};

/**
 * Works out the number fresh from what's saved right now, so it's always
 * current (task 1.2.3). Returns null if anything couldn't be read: no number is
 * better than a wrong one (T7).
 */
export async function loadSafeToSpend(
  supabase: SupabaseClient,
  userId: string,
): Promise<LoadedSafeToSpend | null> {
  const [settings, money] = await Promise.all([
    supabase.from("settings").select("time_zone, safe_to_spend_view").eq("user_id", userId).maybeSingle(),
    supabase
      .from("money_setup")
      .select(
        "balance_today_cents, balance_as_of, balance_set_at, next_payday, pay_frequency, savings_per_period_cents, is_sample",
      )
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  if (settings.error || money.error) return failed(settings.error ?? money.error);

  const today = todayIn(settings.data?.time_zone ?? FALLBACK_TIME_ZONE);
  const view = settings.data?.safe_to_spend_view;
  const setup: MoneySetup | null = money.data && {
    balanceCents: money.data.balance_today_cents,
    balanceAsOf: money.data.balance_as_of,
    balanceSetAt: money.data.balance_set_at,
    nextPayday: money.data.next_payday,
    payFrequency: money.data.pay_frequency,
    savingsCents: money.data.savings_per_period_cents,
    isSample: money.data.is_sample,
  };

  const [transactions, bills, subscriptions] = await Promise.all([
    // Older transactions are already in the typed balance.
    supabase
      .from("transactions")
      .select("happened_on, added_at, amount_cents, description, direction")
      .eq("user_id", userId)
      .gte("happened_on", addDays(setup?.balanceAsOf ?? today, -EXTRA_DAYS)),
    supabase
      .from("bills")
      .select("name, amount_cents, due_on, repeats, due_day, is_confirmed, is_paid, is_dismissed")
      .eq("user_id", userId),
    supabase
      .from("subscriptions")
      .select("name, amount_cents, next_charge_on, charges_every, is_dismissed")
      .eq("user_id", userId),
  ]);
  for (const list of [transactions, bills, subscriptions]) {
    if (list.error) return failed(list.error);
    // Some rows may be missing, so the number could be too high.
    if ((list.data ?? []).length >= MAX_ROWS) return failed({ code: "too_many_rows" });
  }

  const result = calculateSafeToSpend({
    today,
    setup,
    transactions: (transactions.data ?? []).map((row) => ({
      happenedOn: row.happened_on,
      addedAt: row.added_at,
      amountCents: row.amount_cents,
      description: row.description,
      direction: row.direction,
    })),
    bills: (bills.data ?? []).map((row) => ({
      name: row.name,
      amountCents: row.amount_cents,
      dueOn: row.due_on,
      repeats: row.repeats,
      dueDay: row.due_day ?? null,
      isConfirmed: row.is_confirmed,
      isPaid: row.is_paid,
      isDismissed: row.is_dismissed,
    })),
    subscriptions: (subscriptions.data ?? []).map((row) => ({
      name: row.name,
      amountCents: row.amount_cents,
      nextChargeOn: row.next_charge_on,
      chargesEvery: row.charges_every,
      isDismissed: row.is_dismissed,
    })),
  });

  return {
    result,
    view: isSafeToSpendView(view) ? view : "per_day",
    today,
    savingsCents: setup?.savingsCents ?? 0,
    isSample: setup?.isSample ?? false,
  };
}

function failed(error: { code: string } | null): null {
  // Only the error code: never amounts or names (T14).
  console.error("Could not work out safe-to-spend.", { code: error?.code });
  return null;
}
