"use client";

import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import ButtonLink from "@/components/auth/ButtonLink";
import PendingAnnouncer from "@/components/auth/PendingAnnouncer";

type SetUpButtonsProps = {
  isPending: boolean;
  /** Where "Skip for now" goes. */
  skipHref: string;
};

/** "Save and continue" plus "Skip for now", the same on both set-up screens. */
export default function SetUpButtons({ isPending, skipHref }: SetUpButtonsProps) {
  return (
    <Stack spacing={1.5}>
      <Button type="submit" variant="contained" size="large" fullWidth disabled={isPending}>
        {isPending ? "Saving…" : "Save and continue"}
      </Button>
      <ButtonLink href={skipHref} variant="text">
        Skip for now
      </ButtonLink>
      <PendingAnnouncer pending={isPending} message="Saving…" />
    </Stack>
  );
}
