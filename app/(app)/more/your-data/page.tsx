import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import ButtonLink from "@/components/auth/ButtonLink";
import SignedInGate from "@/components/auth/SignedInGate";
import { PRIVACY_PATH } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Your data · Safe to Spend" };

// TEMPORARY: "coming soon" must be replaced by working export and delete
// (task 6.2.3) before the class submission. See docs/architecture.md.
export default function YourDataPage() {
  return (
    <AuthPage title="Your data">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        <SignedInGate>
          <Stack spacing={2}>
            <ButtonLink href={PRIVACY_PATH} variant="outlined">
              Read how we handle your data
            </ButtonLink>
            <Alert severity="info" role="note">
              Downloading your data and deleting your account are coming soon.
            </Alert>
          </Stack>
        </SignedInGate>
      </Suspense>
    </AuthPage>
  );
}
