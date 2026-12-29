"use server";

// Adds, edits, and deletes transactions, and fixes their categories
// (tasks 1.1.1 to 1.1.3). Rules: docs/architecture.md, "Transactions".

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { HOME_PATH } from "@/lib/auth/routes";
import { requireSignedIn } from "@/lib/auth/session";
import { getTimeZone } from "@/lib/auth/settings";
import { isSameName } from "@/lib/names";
import { matchBill, type BillMatch, type MatchableBill } from "@/lib/bills/match";
import { isCategory, suggestCategory, type CategoryMemory } from "@/lib/categories/suggest";
import { todayIn } from "@/lib/dates";
import { listPathWithNote, type TransactionNote } from "@/lib/transactions/notes";
import {
  deleteTransaction,
  findBillPaidBy,
  getTransaction,
  insertTransaction,
  loadBills,
  loadCategoryMemory,
  markBillPaid,
  markBillUnpaid,
  rememberCategory,
  updateTransaction,
  type SavedTransaction,
} from "@/lib/transactions/store";
import {
  checkTransaction,
  readTransactionForm,
  type CheckedTransaction,
  type TransactionErrors,
} from "@/lib/transactions/validation";

/** The one question asked before saving, when an entry looks like a bill. */
export type BillQuestion = {
  /** Sent back with the answer, so it can't be used for a different question. */
  key: string;
  kind: BillMatch["kind"];
  billName: string;
  billAmountCents: number;
  /** Only for an unpaid bill. */
  dueOn: string | null;
};

export type TransactionFormState = {
  fieldErrors?: TransactionErrors;
  formError?: string;
  question?: BillQuestion;
};

const SAVE_FAILED = "We couldn't save that just now. What you typed is still here. Please try again.";
const BILL_NOT_MARKED =
  "We saved your entry, but couldn't mark the bill as paid. Please check your list before trying again.";
const GONE = "We couldn't find that entry. It may have been deleted already.";
const DELETE_FAILED = "We couldn't delete that just now. Nothing changed. Please try again.";

type Person = { supabase: SupabaseClient; userId: string };

/** Saves a new entry, or changes one when the form has an "id". */
export async function saveTransaction(
  _previous: TransactionFormState,
  formData: FormData,
): Promise<TransactionFormState> {
  const { supabase, user } = await requireSignedIn();
  const person = { supabase, userId: user.id };

  const id = formData.get("id");
  let saved: SavedTransaction | null = null;
  if (typeof id === "string" && id !== "") {
    const found = await getTransaction(supabase, user.id, id);
    if (!found) return { formError: SAVE_FAILED };
    if (found === "missing") return { formError: GONE };
    saved = found;
  }

  const today = todayIn(await getTimeZone(supabase, user.id));
  const result = checkTransaction(readTransactionForm(formData), today, saved?.happenedOn);
  if (!result.ok) return { fieldErrors: result.errors };
  const entry = result.checked;

  const [bills, memory] = await Promise.all([
    loadBills(supabase, user.id),
    loadCategoryMemory(supabase, user.id),
  ]);
  if (!bills || !memory) return { formError: SAVE_FAILED };

  const outcome = saved
    ? await saveChanges(person, saved, entry, bills, formData)
    : await saveNew(person, entry, bills, formData);
  if (typeof outcome !== "string") return outcome;

  // "Same payment" saves nothing, so there's no category to remember.
  const remembered = outcome === "not-twice" || (await rememberFix(person, entry, saved, memory));
  finish(!remembered && !outcome.includes("bill") ? "category-not-remembered" : outcome);
}

async function saveNew(
  { supabase, userId }: Person,
  entry: CheckedTransaction,
  bills: MatchableBill[],
  formData: FormData,
): Promise<TransactionNote | TransactionFormState> {
  const match = matchBill(entry, bills);
  const answer = match && readAnswer(formData, match);
  if (match && !answer) return { question: toQuestion(match) };
  if (match?.kind === "already_paid" && answer === "yes") return "not-twice";

  const id = crypto.randomUUID();
  if (!(await insertTransaction(supabase, userId, id, entry))) return { formError: SAVE_FAILED };
  if (match?.kind !== "pays" || answer !== "yes") return "added";

  if (await markBillPaid(supabase, userId, match.bill.id, match.dueOn, entry.happenedOn)) {
    return "added-bill-paid";
  }
  // Take the entry back out, so trying again doesn't add it twice.
  const undone = await deleteTransaction(supabase, userId, id);
  return { formError: undone ? SAVE_FAILED : BILL_NOT_MARKED };
}

