import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import { updatePassword } from "@/app/actions/auth";
import AuthForm from "@/components/auth/AuthForm";
import AuthPage from "@/components/auth/AuthPage";
import SignedInGate from "@/components/auth/SignedInGate";

export const metadata: Metadata = { title: "Make a new password · Safe to Spend" };

// Forgot password, screen 3 of 4. The email link signed the person in, so only
// a signed-in person can see this screen.
export default function ResetPasswordPage() {
  return (
    <AuthPage title="Make a new password" intro="Pick something you haven't used here before.">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        <SignedInGate>
          <AuthForm
            action={updatePassword}
            submitLabel="Save new password"
            password="new"
            passwordLabel="New password"
          />
        </SignedInGate>
      </Suspense>
    </AuthPage>
  );
}
