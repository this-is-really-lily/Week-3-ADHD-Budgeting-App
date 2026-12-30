"use client";

import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import { useActionState } from "react";
import { removeBill } from "@/app/actions/bills";
import SubmitButton from "@/components/auth/SubmitButton";

export default function RemoveBillForm({ id, label }: { id: string; label: string }) {
  const [state, dispatch] = useActionState(removeBill, {});
  return (
    <form action={dispatch}>
      <input type="hidden" name="id" value={id} />
      <Stack spacing={2}>
        {state.formError ? <Alert severity="error">{state.formError}</Alert> : null}
        <SubmitButton label={label} pendingLabel="Removing…" />
      </Stack>
    </form>
  );
}
