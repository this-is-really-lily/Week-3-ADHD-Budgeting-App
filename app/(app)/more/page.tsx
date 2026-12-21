import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import { signOut } from "@/app/actions/auth";
import AuthPage from "@/components/auth/AuthPage";
import ButtonLink from "@/components/auth/ButtonLink";
import SignedInGate from "@/components/auth/SignedInGate";
import SignOutButton from "@/components/auth/SignOutButton";
import { YOUR_DATA_PATH } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "More · Safe to Spend" };

// More will also hold the wishlist and notification settings.
export default function MorePage() {
  return (
    <AuthPage title="More">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        <SignedInGate>
          <Stack spacing={2}>
            <ButtonLink href={YOUR_DATA_PATH} variant="outlined">
              Your data
            </ButtonLink>
            <form action={signOut}>
              <SignOutButton />
            </form>
          </Stack>
        </SignedInGate>
      </Suspense>
    </AuthPage>
  );
}
