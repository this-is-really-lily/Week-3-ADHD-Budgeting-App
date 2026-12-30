"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { saveTransaction, type TransactionFormState } from "@/app/actions/transactions";
import ChoiceChips from "@/components/app/ChoiceChips";
import ButtonLink from "@/components/auth/ButtonLink";
import PendingAnnouncer from "@/components/auth/PendingAnnouncer";
import { deleteTransactionPath, TRANSACTIONS_PATH } from "@/lib/auth/routes";
import { CATEGORIES } from "@/lib/categories/rules";
import { suggestCategory, type CategoryMemory } from "@/lib/categories/suggest";
import { formatDate } from "@/lib/dates";
import { earliestDate, MAX_DESCRIPTION, type TransactionValues } from "@/lib/transactions/validation";
import BillQuestionStep from "./BillQuestionStep";

type TransactionFormProps = {
  today: string;
  /** The day the balance was typed, or null if it hasn't been. */
  balanceAsOf: string | null;
  memory: CategoryMemory;
  /** The entry being edited. Leave out to add a new one. */
  saved?: { id: string; values: TransactionValues };
};

const DIRECTIONS = [
  { value: "out", label: "Money out" },
  { value: "in", label: "Money in" },
] as const;
const CATEGORY_OPTIONS = CATEGORIES.map((category) => ({ value: category as string, label: category }));

/**
 * Add or edit a transaction. A new one only needs an amount and a name.
 *
 * Next.js keeps a page in the background after someone leaves it, with
 * everything they typed. So leaving starts the form over; otherwise, cancelled
 * changes would come back later and look saved.
 */
export default function TransactionForm(props: TransactionFormProps) {
  const [visit, setVisit] = useState(0);
  // The clean-up part of an effect runs when the page is left.
  useEffect(() => () => setVisit((count) => count + 1), []);
  return <FormFields key={visit} {...props} />;
}

function FormFields({ today, balanceAsOf, memory, saved }: TransactionFormProps) {
  const [state, dispatch, isPending] = useActionState<TransactionFormState, FormData>(saveTransaction, {});
  const [values, setValues] = useState<TransactionValues>(
    saved?.values ?? { direction: "out", amount: "", description: "", category: "", happenedOn: today },
  );
  // The question the person went back from, so the form shows again.
  const [closedQuestion, setClosedQuestion] = useState<TransactionFormState | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);

  const set = (changes: Partial<TransactionValues>) => setValues((now) => ({ ...now, ...changes }));

  // Until the person picks a category, it follows what they type.
  const direction = values.direction === "in" ? "in" : "out";
  const suggested = suggestCategory(values.description, direction, memory);
  const isSuggestion = values.category === "";
  const category = isSuggestion ? suggested : values.category;

  const isNewPick = category !== suggested && category !== saved?.values.category;
  const categoryHint = isSuggestion
    ? values.description.trim() === ""
      ? "We'll pick one as you type."
      : "We picked one for you. Tap another to change it."
    : isNewPick
      ? "We'll use this for this name from now on."
      : "Tap another to change it.";

  // After a failed try, put the cursor on the first thing to fix.
  useEffect(() => {
    const errors = state.fieldErrors;
    if (errors?.amount) amountRef.current?.focus();
    else if (errors?.description) descriptionRef.current?.focus();
    else if (errors?.happenedOn) dateRef.current?.focus();
  }, [state]);

  function send(answer?: { key: string; value: "yes" | "no" }) {
    const formData = new FormData();
    if (saved) formData.set("id", saved.id);
    for (const [name, value] of Object.entries({ ...values, category })) formData.set(name, value);
    if (answer) {
      formData.set("answerFor", answer.key);
      formData.set("answer", answer.value);
    }
    startTransition(() => dispatch(formData));
  }

  const question = state.question;
  if (question && closedQuestion !== state) {
    return (
      <BillQuestionStep
        question={question}
        isPending={isPending}
        onAnswer={(value) => send({ key: question.key, value })}
        onBack={() => setClosedQuestion(state)}
      />
    );
  }

  const errors = state.fieldErrors ?? {};
  const isBeforeBalance = balanceAsOf !== null && values.happenedOn !== "" && values.happenedOn < balanceAsOf;
  return (
    <Box
      component="form"
      noValidate
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        send();
      }}
    >
      <Stack spacing={3}>
        {state.formError ? <Alert severity="error">{state.formError}</Alert> : null}
        <ChoiceChips
          label="Which way did the money go?"
          hideLabel
          options={DIRECTIONS}
          value={direction}
          onChange={(next) => set({ direction: next })}
          error={errors.direction}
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
          helperText={errors.amount}
          slotProps={{ input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }}
        />
        <TextField
          label="What was it for?"
          autoComplete="off"
          required
          fullWidth
          inputRef={descriptionRef}
          value={values.description}
          onChange={(event) => set({ description: event.target.value })}
          error={Boolean(errors.description)}
          helperText={errors.description ?? "Like Pizza Palace."}
          slotProps={{ htmlInput: { maxLength: MAX_DESCRIPTION } }}
        />
        <ChoiceChips
          label="Category"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={(next) => set({ category: next })}
          hint={categoryHint}
          error={errors.category}
        />
        <TextField
          label="Date"
          type="date"
          required
          fullWidth
          inputRef={dateRef}
          value={values.happenedOn}
          onChange={(event) => set({ happenedOn: event.target.value })}
          error={Boolean(errors.happenedOn)}
          helperText={
            errors.happenedOn ??
            (isBeforeBalance
              ? `This is from before ${formatDate(balanceAsOf)}, when you last typed your balance. Your balance already includes it, so we won't count it twice.`
              : undefined)
          }
          slotProps={{
            inputLabel: { shrink: true },
            htmlInput: { min: earliestDate(today), max: today },
          }}
        />
        <Stack spacing={1.5}>
          <Button type="submit" variant="contained" size="large" fullWidth disabled={isPending}>
            {isPending ? "Saving…" : saved ? "Save changes" : "Add transaction"}
          </Button>
          <ButtonLink href={TRANSACTIONS_PATH} variant="text">
            Cancel
          </ButtonLink>
          {saved ? (
            <ButtonLink href={deleteTransactionPath(saved.id)} variant="outlined">
              Delete this entry
            </ButtonLink>
          ) : null}
          <PendingAnnouncer pending={isPending} message="Saving…" />
        </Stack>
      </Stack>
    </Box>
  );
}
