import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ButtonLink from "@/components/auth/ButtonLink";
import { TRANSACTIONS_PATH } from "@/lib/auth/routes";

export default function EntryNotFound() {
  return (
    <Stack spacing={2}>
      <Typography>We couldn&apos;t find that entry. It may have been deleted already.</Typography>
      <ButtonLink href={TRANSACTIONS_PATH}>Back to Transactions</ButtonLink>
    </Stack>
  );
}
