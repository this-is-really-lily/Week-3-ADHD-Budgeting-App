import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import { signOut } from "@/app/actions/auth";
import AuthPage from "@/components/auth/AuthPage";
import SignedInGate from "@/components/auth/SignedInGate";
import SignOutButton from "@/components/auth/SignOutButton";

export const metadata: Metadata = { title: "More · Safe to Spend" };

// More will also hold the wishlist, notification settings, and "Your data."
export default function MorePage() {
  return (
    <AuthPage title="More">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        <SignedInGate>
          <form action={signOut}>
            <SignOutButton />
          </form>
        </SignedInGate>
      </Suspense>
    </AuthPage>
  );
}
