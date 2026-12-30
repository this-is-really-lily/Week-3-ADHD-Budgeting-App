import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import RemoveBill from "@/components/bills/RemoveBill";

export const metadata: Metadata = { title: "Remove this bill? · Safe to Spend" };

export default function RemoveBillPage({ params }: PageProps<"/bills/[id]/remove">) {
  return (
    <AuthPage title="Remove this bill?">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        {params.then(({ id }) => (
          <RemoveBill id={id} />
        ))}
      </Suspense>
    </AuthPage>
  );
}
