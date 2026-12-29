import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import TryAgainButton from "@/components/safe-to-spend/TryAgainButton";
import { requireSignedIn } from "@/lib/auth/session";
import { getTimeZone } from "@/lib/auth/settings";
import { todayIn } from "@/lib/dates";
import { listTransactions, MAX_LISTED } from "@/lib/transactions/store";
import TransactionList from "./TransactionList";

/** Loads the list. Reads the sign-in cookie, so the page wraps it in <Suspense>. */
export default async function TransactionsSection() {
  const { supabase, user } = await requireSignedIn();
  const [entries, timeZone] = await Promise.all([
    listTransactions(supabase, user.id),
    getTimeZone(supabase, user.id),
  ]);

  if (!entries) {
    return (
      <Stack spacing={2}>
        <Typography>We couldn&apos;t load your transactions just now. They&apos;re safe.</Typography>
        <TryAgainButton />
      </Stack>
    );
  }
  if (entries.length === 0) {
    return (
      <Typography>
        Nothing here yet. Add something you spent today, and it shows up here with a category.
      </Typography>
    );
  }
  return (
    <>
      <TransactionList entries={entries} today={todayIn(timeZone)} />
      {entries.length === MAX_LISTED ? (
        <Typography color="text.secondary">These are your newest 1,000 entries.</Typography>
      ) : null}
    </>
  );
}
