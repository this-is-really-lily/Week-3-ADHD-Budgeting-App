import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import DeleteTransaction from "@/components/transactions/DeleteTransaction";

export const metadata: Metadata = { title: "Delete this entry? · Safe to Spend" };

export default function DeleteTransactionPage({ params }: PageProps<"/transactions/[id]/delete">) {
  return (
    <AuthPage title="Delete this entry?">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        {params.then(({ id }) => (
          <DeleteTransaction id={id} />
        ))}
      </Suspense>
    </AuthPage>
  );
}
