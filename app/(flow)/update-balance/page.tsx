import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import SignedInGate from "@/components/auth/SignedInGate";
import BalanceForm from "@/components/setup/BalanceForm";
import { HOME_PATH } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Update your balance · Safe to Spend" };

/** One question after a payday; the app works out the next payday itself. */
export default function UpdateBalancePage() {
  return (
    <AuthPage title="How much is in your account today?">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        <SignedInGate>
          <BalanceForm skipHref={HOME_PATH} />
        </SignedInGate>
      </Suspense>
    </AuthPage>
  );
}
