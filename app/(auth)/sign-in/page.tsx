import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Suspense } from "react";
import { signIn } from "@/app/actions/auth";
import AuthForm from "@/components/auth/AuthForm";
import AuthPage from "@/components/auth/AuthPage";
import QueryNotice from "@/components/auth/QueryNotice";
import TextLink from "@/components/auth/TextLink";

export const metadata: Metadata = { title: "Sign in · Safe to Spend" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <AuthPage title="Sign in" intro="Welcome! Sign in to see what's safe to spend.">
      <Suspense fallback={null}>
        <QueryNotice
          searchParams={searchParams}
          param="signedOut"
          value="1"
          message="You're signed out. See you soon!"
          severity="success"
        />
      </Suspense>
      <AuthForm action={signIn} submitLabel="Sign in" withEmail password="current" />
      <Stack spacing={1}>
        <Typography>
          <TextLink href="/forgot-password">Forgot password?</TextLink>
        </Typography>
        <Typography>
          New here? <TextLink href="/sign-up">Create an account</TextLink>
        </Typography>
      </Stack>
    </AuthPage>
  );
}
