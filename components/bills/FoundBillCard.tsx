"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import NextLink from "next/link";
import { useActionState } from "react";
import { confirmFoundBill, dismissFoundBill } from "@/app/actions/bills";
import PendingAnnouncer, { visuallyHidden } from "@/components/auth/PendingAnnouncer";
import { editFoundBillPath } from "@/lib/auth/routes";
import { describeDue } from "@/lib/bills/describe";
import type { FoundBill } from "@/lib/bills/find";
import { REPEATS_LABELS } from "@/lib/bills/validation";
import { formatCents } from "@/lib/money/format";

/** One found bill, with "Yes, it's a bill," "Edit," and "Not a bill." */
export default function FoundBillCard({ bill, today }: { bill: FoundBill; today: string }) {
  const [confirmState, confirm, isConfirming] = useActionState(confirmFoundBill, {});
  const [dismissState, dismiss, isDismissing] = useActionState(dismissFoundBill, {});
  const isPending = isConfirming || isDismissing;
  const problem = confirmState.formError ?? dismissState.formError;
  // Several cards have the same buttons, so screen readers also hear which bill.
  const which = (
    <Box component="span" sx={visuallyHidden}>
      : {bill.name}
    </Box>
  );

  return (
    <Paper component="li" variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1.5}>
        {problem ? <Alert severity="error">{problem}</Alert> : null}
        <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
          <Typography component="h3" sx={{ fontWeight: 600, minWidth: 0, overflowWrap: "anywhere" }}>
            {bill.name}
          </Typography>
          <Typography sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>{formatCents(bill.amountCents)}</Typography>
        </Box>
        <Typography color="text.secondary">
          {describeDue({ ...bill, isPaid: false }, today)} · {REPEATS_LABELS[bill.repeats]} · In your
          entries {bill.timesSeen} times
        </Typography>
        <form action={confirm}>
          <input type="hidden" name="from" value={bill.from} />
          <Button type="submit" variant="contained" size="large" fullWidth disabled={isPending}>
            {isConfirming ? "Saving…" : "Yes, it's a bill"}
            {which}
          </Button>
        </form>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 1,
            "& .MuiButton-root": { px: 1, whiteSpace: "nowrap" },
          }}
        >
          <Button component={NextLink} href={editFoundBillPath(bill.from)} variant="outlined" size="large">
            Edit
            {which}
          </Button>
          <form action={dismiss}>
            <input type="hidden" name="from" value={bill.from} />
            <Button type="submit" variant="outlined" size="large" fullWidth disabled={isPending}>
              {isDismissing ? "Saving…" : "Not a bill"}
              {which}
            </Button>
          </form>
        </Box>
        <PendingAnnouncer pending={isPending} message="Saving…" />
      </Stack>
    </Paper>
  );
}
