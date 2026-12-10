import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import AuthPage from "@/components/auth/AuthPage";
import TextLink from "@/components/auth/TextLink";

export const metadata: Metadata = { title: "Check your email · Safe to Spend" };

// Forgot password, screen 2 of 4. It says the same thing whether or not the
// email has an account, so the form can't be used to look people up.
export default function ResetLinkSentPage() {
  return (
    <AuthPage title="Check your email" intro="The link works for 1 hour.">
      <Stack spacing={2}>
        <Typography>
          If that email has an account, we sent it a link to make a new password. Open the
          link on this device, in this browser.
        </Typography>
        <Typography>
          Didn&apos;t get it? Check your spam folder, or{" "}
          <TextLink href="/forgot-password">ask for a new link</TextLink>.
        </Typography>
        <Typography>
          <TextLink href="/sign-in">Back to sign in</TextLink>
        </Typography>
      </Stack>
    </AuthPage>
  );
}
