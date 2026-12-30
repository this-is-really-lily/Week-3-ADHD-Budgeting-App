import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import ButtonLink from "@/components/auth/ButtonLink";
import BillNoteAlert from "@/components/bills/BillNoteAlert";
import BillsSection from "@/components/bills/BillsSection";
import { ADD_BILL_PATH } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Bills · Safe to Spend" };

export default function BillsPage({ searchParams }: PageProps<"/bills">) {
  return (
    <Container component="main" maxWidth="sm" sx={{ py: { xs: 5, sm: 8 } }}>
      <Stack spacing={3}>
        <Typography variant="h1" component="h1">
          Bills
        </Typography>
        <Suspense>
          <BillNoteAlert searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
          <BillsSection />
        </Suspense>
        <ButtonLink href={ADD_BILL_PATH} variant="outlined">
          Add a bill
        </ButtonLink>
      </Stack>
    </Container>
  );
}
