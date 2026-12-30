import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import BillEditor from "@/components/bills/BillEditor";

export const metadata: Metadata = { title: "Edit bill · Safe to Spend" };

export default function EditBillPage({ params }: PageProps<"/bills/[id]">) {
  return (
    <AuthPage title="Edit bill">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        {params.then(({ id }) => (
          <BillEditor id={id} />
        ))}
      </Suspense>
    </AuthPage>
  );
}
