"use server";

// Saves the two things people can change about their number: which view they
// see, and how much they set aside for savings.

import { revalidatePath } from "next/cache";
import { HOME_PATH } from "@/lib/auth/routes";
import { requireSignedIn } from "@/lib/auth/session";
import { MONEY_MESSAGES, parseDollarsToCents } from "@/lib/money/parse";
import { isSafeToSpendView } from "@/lib/safe-to-spend/display";
import type { SetUpFormState } from "./money-setup";

export type SavingsFormState = SetUpFormState & { savedMessage?: string };

/** Remembers "Per day" or "Until payday". Returns false if it couldn't save. */
export async function saveSafeToSpendView(view: string): Promise<boolean> {
  const { supabase, user } = await requireSignedIn();
  if (!isSafeToSpendView(view)) return false;

  const { error } = await supabase
    .from("settings")
    .update({ safe_to_spend_view: view })
    .eq("user_id", user.id);
  if (error) {
    console.error("Could not save the safe-to-spend view.", { code: error.code });
    return false;
  }
  return true;
}

/** Saves "savings set aside" for each pay period. */
export async function saveSavings(
  _previous: SavingsFormState,
  formData: FormData,
): Promise<SavingsFormState> {
  const { supabase, user } = await requireSignedIn();

  const raw = formData.get("savings");
  const values = { savings: typeof raw === "string" ? raw : "" };
  const parsed = parseDollarsToCents(raw);
  if (!parsed.ok) {
    const message =
      parsed.error === MONEY_MESSAGES.empty
        ? "Type an amount. Use 0 if you're not saving right now."
        : parsed.error;
    return { values, fieldErrors: { savings: message } };
  }
  if (parsed.cents < 0) return { values, fieldErrors: { savings: "Type 0 or more." } };

  // Leaves is_sample out on purpose: a sample row stays marked as sample, so
  // "Clear sample data" still removes all of it.
  const { error } = await supabase
    .from("money_setup")
    .upsert({ user_id: user.id, savings_per_period_cents: parsed.cents }, { onConflict: "user_id" });
  if (error) {
    console.error("Could not save the savings amount.", { code: error.code });
    return { values, formError: "We couldn't save that just now. Please try again." };
  }

  // Works out the number again on this page and on Home.
  revalidatePath(HOME_PATH, "layout");
  return { values, savedMessage: "Saved. Your number is up to date." };
}
