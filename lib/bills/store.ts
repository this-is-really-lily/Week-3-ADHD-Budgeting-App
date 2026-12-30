// Reads and saves bills. Server code only (CLAUDE.md rule 5). Every call runs
// as the signed-in person and also asks for only their rows. Error logs hold
// only a code: never names or amounts (T14).

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Repeats } from "@/lib/dates";
import { listTransactions } from "@/lib/transactions/store";
import { findBills, type FoundBill } from "./find";
import type { MatchableBill } from "./match";

export type SavedBill = MatchableBill & {
  isConfirmed: boolean;
  isAddedByHand: boolean;
  isDismissed: boolean;
  isSample: boolean;
};

const COLUMNS =
  "id, name, amount_cents, due_on, repeats, due_day, found_name, is_paid, last_paid_on, is_confirmed, is_added_by_hand, is_dismissed, is_sample";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type BillRow = {
  id: string;
  name: string;
  amount_cents: number;
  due_on: string;
  repeats: Repeats;
  due_day: number | null;
  found_name: string | null;
  is_paid: boolean;
  last_paid_on: string | null;
  is_confirmed: boolean;
  is_added_by_hand: boolean;
  is_dismissed: boolean;
  is_sample: boolean;
};

const fromRow = (row: BillRow): SavedBill => ({
  id: row.id,
  name: row.name,
  amountCents: row.amount_cents,
  dueOn: row.due_on,
  repeats: row.repeats,
  dueDay: row.due_day,
  foundName: row.found_name,
  isPaid: row.is_paid,
  lastPaidOn: row.last_paid_on,
  isConfirmed: row.is_confirmed,
  isAddedByHand: row.is_added_by_hand,
  isDismissed: row.is_dismissed,
  isSample: row.is_sample,
});

/** Every bill, even dismissed ones, or null if they can't be read. */
async function listAllBills(supabase: SupabaseClient, userId: string): Promise<SavedBill[] | null> {
  const { data, error } = await supabase.from("bills").select(COLUMNS).eq("user_id", userId);
  if (error) return failed("list bills", error);
  return ((data ?? []) as BillRow[]).map(fromRow);
}

/**
 * The person's bills, plus any the app finds in their entries right now.
 * Found ones aren't saved until the person answers, so they're always up to
 * date. Null if anything couldn't be read.
 */
export async function loadBillsAndFound(
  supabase: SupabaseClient,
  userId: string,
  today: string,
): Promise<{ bills: SavedBill[]; found: FoundBill[] } | null> {
  const [all, entries, subscriptions] = await Promise.all([
    listAllBills(supabase, userId),
    listTransactions(supabase, userId),
    supabase.from("subscriptions").select("name").eq("user_id", userId),
  ]);
  if (subscriptions.error) return failed("read subscription names", subscriptions.error);
  if (!all || !entries) return null;

  const knownNames = [
    ...all.flatMap((bill) => [bill.name, bill.foundName ?? bill.name]),
    ...((subscriptions.data ?? []) as { name: string }[]).map((row) => row.name),
  ];
  return {
    bills: all.filter((bill) => bill.isConfirmed && !bill.isDismissed),
    found: findBills(entries, knownNames, today),
  };
}

/** One bill, "missing" if the person has no such bill, or null on an error. */
export async function getBill(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<SavedBill | "missing" | null> {
  if (!UUID.test(id)) return "missing";
  const { data, error } = await supabase
    .from("bills")
    .select(COLUMNS)
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (error) return failed("read a bill", error);
  return data ? fromRow(data as BillRow) : "missing";
}

export async function insertBill(
  supabase: SupabaseClient,
  userId: string,
  row: Omit<BillRow, "last_paid_on"> & { last_paid_on?: string | null },
): Promise<boolean> {
  const { error } = await supabase.from("bills").insert({ ...row, user_id: userId });
  return worked("add a bill", error);
}

export async function updateBill(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  changes: Partial<Omit<BillRow, "id">>,
): Promise<boolean> {
  const { error } = await supabase.from("bills").update(changes).eq("user_id", userId).eq("id", id);
  return worked("change a bill", error);
}

export async function deleteBill(supabase: SupabaseClient, userId: string, id: string): Promise<boolean> {
  const { error } = await supabase.from("bills").delete().eq("user_id", userId).eq("id", id);
  return worked("delete a bill", error);
}

function worked(what: string, error: { code: string } | null): boolean {
  if (error) failed(what, error);
  return !error;
}

function failed(what: string, error: { code: string }): null {
  console.error(`Could not ${what}.`, { code: error.code });
  return null;
}
