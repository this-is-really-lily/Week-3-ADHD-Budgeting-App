import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import PrivacyActions from "@/components/privacy/PrivacyActions";
import PrivacyContent from "@/components/privacy/PrivacyContent";

export const metadata: Metadata = { title: "Your privacy · Safe to Spend" };

// Task 6.2.1. Shown right after sign-up (until "Got it" is tapped), and
// anytime from More → Your data. No bottom menu here, so the person can focus.
export default function PrivacyPage() {
  return (
    <AuthPage title="Your privacy, in plain words">
      <PrivacyContent />
      {/* Checks who is signed in; signed-out visitors go to Sign in. */}
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        <PrivacyActions />
      </Suspense>
    </AuthPage>
  );
}
