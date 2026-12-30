import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import BillEditor from "@/components/bills/BillEditor";

export const metadata: Metadata = { title: "Add a bill · Safe to Spend" };

/** Adds a new bill, or (with "?from=") a found one with changes. */
export default function AddBillPage({ searchParams }: PageProps<"/bills/add">) {
  return (
    <AuthPage title="Add a bill">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        {searchParams.then(({ from }) => (
          <BillEditor from={typeof from === "string" ? from : undefined} />
        ))}
      </Suspense>
    </AuthPage>
  );
}
