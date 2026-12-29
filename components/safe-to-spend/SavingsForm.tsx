"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import { saveSavings, type SavingsFormState } from "@/app/actions/safe-to-spend";
import PendingAnnouncer from "@/components/auth/PendingAnnouncer";

/** Change how much is set aside for savings each pay period. */
export default function SavingsForm({ savings }: { savings: string }) {
  const [state, dispatch, isPending] = useActionState<SavingsFormState, FormData>(saveSavings, {});
  const inputRef = useRef<HTMLInputElement>(null);
  const error = state.fieldErrors?.savings;

  // After a failed try, put the cursor back in the box.
  useEffect(() => {
    if (state.fieldErrors?.savings) inputRef.current?.focus();
  }, [state]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return (
    <Box component="form" noValidate onSubmit={handleSubmit}>
      <Stack spacing={2}>
        {state.formError ? <Alert severity="error">{state.formError}</Alert> : null}
        <TextField
          name="savings"
          label="Set aside each payday"
          inputMode="decimal"
          autoComplete="off"
          required
          fullWidth
          inputRef={inputRef}
          defaultValue={state.values?.savings ?? savings}
          error={Boolean(error)}
          helperText={error ?? "We take this out of your number, so you don't spend it by accident."}
          slotProps={{
            input: { startAdornment: <InputAdornment position="start">$</InputAdornment> },
          }}
        />
        <Button type="submit" variant="contained" size="large" fullWidth disabled={isPending}>
          {isPending ? "Saving…" : "Save savings amount"}
        </Button>
        {state.savedMessage && !isPending ? (
          <Alert severity="success" role="status">
            {state.savedMessage}
          </Alert>
        ) : null}
        <PendingAnnouncer pending={isPending} message="Saving…" />
      </Stack>
    </Box>
  );
}
