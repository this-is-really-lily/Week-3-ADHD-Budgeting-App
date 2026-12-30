import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { requireSignedIn } from "@/lib/auth/session";
import { getTimeZone } from "@/lib/auth/settings";
import type { FoundBill } from "@/lib/bills/find";
import { nextUnpaidDate } from "@/lib/bills/match";
import { loadBillsAndFound, type SavedBill } from "@/lib/bills/store";
import { MAX_BILL_NAME } from "@/lib/bills/validation";
import { todayIn } from "@/lib/dates";
import BillForm from "./BillForm";
import { BillNotFound, BillsNotLoaded } from "./BillProblems";

/**
 * Loads what the form needs: nothing for a new bill, a saved one (id), or a
 * found one (from). Reads the sign-in cookie, so pages wrap it in <Suspense>.
 */
export default async function BillEditor({ id, from }: { id?: string; from?: string }) {
  const { supabase, user } = await requireSignedIn();
  const today = todayIn(await getTimeZone(supabase, user.id));
  if (id === undefined && from === undefined) return <BillForm today={today} />;

  const loaded = await loadBillsAndFound(supabase, user.id, today);
  if (!loaded) return <BillsNotLoaded />;

  const found = loaded.found.find((bill) => bill.from === from);
  if (found) return <BillForm today={today} from={found.from} values={toValues(found, found.dueOn)} />;

  const saved = loaded.bills.find((bill) => bill.id === id);
  if (!saved) return <BillNotFound />;
  return (
    <Stack spacing={3}>
      {saved.isSample ? (
        <Alert severity="info">
          This is a sample bill. You can change it, and it stays a sample, so &quot;Clear sample
          data&quot; still removes it.
        </Alert>
      ) : null}
      {saved.isPaid ? (
        <Typography>The latest one is paid. The date below is the next time it&apos;s due.</Typography>
      ) : null}
      <BillForm
        today={today}
        saved={{ id: saved.id, isAddedByHand: saved.isAddedByHand }}
        values={toValues(saved, nextUnpaidDate(saved))}
      />
    </Stack>
  );
}

function toValues(bill: SavedBill | FoundBill, dueOn: string) {
  return {
    name: bill.name.slice(0, MAX_BILL_NAME),
    amount: (bill.amountCents / 100).toFixed(2),
    repeats: bill.repeats,
    dueOn,
  };
}