async function saveChanges(
  { supabase, userId }: Person,
  saved: SavedTransaction,
  entry: CheckedTransaction,
  bills: MatchableBill[],
  formData: FormData,
): Promise<TransactionNote | TransactionFormState> {
  const paidBill = await findBillPaidBy(supabase, userId, saved, bills);
  if (paidBill === "error") return { formError: SAVE_FAILED };

  const isSameKind =
    saved.direction === entry.direction && isSameName(saved.description, entry.description);

  // Still the same bill's payment: keep it paid, and move the day if it changed.
  if (paidBill && isSameKind) {
    const moved =
      saved.happenedOn === entry.happenedOn ||
      (await markBillPaid(supabase, userId, paidBill.id, paidBill.dueOn, entry.happenedOn));
    if (!moved) return { formError: SAVE_FAILED };
    if (await updateTransaction(supabase, userId, saved.id, entry)) return "saved";
    await putBillBack(supabase, userId, paidBill);
    return { formError: SAVE_FAILED };
  }

  // Ask about a bill only when what makes it match has changed.
  const mayMatch = !isSameKind || saved.happenedOn !== entry.happenedOn;
  const found = mayMatch ? matchBill(entry, bills) : null;
  const match = found?.kind === "pays" ? found : null;
  const answer = match && readAnswer(formData, match);
  if (match && !answer) return { question: toQuestion(match) };

  // Before the entry changes: if a later step fails, the number is too low for
  // a moment, never too high.
  if (paidBill && !(await markBillUnpaid(supabase, userId, paidBill.id))) {
    return { formError: SAVE_FAILED };
  }
  if (!(await updateTransaction(supabase, userId, saved.id, entry))) {
    if (paidBill) await putBillBack(supabase, userId, paidBill);
    return { formError: SAVE_FAILED };
  }
  if (match && answer === "yes") {
    if (await markBillPaid(supabase, userId, match.bill.id, match.dueOn, entry.happenedOn)) {
      return "saved-bill-paid";
    }
    // Put the entry back as it was, so trying again asks the same question.
    const undone = await updateTransaction(supabase, userId, saved.id, saved);
    if (undone && paidBill) await putBillBack(supabase, userId, paidBill);
    return { formError: undone ? SAVE_FAILED : BILL_NOT_MARKED };
  }
  return paidBill ? "saved-bill-unpaid" : "saved";
}

/** Deletes an entry. If it paid a bill, the bill goes back to not paid. */
export async function deleteTransactionAction(
  _previous: { formError?: string },
  formData: FormData,
): Promise<{ formError?: string }> {
  const { supabase, user } = await requireSignedIn();
  const id = formData.get("id");
  const saved = await getTransaction(supabase, user.id, typeof id === "string" ? id : "");
  if (!saved) return { formError: DELETE_FAILED };
  if (saved === "missing") return { formError: GONE };

  const bills = await loadBills(supabase, user.id);
  const paidBill = bills && (await findBillPaidBy(supabase, user.id, saved, bills));
  if (!bills || paidBill === "error") return { formError: DELETE_FAILED };

  // The bill first, for the same reason as in saveChanges.
  if (paidBill && !(await markBillUnpaid(supabase, user.id, paidBill.id))) {
    return { formError: DELETE_FAILED };
  }
  if (!(await deleteTransaction(supabase, user.id, saved.id))) {
    if (paidBill) await putBillBack(supabase, user.id, paidBill);
    return { formError: DELETE_FAILED };
  }
  finish(paidBill ? "deleted-bill-unpaid" : "deleted");
}

export type CategoryResult = "saved" | "saved-not-remembered" | "failed";

/** Fixes a category from the list, and remembers it for next time. */
export async function changeCategory(id: string, category: string): Promise<CategoryResult> {
  const { supabase, user } = await requireSignedIn();
  if (typeof id !== "string" || !isCategory(category)) return "failed";

  const saved = await getTransaction(supabase, user.id, id);
  if (!saved || saved === "missing") return "failed";
  if (!(await updateTransaction(supabase, user.id, id, { category }))) return "failed";

  const remembered = await rememberCategory(supabase, user.id, saved.description, category);
  revalidatePath(HOME_PATH, "layout");
  return remembered ? "saved" : "saved-not-remembered";
}

/**
 * Remembers the category when the person picked a different one than the app
 * would suggest. Returns false only if it tried and couldn't save it.
 */
async function rememberFix(
  { supabase, userId }: Person,
  entry: CheckedTransaction,
  saved: SavedTransaction | null,
  memory: CategoryMemory,
): Promise<boolean> {
  if (saved?.category === entry.category) return true;
  if (suggestCategory(entry.description, entry.direction, memory) === entry.category) return true;
  return rememberCategory(supabase, userId, entry.description, entry.category);
}

/** After a failed step, makes the bill paid again, as it was. */
async function putBillBack(supabase: SupabaseClient, userId: string, bill: MatchableBill) {
  if (bill.lastPaidOn) await markBillPaid(supabase, userId, bill.id, bill.dueOn, bill.lastPaidOn);
}

function questionKey(match: BillMatch): string {
  return `${match.kind}:${match.bill.id}`;
}

function toQuestion(match: BillMatch): BillQuestion {
  return {
    key: questionKey(match),
    kind: match.kind,
    billName: match.bill.name,
    billAmountCents: match.bill.amountCents,
    dueOn: match.kind === "pays" ? match.dueOn : null,
  };
}

/** The person's answer, but only if it was for this same question. */
function readAnswer(formData: FormData, match: BillMatch): "yes" | "no" | null {
  if (formData.get("answerFor") !== questionKey(match)) return null;
  const answer = formData.get("answer");
  return answer === "yes" || answer === "no" ? answer : null;
}

/** Shows the list, with every page's numbers worked out again. */
function finish(note: TransactionNote): never {
  revalidatePath(HOME_PATH, "layout");
  redirect(listPathWithNote(note));
}
