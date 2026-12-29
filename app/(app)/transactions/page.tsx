import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import ButtonLink from "@/components/auth/ButtonLink";
import TransactionNoteAlert from "@/components/transactions/TransactionNoteAlert";
import TransactionsSection from "@/components/transactions/TransactionsSection";
import { ADD_TRANSACTION_PATH } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Transactions · Safe to Spend" };

export default function TransactionsPage({ searchParams }: PageProps<"/transactions">) {
  return (
    <Container component="main" maxWidth="sm" sx={{ py: { xs: 5, sm: 8 } }}>
      <Stack spacing={3}>
        <Typography variant="h1" component="h1">
          Transactions
        </Typography>
        <Suspense>
          <TransactionNoteAlert searchParams={searchParams} />
        </Suspense>
        <ButtonLink href={ADD_TRANSACTION_PATH}>Add a transaction</ButtonLink>
        <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
          <TransactionsSection />
        </Suspense>
      </Stack>
    </Container>
  );
}
