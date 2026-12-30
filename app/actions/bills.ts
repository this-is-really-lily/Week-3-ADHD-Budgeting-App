"use server";

// Adds, confirms, edits, and removes bills (tasks 2.1.1 to 2.1.3).
// Rules: docs/architecture.md, "Bills".

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { HOME_PATH } from "@/lib/auth/routes";
import { requireSignedIn } from "@/lib/auth/session";
import { getTimeZone } from "@/lib/auth/settings";
import type { FoundBill } from "@/lib/bills/find";
import { isBillName, nextUnpaidDate } from "@/lib/bills/match";
import { billsPathWithNote, type BillNote } from "@/lib/bills/notes";
import {
  deleteBill,
  getBill,
  insertBill,
  loadBillsAndFound,
  updateBill,
  type SavedBill,
} from "@/lib/bills/store";
import {
  checkBill,
  MAX_BILL_NAME,
  readBillForm,
  type BillErrors,
  type CheckedBill,
} from "@/lib/bills/validation";
import { dayOfMonth, todayIn } from "@/lib/dates";
import { isSameName } from "@/lib/names";

export type BillFormState = { fieldErrors?: BillErrors; formError?: string };

const SAVE_FAILED = "We couldn't save that just now. What you typed is still here. Please try again.";
const TRY_AGAIN = "That didn't work just now. Nothing changed. Please try again.";
const GONE = "We couldn't find that bill. It may have been removed already.";

/**
 * Saves the form. With an "id" it changes that bill, with "from" it confirms a
 * found bill with changes, and with neither it adds a new one.
 */
export async function saveBill(_previous: BillFormState, formData: FormData): Promise<BillFormState> {
  const { supabase, user } = await requireSignedIn();
  const id = readText(formData, "id");
  const from = readText(formData, "from");

  const today = todayIn(await getTimeZone(supabase, user.id));
  const loaded = await loadBillsAndFound(supabase, user.id, today);
  if (!loaded) return { formError: SAVE_FAILED };

  const saved = id ? loaded.bills.find((bill) => bill.id === id) : undefined;
  const found = from ? loaded.found.find((bill) => bill.from === from) : undefined;
  if ((id && !saved) || (from && !found)) return { formError: GONE };

  const savedDate = saved ? nextUnpaidDate(saved) : found?.dueOn;
  const result = checkBill(readBillForm(formData), today, savedDate);
  if (!result.ok) return { fieldErrors: result.errors };
  const bill = result.checked;

  // Payments are matched to bills by name, so two can't share one.
  const twin = loaded.bills.find((other) => other.id !== saved?.id && isBillName(bill.name, other));
  if (twin) {
    return {
      fieldErrors: { name: `You already have this one as "${twin.name}." Add a word to tell them apart.` },
    };
  }

  if (saved) {
    if (!(await updateBill(supabase, user.id, saved.id, toChanges(saved, bill)))) {
      return { formError: SAVE_FAILED };
    }
    finish("saved");
  }
  if (found) {
    const newId = await saveFound(supabase, user.id, found, bill);
    if (!newId) return { formError: SAVE_FAILED };
    finish("confirmed", newId);
  }
  const newId = crypto.randomUUID();
  const added = await insertBill(supabase, user.id, {
    id: newId,
    name: bill.name,
    amount_cents: bill.amountCents,
    due_on: bill.dueOn,
    repeats: bill.repeats,
    due_day: dayOfMonth(bill.dueOn),
    found_name: null,
    is_paid: false,
    is_confirmed: true,
    is_added_by_hand: true,
    is_dismissed: false,
    is_sample: false,
  });
  if (!added) return { formError: SAVE_FAILED };
  finish("added", newId);
}

/** "Yes, it's a bill": saves a found bill just as it is. */
export async function confirmFoundBill(
  _previous: BillFormState,
  formData: FormData,
): Promise<BillFormState> {
  const { supabase, user } = await requireSignedIn();
  const found = await findAgain(supabase, user.id, readText(formData, "from"));
  if (!found) return { formError: TRY_AGAIN };
  if (found === "missing") finish("already");

  const id = await saveFound(supabase, user.id, found, { ...found, name: shortName(found) });
  if (!id) return { formError: TRY_AGAIN };
  finish("confirmed", id);
}

