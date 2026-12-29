"use client";

import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import { useActionState } from "react";
import { deleteTransactionAction } from "@/app/actions/transactions";
import SubmitButton from "@/components/auth/SubmitButton";

/** The "Delete entry" button, with a kind message if it doesn't work. */
export default function DeleteForm({ id }: { id: string }) {
  const [state, dispatch] = useActionState(deleteTransactionAction, {});
  return (
    <form action={dispatch}>
      <input type="hidden" name="id" value={id} />
      <Stack spacing={2}>
        {state.formError ? <Alert severity="error">{state.formError}</Alert> : null}
        <SubmitButton label="Delete entry" pendingLabel="Deleting…" />
      </Stack>
    </form>
  );
}
