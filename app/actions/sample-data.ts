"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { HOME_PATH, SET_UP_BALANCE_PATH } from "@/lib/auth/routes";
import { requireSignedIn } from "@/lib/auth/session";
import { clearSampleData } from "@/lib/sample-data/store";

export type ClearSampleState = { formError?: string };

const CLEAR_FAILED_MESSAGE =
  "We couldn't clear all the sample data. Nothing you typed was touched. Please try again.";

/** "Clear sample data": deletes only sample rows, then Set up your money. */
// useActionState passes the previous state, but this action doesn't need it.
export async function clearSampleDataAction(): Promise<ClearSampleState> {
  const { supabase, user } = await requireSignedIn();

  const cleared = await clearSampleData(supabase, user.id);
  if (!cleared) return { formError: CLEAR_FAILED_MESSAGE };

  revalidatePath(HOME_PATH, "layout"); // So no page shows the old number.
  redirect(SET_UP_BALANCE_PATH);
}
