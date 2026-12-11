import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import { requestPasswordReset } from "@/app/actions/auth";
import AuthForm from "@/components/auth/AuthForm";
import AuthPage from "@/components/auth/AuthPage";
import QueryNotice from "@/components/auth/QueryNotice";
import TextLink from "@/components/auth/TextLink";
import { MESSAGES } from "@/lib/auth/messages";

export const metadata: Metadata = { title: "Reset your password · Safe to Spend" };

// Forgot password, screen 1 of 4: enter your email.
export default function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  return (
    <AuthPage
      title="Reset your password"
      intro="Type the email you use for Safe to Spend. We'll send you a link to make a new password."
    >
      <Suspense fallback={null}>
        <QueryNotice
          searchParams={searchParams}
          param="link"
          value="expired"
          message={MESSAGES.linkExpired}
        />
      </Suspense>
      <AuthForm action={requestPasswordReset} submitLabel="Send me a link" withEmail />
      <Typography>
        <TextLink href="/sign-in">Back to sign in</TextLink>
      </Typography>
    </AuthPage>
  );
}
