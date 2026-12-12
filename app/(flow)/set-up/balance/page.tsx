import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import SignedInGate from "@/components/auth/SignedInGate";
import BalanceForm from "@/components/setup/BalanceForm";

export const metadata: Metadata = { title: "Set up your money, step 1 of 2 · Safe to Spend" };

export default function SetUpBalancePage() {
  return (
    <AuthPage title="How much is in your account today?" intro="Set up your money: step 1 of 2.">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        <SignedInGate>
          <BalanceForm />
        </SignedInGate>
      </Suspense>
    </AuthPage>
  );
}
