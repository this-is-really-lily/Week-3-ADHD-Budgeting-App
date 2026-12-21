import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import SignedInGate from "@/components/auth/SignedInGate";
import PaydayForm from "@/components/setup/PaydayForm";

export const metadata: Metadata = { title: "Set up your money, step 2 of 2 · Safe to Spend" };

export default function SetUpPaydayPage() {
  return (
    <AuthPage
      title="When is your next payday, and how often does it come?"
      intro="Set up your money: step 2 of 2."
    >
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        <SignedInGate>
          <PaydayForm />
        </SignedInGate>
      </Suspense>
    </AuthPage>
  );
}
