import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ButtonLink from "@/components/auth/ButtonLink";
import TryAgainButton from "@/components/safe-to-spend/TryAgainButton";
import { BILLS_PATH } from "@/lib/auth/routes";

export function BillNotFound() {
  return (
    <Stack spacing={2}>
      <Typography>We couldn&apos;t find that bill. It may be sorted already.</Typography>
      <ButtonLink href={BILLS_PATH}>Back to Bills</ButtonLink>
    </Stack>
  );
}

export function BillsNotLoaded() {
  return (
    <Stack spacing={2}>
      <Typography>We couldn&apos;t load your bills just now. They&apos;re safe.</Typography>
      <TryAgainButton />
    </Stack>
  );
}
