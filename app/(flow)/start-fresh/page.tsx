import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import ButtonLink from "@/components/auth/ButtonLink";
import SignedInGate from "@/components/auth/SignedInGate";
import ClearSampleForm from "@/components/home/ClearSampleForm";
import { HOME_PATH } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Clear the sample data? · Safe to Spend" };

// A quick "are you sure?" before deleting, because it can't be undone
// (decided Dec 11, 2026).
export default function StartFreshPage() {
  return (
    <AuthPage
      title="Clear the sample data?"
      intro="This removes every sample entry. Anything you typed in yourself stays."
    >
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        <SignedInGate>
          <Stack spacing={2}>
            <ClearSampleForm />
            <ButtonLink href={HOME_PATH} variant="text">
              Keep it for now
            </ButtonLink>
          </Stack>
        </SignedInGate>
      </Suspense>
    </AuthPage>
  );
}
