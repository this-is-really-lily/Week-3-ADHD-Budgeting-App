import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import TransactionEditor from "@/components/transactions/TransactionEditor";

export const metadata: Metadata = { title: "Edit transaction · Safe to Spend" };

export default function EditTransactionPage({ params }: PageProps<"/transactions/[id]">) {
  return (
    <AuthPage title="Edit transaction">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        {params.then(({ id }) => (
          <TransactionEditor id={id} />
        ))}
      </Suspense>
    </AuthPage>
  );
}
