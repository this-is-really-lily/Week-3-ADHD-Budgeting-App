"use server";

// The two "Set up your money" screens (docs/architecture.md, decided Nov 22, 2026).

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { HOME_PATH, SET_UP_PAYDAY_PATH } from "@/lib/auth/routes";
import { requireSignedIn } from "@/lib/auth/session";
import { getTimeZone } from "@/lib/auth/settings";
import { todayIn } from "@/lib/dates";
import { parseDollarsToCents } from "@/lib/money/parse";
import { checkNextPayday, isPayFrequency } from "@/lib/money/setup-validation";

/** What a set-up form gets back when something needs fixing. */
export type SetUpFormState = {
  values?: Record<string, string>;
  fieldErrors?: Record<string, string>;
  formError?: string;
};

const SAVE_FAILED_MESSAGE = "We couldn't save that just now. Please try again.";

/** Screen 1: "How much is in your account today?" */
export async function saveBalance(
  _previous: SetUpFormState,
  formData: FormData,
): Promise<SetUpFormState> {
  const raw = formData.get("balance");
  const typed = typeof raw === "string" ? raw : "";
  const parsed = parseDollarsToCents(raw);
  if (!parsed.ok) return { values: { balance: typed }, fieldErrors: { balance: parsed.error } };

  const { supabase, user } = await requireSignedIn();
  const [timeZone, paydayIsKnown] = await Promise.all([
    getTimeZone(supabase, user.id),
    hasPayday(supabase, user.id),
  ]);
  const now = new Date();

  // Creates the money setup row, or updates it. It's the person's own data now.
  const { error } = await supabase.from("money_setup").upsert(
    {
      user_id: user.id,
      balance_today_cents: parsed.cents,
      balance_as_of: todayIn(timeZone, now),
      // The exact time, to tell which of today's transactions came after it.
      balance_set_at: now.toISOString(),
      is_sample: false,
    },
    { onConflict: "user_id" },
  );
  if (error) {
    console.error("Could not save the balance.", { code: error.code });
    return { values: { balance: typed }, formError: SAVE_FAILED_MESSAGE };
  }

  revalidatePath(HOME_PATH, "layout"); // So no page shows the old number.
  // Only updating the balance? Then there's nothing more to ask.
  redirect(paydayIsKnown ? HOME_PATH : SET_UP_PAYDAY_PATH);
}

/** Has the person already said when payday is, and how often it comes? */
async function hasPayday(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await supabase
    .from("money_setup")
    .select("next_payday, pay_frequency")
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(data?.next_payday && data.pay_frequency);
}

/** Screen 2: "When is your next payday, and how often does it come?" */
export async function savePayday(
  _previous: SetUpFormState,
  formData: FormData,
): Promise<SetUpFormState> {
  const nextPayday = formData.get("nextPayday");
  const frequency = formData.get("payFrequency");
  const values = {
    nextPayday: typeof nextPayday === "string" ? nextPayday : "",
    payFrequency: typeof frequency === "string" ? frequency : "",
  };

  const { supabase, user } = await requireSignedIn();
  const today = todayIn(await getTimeZone(supabase, user.id));

  const fieldErrors: Record<string, string> = {};
  const dateError = checkNextPayday(nextPayday, today);
  if (dateError) fieldErrors.nextPayday = dateError;
  if (!isPayFrequency(frequency)) fieldErrors.payFrequency = "Pick how often payday comes.";
  if (Object.keys(fieldErrors).length > 0) return { values, fieldErrors };

  const { error } = await supabase.from("money_setup").upsert(
    {
      user_id: user.id,
      next_payday: values.nextPayday,
      pay_frequency: values.payFrequency,
      is_sample: false,
    },
    { onConflict: "user_id" },
  );
  if (error) {
    console.error("Could not save the payday.", { code: error.code });
    return { values, formError: SAVE_FAILED_MESSAGE };
  }

  revalidatePath(HOME_PATH, "layout");
  redirect(HOME_PATH);
}
