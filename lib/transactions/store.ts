// Reads and saves transactions, category fixes, and bill payments. Server code
// only (CLAUDE.md rule 5). Every call runs as the signed-in person and also
// asks for only their rows, so nobody can reach someone else's entries.
// Error logs hold only a code: never names or amounts (T14).

import type { SupabaseClient } from "@supabase/supabase-js";
import { isPaymentFor, type MatchableBill, type Payment } from "@/lib/bills/match";
import type { Category } from "@/lib/categories/rules";
import { isCategory, type CategoryMemory } from "@/lib/categories/suggest";
import { isSameName, nameKey } from "@/lib/names";
import type { CheckedTransaction, Direction } from "./validation";

export type SavedTransaction = {
  id: string;
  happenedOn: string;
  amountCents: number;
  description: string;
  category: string;
  direction: Direction;
  isSample: boolean;
};

/** Supabase sends at most this many rows at once. */
export const MAX_LISTED = 1000;

const COLUMNS = "id, happened_on, amount_cents, description, category, direction, is_sample";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type Row = {
  id: string;
  happened_on: string;
  amount_cents: number;
  description: string;
  category: string;
  direction: Direction;
  is_sample: boolean;
};

const fromRow = (row: Row): SavedTransaction => ({
  id: row.id,
  happenedOn: row.happened_on,
  amountCents: row.amount_cents,
  description: row.description,
  category: row.category,
  direction: row.direction,
  isSample: row.is_sample,
});

/** The person's newest entries, newest first, or null if they can't be read. */
export async function listTransactions(
  supabase: SupabaseClient,
  userId: string,
): Promise<SavedTransaction[] | null> {
  const { data, error } = await supabase
    .from("transactions")
    .select(COLUMNS)
    .eq("user_id", userId)
    .order("happened_on", { ascending: false })
    .order("added_at", { ascending: false })
    .limit(MAX_LISTED);
  if (error) return failed("list transactions", error);
  return ((data ?? []) as Row[]).map(fromRow);
}

/** One entry, "missing" if the person has no such entry, or null on an error. */
export async function getTransaction(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<SavedTransaction | "missing" | null> {
  if (!UUID.test(id)) return "missing";
  const { data, error } = await supabase
    .from("transactions")
    .select(COLUMNS)
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (error) return failed("read a transaction", error);
  return data ? fromRow(data as Row) : "missing";
}

/** What can be saved: a checked entry, or an earlier one being put back. */
type Savable = Omit<CheckedTransaction, "category"> & { category: string };

const toRow = (entry: Savable) => ({
  happened_on: entry.happenedOn,
  amount_cents: entry.amountCents,
  description: entry.description,
  category: entry.category,
  direction: entry.direction,
});

export async function insertTransaction(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  entry: CheckedTransaction,
): Promise<boolean> {
  // Typed in by the person, so it's theirs, not sample data.
  const { error } = await supabase
    .from("transactions")
    .insert({ ...toRow(entry), id, user_id: userId, is_sample: false });
  return worked("add a transaction", error);
}

/** Leaves is_sample alone: an edited sample entry stays sample. */
export async function updateTransaction(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  changes: Savable | { category: Category },
): Promise<boolean> {
  const { error } = await supabase
    .from("transactions")
    .update("amountCents" in changes ? toRow(changes) : { category: changes.category })
    .eq("user_id", userId)
    .eq("id", id);
  return worked("change a transaction", error);
}

export async function deleteTransaction(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<boolean> {
  const { error } = await supabase.from("transactions").delete().eq("user_id", userId).eq("id", id);
  return worked("delete a transaction", error);
}

/** The person's category fixes. Null on an error. */
export async function loadCategoryMemory(
  supabase: SupabaseClient,
  userId: string,
): Promise<CategoryMemory | null> {
  const { data, error } = await supabase
    .from("category_rules")
    .select("match_text, category")
    .eq("user_id", userId);
  if (error) return failed("read category fixes", error);
  const rules = (data ?? []) as { match_text: string; category: string }[];
  return Object.fromEntries(
    rules.flatMap((rule) => (isCategory(rule.category) ? [[rule.match_text, rule.category]] : [])),
  );
}

export async function rememberCategory(
  supabase: SupabaseClient,
  userId: string,
  description: string,
  category: Category,
): Promise<boolean> {
  const { error } = await supabase
    .from("category_rules")
    .upsert(
      { user_id: userId, match_text: nameKey(description), category },
      { onConflict: "user_id,match_text" },
    );
  return worked("remember a category", error);
}

/** Bills that count toward safe-to-spend: confirmed and not dismissed. */
export async function loadBills(
  supabase: SupabaseClient,
  userId: string,
): Promise<MatchableBill[] | null> {
  const { data, error } = await supabase
    .from("bills")
    .select("id, name, amount_cents, due_on, repeats, due_day, found_name, is_paid, last_paid_on")
    .eq("user_id", userId)
    .eq("is_confirmed", true)
    .eq("is_dismissed", false);
  if (error) return failed("read bills", error);
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    amountCents: row.amount_cents,
    dueOn: row.due_on,
    repeats: row.repeats,
    dueDay: row.due_day ?? null,
    foundName: row.found_name ?? null,
    isPaid: row.is_paid,
    lastPaidOn: row.last_paid_on,
  }));
}

/** Marks the bill's payment for one due date as paid. */
export async function markBillPaid(
  supabase: SupabaseClient,
  userId: string,
  billId: string,
  dueOn: string,
  paidOn: string,
): Promise<boolean> {
  const { error } = await supabase
    .from("bills")
    .update({ due_on: dueOn, is_paid: true, last_paid_on: paidOn })
    .eq("user_id", userId)
    .eq("id", billId);
  return worked("mark a bill paid", error);
}

export async function markBillUnpaid(
  supabase: SupabaseClient,
  userId: string,
  billId: string,
): Promise<boolean> {
  const { error } = await supabase
    .from("bills")
    .update({ is_paid: false, last_paid_on: null })
    .eq("user_id", userId)
    .eq("id", billId);
  return worked("mark a bill not paid", error);
}

/**
 * The bill this saved entry marked as paid, if any. If another entry with the
 * same name and day is still there, that one keeps the bill paid. "error"
 * means it couldn't check.
 */
export async function findBillPaidBy(
  supabase: SupabaseClient,
  userId: string,
  entry: Payment & { id: string },
  bills: MatchableBill[],
): Promise<MatchableBill | null | "error"> {
  const bill = bills.find((candidate) => isPaymentFor(entry, candidate));
  if (!bill) return null;

  const { data, error } = await supabase
    .from("transactions")
    .select("id, description")
    .eq("user_id", userId)
    .eq("happened_on", entry.happenedOn)
    .eq("direction", "out");
  if (error) {
    failed("check for a second payment", error);
    return "error";
  }
  const sameDay = (data ?? []) as { id: string; description: string }[];
  const hasTwin = sameDay.some(
    (other) => other.id !== entry.id && isSameName(other.description, entry.description),
  );
  return hasTwin ? null : bill;
}

function worked(what: string, error: { code: string } | null): boolean {
  if (error) failed(what, error);
  return !error;
}

function failed(what: string, error: { code: string }): null {
  console.error(`Could not ${what}.`, { code: error.code });
  return null;
}
