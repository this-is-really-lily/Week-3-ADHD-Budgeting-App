import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import ButtonLink from "@/components/auth/ButtonLink";
import SignedInGate from "@/components/auth/SignedInGate";

export const metadata: Metadata = { title: "All set · Safe to Spend" };

// Forgot password, screen 4 of 4.
export default function PasswordSavedPage() {
  return (
    <AuthPage title="All set! You're signed in." intro="Your new password is saved.">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        <SignedInGate>
          <ButtonLink href="/">Go to Home</ButtonLink>
        </SignedInGate>
      </Suspense>
    </AuthPage>
  );
}
