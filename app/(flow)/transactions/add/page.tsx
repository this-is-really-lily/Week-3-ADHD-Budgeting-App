import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import TransactionEditor from "@/components/transactions/TransactionEditor";

export const metadata: Metadata = { title: "Add a transaction · Safe to Spend" };

export default function AddTransactionPage() {
  return (
    <AuthPage title="Add a transaction">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        <TransactionEditor />
      </Suspense>
    </AuthPage>
  );
}
