"use client";

import Button from "@mui/material/Button";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import PendingAnnouncer from "@/components/auth/PendingAnnouncer";

/** Asks the server for the page again. */
export default function TryAgainButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <>
      <Button
        variant="contained"
        size="large"
        fullWidth
        disabled={isPending}
        onClick={() => startTransition(() => router.refresh())}
      >
        {isPending ? "Trying again…" : "Try again"}
      </Button>
      <PendingAnnouncer pending={isPending} message="Trying again…" />
    </>
  );
}
