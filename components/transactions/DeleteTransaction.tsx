import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ButtonLink from "@/components/auth/ButtonLink";
import TryAgainButton from "@/components/safe-to-spend/TryAgainButton";
import { editTransactionPath } from "@/lib/auth/routes";
import { requireSignedIn } from "@/lib/auth/session";
import { getTimeZone } from "@/lib/auth/settings";
import { todayIn } from "@/lib/dates";
import { formatCents } from "@/lib/money/format";
import { describeDay } from "@/lib/transactions/group";
import { findBillPaidBy, getTransaction, loadBills } from "@/lib/transactions/store";
import DeleteForm from "./DeleteForm";
import EntryNotFound from "./EntryNotFound";

/** What will be deleted, and what else that changes. Pages wrap it in <Suspense>. */
export default async function DeleteTransaction({ id }: { id: string }) {
  const { supabase, user } = await requireSignedIn();
  const [saved, bills, timeZone] = await Promise.all([
    getTransaction(supabase, user.id, id),
    loadBills(supabase, user.id),
    getTimeZone(supabase, user.id),
  ]);
  if (saved === "missing") return <EntryNotFound />;

  const paidBill = saved && bills ? await findBillPaidBy(supabase, user.id, saved, bills) : "error";
  if (!saved || paidBill === "error") {
    return (
      <Stack spacing={2}>
        <Typography>We couldn&apos;t open this just now. Your entries are safe.</Typography>
        <TryAgainButton />
      </Stack>
    );
  }

  return (
    <Stack spacing={2}>
      <Typography sx={{ overflowWrap: "anywhere" }}>
        <strong>{saved.description}</strong>, {formatCents(saved.amountCents)},{" "}
        {describeDay(saved.happenedOn, todayIn(timeZone))}
      </Typography>
      {paidBill ? (
        <Typography>
          This also marks {paidBill.name} as not paid, so we&apos;ll set money aside for it again.
        </Typography>
      ) : null}
      <Typography color="text.secondary">You can&apos;t undo this.</Typography>
      <DeleteForm id={saved.id} />
      <ButtonLink href={editTransactionPath(saved.id)} variant="text">
        Keep it
      </ButtonLink>
    </Stack>
  );
}
