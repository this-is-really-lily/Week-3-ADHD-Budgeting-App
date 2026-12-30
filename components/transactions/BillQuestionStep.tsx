"use client";

import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useEffect, useRef } from "react";
import type { BillQuestion } from "@/app/actions/transactions";
import PendingAnnouncer from "@/components/auth/PendingAnnouncer";
import { formatDate } from "@/lib/dates";
import { formatCents } from "@/lib/money/format";

type BillQuestionStepProps = {
  question: BillQuestion;
  isPending: boolean;
  onAnswer: (answer: "yes" | "no") => void;
  onBack: () => void;
};

/** One question before saving, so a bill is never taken out twice. */
export default function BillQuestionStep({ question, isPending, onAnswer, onBack }: BillQuestionStepProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);

  const text = wording(question);
  return (
    <Stack spacing={2}>
      <Typography ref={headingRef} tabIndex={-1} variant="h5" component="h2" sx={{ outline: "none" }}>
        {text.title}
      </Typography>
      <Typography>{text.details}</Typography>
      <Button variant="contained" size="large" fullWidth disabled={isPending} onClick={() => onAnswer("yes")}>
        {text.yes}
      </Button>
      <Button variant="outlined" size="large" fullWidth disabled={isPending} onClick={() => onAnswer("no")}>
        {text.no}
      </Button>
      <Button size="large" fullWidth disabled={isPending} onClick={onBack}>
        Go back and edit
      </Button>
      <PendingAnnouncer pending={isPending} message="Saving…" />
    </Stack>
  );
}

function wording({ kind, billName, billAmountCents, dueOn }: BillQuestion) {
  if (kind === "already_paid") {
    return {
      title: `Looks like your ${billName} is already marked paid. Is this the same payment?`,
      details: "If it is, we won't add it twice.",
      yes: "Yes, same payment",
      no: "No, add it",
    };
  }
  const due = dueOn ? `, due ${formatDate(dueOn)}` : "";
  // "Water bill" shouldn't become "Water bill bill."
  const bill = /\bbills?$/i.test(billName) ? billName : `${billName} bill`;
  return {
    title: `Is this your ${bill}?`,
    details: `That bill is ${formatCents(billAmountCents)}${due}. If this is the payment, we'll mark it as paid, so it isn't taken out of your number twice.`,
    yes: "Yes, mark it paid",
    no: "No, it's something else",
  };
}
