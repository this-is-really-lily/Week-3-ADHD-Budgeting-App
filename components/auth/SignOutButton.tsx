"use client";

import SubmitButton from "./SubmitButton";

/** The button inside the Sign out form. Shows "Signing you out…" while it works. */
export default function SignOutButton() {
  return <SubmitButton label="Sign out" pendingLabel="Signing you out…" variant="outlined" />;
}