/** "Not a bill": remembers the answer, so it isn't found again. */
export async function dismissFoundBill(
  _previous: BillFormState,
  formData: FormData,
): Promise<BillFormState> {
  const { supabase, user } = await requireSignedIn();
  const found = await findAgain(supabase, user.id, readText(formData, "from"));
  if (!found) return { formError: TRY_AGAIN };
  if (found === "missing") finish("already");

  const id = await saveFound(supabase, user.id, found, { ...found, name: shortName(found) }, true);
  if (!id) return { formError: TRY_AGAIN };
  finish("not-a-bill", id);
}

/** Deletes a bill added by hand. A found one is dismissed instead. */
export async function removeBill(_previous: BillFormState, formData: FormData): Promise<BillFormState> {
  const { supabase, user } = await requireSignedIn();
  const bill = await getBill(supabase, user.id, readText(formData, "id"));
  if (!bill) return { formError: TRY_AGAIN };
  if (bill === "missing" || bill.isDismissed) return { formError: GONE };

  const worked = bill.isAddedByHand
    ? await deleteBill(supabase, user.id, bill.id)
    : await updateBill(supabase, user.id, bill.id, { is_dismissed: true });
  if (!worked) return { formError: TRY_AGAIN };
  if (bill.isAddedByHand) finish("deleted");
  finish("not-a-bill", bill.id);
}

/** Takes back "Not a bill." */
export async function undoNotABill(_previous: BillFormState, formData: FormData): Promise<BillFormState> {
  const { supabase, user } = await requireSignedIn();
  const bill = await getBill(supabase, user.id, readText(formData, "id"));
  if (!bill) return { formError: TRY_AGAIN };

  if (bill !== "missing" && bill.isDismissed) {
    // One that was never confirmed goes back to being found from the entries.
    const worked = bill.isConfirmed
      ? await updateBill(supabase, user.id, bill.id, { is_dismissed: false })
      : await deleteBill(supabase, user.id, bill.id);
    if (!worked) return { formError: TRY_AGAIN };
  }
  finish("undone");
}

/** Looks for the found bill again, so nothing sent by the browser is trusted. */
async function findAgain(
  supabase: SupabaseClient,
  userId: string,
  from: string,
): Promise<FoundBill | "missing" | null> {
  const today = todayIn(await getTimeZone(supabase, userId));
  const loaded = await loadBillsAndFound(supabase, userId, today);
  return loaded && (loaded.found.find((bill) => bill.from === from) ?? "missing");
}

/** Saves a found bill with the person's answer. Gives back its new id. */
async function saveFound(
  supabase: SupabaseClient,
  userId: string,
  found: FoundBill,
  bill: CheckedBill,
  isDismissed = false,
): Promise<string | null> {
  const id = crypto.randomUUID();
  // The newest payment is already in the entries, so it's saved as paid and the
  // next date is worked out from it. A changed date or repeat starts fresh.
  const isSameSchedule = bill.dueOn === found.dueOn && bill.repeats === found.repeats;
  const worked = await insertBill(supabase, userId, {
    id,
    name: bill.name,
    amount_cents: bill.amountCents,
    repeats: bill.repeats,
    due_on: isSameSchedule ? found.lastPaidOn : bill.dueOn,
    due_day: isSameSchedule ? found.dueDay : dayOfMonth(bill.dueOn),
    found_name: found.name,
    is_paid: isSameSchedule,
    last_paid_on: found.lastPaidOn,
    is_confirmed: !isDismissed,
    is_added_by_hand: false,
    is_dismissed: isDismissed,
    is_sample: found.isSample,
  });
  return worked ? id : null;
}

function toChanges(saved: SavedBill, bill: CheckedBill) {
  const isSameSchedule = bill.dueOn === nextUnpaidDate(saved) && bill.repeats === saved.repeats;
  const isRenamed = !isSameName(saved.name, bill.name);
  return {
    name: bill.name,
    amount_cents: bill.amountCents,
    // Their entries may still use the old name.
    ...(isRenamed && saved.foundName === null ? { found_name: saved.name } : {}),
    ...(isSameSchedule
      ? {}
      : {
          repeats: bill.repeats,
          due_on: bill.dueOn,
          due_day: dayOfMonth(bill.dueOn),
          is_paid: false,
        }),
  };
}

/** Entries can have longer names than bills. */
function shortName(found: FoundBill): string {
  return found.name.slice(0, MAX_BILL_NAME).trim();
}

function readText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/** Shows the list, with every page's numbers worked out again. */
function finish(note: BillNote, billId?: string): never {
  revalidatePath(HOME_PATH, "layout");
  redirect(billsPathWithNote(note, billId));
}
