"use client";

import Button from "@mui/material/Button";
import { useFormStatus } from "react-dom";

/** The button inside the Sign out form. Shows "Signing you out…" while it works. */
export default function SignOutButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="outlined" size="large" fullWidth disabled={pending}>
      {pending ? "Signing you out…" : "Sign out"}
    </Button>
  );
}
