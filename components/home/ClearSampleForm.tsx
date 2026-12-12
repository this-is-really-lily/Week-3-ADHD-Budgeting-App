"use client";

import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import { useActionState } from "react";
import { clearSampleDataAction } from "@/app/actions/sample-data";
import SubmitButton from "@/components/auth/SubmitButton";

/** The "Clear sample data" button, with a kind message if it doesn't work. */
export default function ClearSampleForm() {
  const [state, dispatch] = useActionState(clearSampleDataAction, {});

  return (
    <form action={dispatch}>
      <Stack spacing={2}>
        {state.formError ? <Alert severity="error">{state.formError}</Alert> : null}
        <SubmitButton label="Clear sample data" pendingLabel="Clearing the sample data…" />
      </Stack>
    </form>
  );
}
