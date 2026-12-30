"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { saveBill, type BillFormState } from "@/app/actions/bills";
import ChoiceChips from "@/components/app/ChoiceChips";
import ButtonLink from "@/components/auth/ButtonLink";
import PendingAnnouncer from "@/components/auth/PendingAnnouncer";
import { BILLS_PATH, removeBillPath } from "@/lib/auth/routes";
import {
  isRepeats,
  latestDueDate,
  MAX_BILL_NAME,
  REPEATS_LABELS,
  type BillValues,
} from "@/lib/bills/validation";
import type { Repeats } from "@/lib/dates";

type BillFormProps = {
  today: string;
  /** What to start with. Leave out to add a new bill. */
  values?: BillValues;
  /** The bill being edited. */
  saved?: { id: string; isAddedByHand: boolean };
  /** The entry a found bill came from, when confirming it with changes. */
  from?: string;
};

const EMPTY: BillValues = { name: "", amount: "", repeats: "monthly", dueOn: "" };
const REPEATS_OPTIONS = (Object.keys(REPEATS_LABELS) as Repeats[]).map((value) => ({
  value,
  label: REPEATS_LABELS[value],
}));

/** Add or edit a bill. Starts over when the page is left, like TransactionForm. */
export default function BillForm(props: BillFormProps) {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((count) => count + 1), []);
  return <FormFields key={visit} {...props} />;
}

function FormFields({ today, values: startValues = EMPTY, saved, from }: BillFormProps) {
  const [state, dispatch, isPending] = useActionState<BillFormState, FormData>(saveBill, {});
  const [values, setValues] = useState(startValues);
  const nameRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const errors = state.fieldErrors ?? {};

  const set = (changes: Partial<BillValues>) => setValues((now) => ({ ...now, ...changes }));

  // After a failed try, put the cursor on the first thing to fix.
  useEffect(() => {
    if (state.fieldErrors?.name) nameRef.current?.focus();
    else if (state.fieldErrors?.amount) amountRef.current?.focus();
    else if (state.fieldErrors?.dueOn) dateRef.current?.focus();
  }, [state]);

  function send(event: FormEvent) {
    event.preventDefault();
    const formData = new FormData();
    if (saved) formData.set("id", saved.id);
    if (from) formData.set("from", from);
    for (const [name, value] of Object.entries(values)) formData.set(name, value);
    startTransition(() => dispatch(formData));
  }

  const isPast = values.dueOn !== "" && values.dueOn < today;
  return (
    <Box component="form" noValidate onSubmit={send}>
      <Stack spacing={3}>
        {state.formError ? <Alert severity="error">{state.formError}</Alert> : null}
        <TextField
          label="Bill name"
          autoComplete="off"
          required
          fullWidth
          inputRef={nameRef}
          value={values.name}
          onChange={(event) => set({ name: event.target.value })}
          error={Boolean(errors.name)}
          helperText={errors.name ?? "Use the name you'll type when you pay it, like Rent."}
          slotProps={{ htmlInput: { maxLength: MAX_BILL_NAME } }}
        />
        <TextField
          label="Amount"
          inputMode="decimal"
          autoComplete="off"
          required
          fullWidth
          inputRef={amountRef}
          value={values.amount}
          onChange={(event) => set({ amount: event.target.value })}
          error={Boolean(errors.amount)}
          helperText={errors.amount ?? "If it changes, your best guess is fine."}
          slotProps={{ input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }}
        />
        <ChoiceChips
          label="How often does it repeat?"
          options={REPEATS_OPTIONS}
          value={isRepeats(values.repeats) ? values.repeats : "monthly"}
          onChange={(repeats) => set({ repeats })}
          error={errors.repeats}
        />
        <TextField
          label="Next due date"
          type="date"
          required
          fullWidth
          inputRef={dateRef}
          value={values.dueOn}
          onChange={(event) => set({ dueOn: event.target.value })}
          error={Boolean(errors.dueOn)}
          helperText={
            errors.dueOn ??
            (isPast ? "This day has passed, so we'll count the bill as not paid yet." : undefined)
          }
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: latestDueDate(today) } }}
        />
        <Stack spacing={1.5}>
          <Button type="submit" variant="contained" size="large" fullWidth disabled={isPending}>
            {isPending ? "Saving…" : saved ? "Save changes" : from ? "Save this bill" : "Add bill"}
          </Button>
          <ButtonLink href={BILLS_PATH} variant="text">
            Cancel
          </ButtonLink>
          {saved ? (
            <ButtonLink href={removeBillPath(saved.id)} variant="outlined">
              {saved.isAddedByHand ? "Delete this bill" : "This isn't a bill"}
            </ButtonLink>
          ) : null}
          <PendingAnnouncer pending={isPending} message="Saving…" />
        </Stack>
      </Stack>
    </Box>
  );
}
