"use client";

import Button from "@mui/material/Button";
import { useFormStatus } from "react-dom";
import PendingAnnouncer from "./PendingAnnouncer";

type SubmitButtonProps = {
  label: string;
  pendingLabel: string;
  variant?: "contained" | "outlined";
};

/** A form's send button. Shows what's happening while it works. */
export default function SubmitButton({ label, pendingLabel, variant = "contained" }: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <>
      <Button type="submit" variant={variant} size="large" fullWidth disabled={pending}>
        {pending ? pendingLabel : label}
      </Button>
      <PendingAnnouncer pending={pending} message={pendingLabel} />
    </>
  );
}
