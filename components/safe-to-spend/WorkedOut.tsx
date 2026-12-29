import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { NOT_FINANCIAL_ADVICE } from "@/components/privacy/PrivacyContent";
import { requireSignedIn } from "@/lib/auth/session";
import { loadSafeToSpend } from "@/lib/safe-to-spend/load";
import SavingsForm from "./SavingsForm";
import TryAgainButton from "./TryAgainButton";
import WorkedOutSteps from "./WorkedOutSteps";

/**
 * "How is this worked out?" (task 1.2.2). Reads the sign-in cookie, so the
 * page wraps it in <Suspense>.
 */
export default async function WorkedOut() {
  const { supabase, user } = await requireSignedIn();
  const loaded = await loadSafeToSpend(supabase, user.id);

  if (!loaded) {
    return (
      <Stack spacing={2}>
        <Typography>We couldn&apos;t load your amounts just now. Your entries are safe.</Typography>
        <TryAgainButton />
      </Stack>
    );
  }

  return (
    <Stack spacing={4}>
      {loaded.result.status === "ready" ? (
        <WorkedOutSteps result={loaded.result} />
      ) : (
        <Stack spacing={2}>
          <Typography>
            <strong>Until payday</strong> = what&apos;s in your account − bills and subscriptions due
            before payday − savings you set aside.
          </Typography>
          <Typography>
            <strong>Per day</strong> = that amount ÷ the days left until payday.
          </Typography>
          <Typography>
            We&apos;re missing something right now, so we say &quot;not sure yet&quot; instead of
            guessing. Home shows what we need.
          </Typography>
        </Stack>
      )}
      <section>
        <Typography variant="h6" component="h2" gutterBottom>
          Savings
        </Typography>
        {loaded.isSample ? (
          <Typography sx={{ mb: 2 }}>
            This is sample data. You can try changing it. Clearing the sample data clears this too.
          </Typography>
        ) : null}
        <SavingsForm savings={(loaded.savingsCents / 100).toFixed(2)} />
      </section>
      <Typography sx={{ fontWeight: 600 }}>{NOT_FINANCIAL_ADVICE}</Typography>
    </Stack>
  );
}
