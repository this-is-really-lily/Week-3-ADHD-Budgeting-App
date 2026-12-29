"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import InputAdornment from "@mui/material/InputAdornment";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useEffect, useRef } from "react";
import { saveBalance } from "@/app/actions/money-setup";
import { SET_UP_PAYDAY_PATH } from "@/lib/auth/routes";
import SetUpButtons from "./SetUpButtons";
import { useSetUpForm } from "./useSetUpForm";

/**
 * "How much is in your account today?" Used by Set up your money (screen 1)
 * and by "Update your balance". skipHref is where "Skip for now" goes.
 */
export default function BalanceForm({ skipHref = SET_UP_PAYDAY_PATH }: { skipHref?: string }) {
  const { state, isPending, handleSubmit } = useSetUpForm(saveBalance);
  const inputRef = useRef<HTMLInputElement>(null);
  const error = state.fieldErrors?.balance;

  // After a failed try, put the cursor back in the box.
  useEffect(() => {
    if (state.fieldErrors?.balance) inputRef.current?.focus();
  }, [state]);

  return (
    <Box component="form" noValidate onSubmit={handleSubmit}>
      <Stack spacing={2.5}>
        {state.formError ? <Alert severity="error">{state.formError}</Alert> : null}
        <TextField
          name="balance"
          label="Amount in your account today"
          inputMode="decimal"
          autoComplete="off"
          required
          fullWidth
          inputRef={inputRef}
          defaultValue={state.values?.balance}
          error={Boolean(error)}
          helperText={error ?? "A rough number is fine. Use a minus sign if it's below zero."}
          slotProps={{
            input: { startAdornment: <InputAdornment position="start">$</InputAdornment> },
          }}
        />
        <SetUpButtons isPending={isPending} skipHref={skipHref} />
      </Stack>
    </Box>
  );
}
