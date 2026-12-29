import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import AuthPage from "@/components/auth/AuthPage";
import ButtonLink from "@/components/auth/ButtonLink";
import WorkedOut from "@/components/safe-to-spend/WorkedOut";
import { HOME_PATH } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "How is this worked out? · Safe to Spend" };

export default function HowItsWorkedOutPage() {
  return (
    <AuthPage title="How is this worked out?">
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        <WorkedOut />
      </Suspense>
      <ButtonLink href={HOME_PATH} variant="outlined">
        Back to Home
      </ButtonLink>
    </AuthPage>
  );
}
