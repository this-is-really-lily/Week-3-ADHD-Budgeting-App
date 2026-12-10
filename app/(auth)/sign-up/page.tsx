import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { signUp } from "@/app/actions/auth";
import AuthForm from "@/components/auth/AuthForm";
import AuthPage from "@/components/auth/AuthPage";
import TextLink from "@/components/auth/TextLink";

export const metadata: Metadata = { title: "Create your account · Safe to Spend" };

export default function SignUpPage() {
  return (
    <AuthPage title="Create your account" intro="It takes about a minute.">
      <AuthForm action={signUp} submitLabel="Create account" withEmail password="new" />
      <Typography>
        Already have an account? <TextLink href="/sign-in">Sign in</TextLink>
      </Typography>
    </AuthPage>
  );
}
