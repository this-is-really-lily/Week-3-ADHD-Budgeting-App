import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ButtonLink from "@/components/auth/ButtonLink";
import { editBillPath } from "@/lib/auth/routes";
import { requireSignedIn } from "@/lib/auth/session";
import { getBill } from "@/lib/bills/store";
import { formatCents } from "@/lib/money/format";
import { BillNotFound, BillsNotLoaded } from "./BillProblems";
import RemoveBillForm from "./RemoveBillForm";

/** What removing this bill does. Pages wrap it in <Suspense>. */
export default async function RemoveBill({ id }: { id: string }) {
  const { supabase, user } = await requireSignedIn();
  const bill = await getBill(supabase, user.id, id);
  if (!bill) return <BillsNotLoaded />;
  if (bill === "missing" || bill.isDismissed) return <BillNotFound />;

  return (
    <Stack spacing={2}>
      <Typography sx={{ overflowWrap: "anywhere" }}>
        <strong>{bill.name}</strong>, {formatCents(bill.amountCents)}
      </Typography>
      <Typography>
        We&apos;ll stop setting money aside for it. The payments in your transactions stay.
      </Typography>
      <Typography color="text.secondary">
        {bill.isAddedByHand
          ? "You can't undo this."
          : "We'll remember, so we won't find it again. You can undo this on the next screen."}
      </Typography>
      <RemoveBillForm id={bill.id} label={bill.isAddedByHand ? "Delete bill" : "It's not a bill"} />
      <ButtonLink href={editBillPath(bill.id)} variant="text">
        Keep it
      </ButtonLink>
    </Stack>
  );
}
