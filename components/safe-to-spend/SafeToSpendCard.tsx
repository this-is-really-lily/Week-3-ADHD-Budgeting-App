import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ButtonLink from "@/components/auth/ButtonLink";
import TextLink from "@/components/auth/TextLink";
import {
  ADD_TRANSACTION_PATH,
  HOW_ITS_WORKED_OUT_PATH,
  SET_UP_BALANCE_PATH,
  SET_UP_PAYDAY_PATH,
  UPDATE_BALANCE_PATH,
} from "@/lib/auth/routes";
import { requireSignedIn } from "@/lib/auth/session";
import { formatDate } from "@/lib/dates";
import type { SafeToSpend } from "@/lib/safe-to-spend/calculate";
import { describeDaysLeft, describeShortfall, displaySafeAmount } from "@/lib/safe-to-spend/display";
import { loadSafeToSpend } from "@/lib/safe-to-spend/load";
import SafeToSpendNumber from "./SafeToSpendNumber";
import TryAgainButton from "./TryAgainButton";

/**
 * The one number on Home (task 1.2.1), or "Not sure yet" when something is
 * missing. Reads the sign-in cookie, so Home wraps it in <Suspense>.
 */
export default async function SafeToSpendCard() {
  const { supabase, user } = await requireSignedIn();
  const loaded = await loadSafeToSpend(supabase, user.id);

  if (!loaded) {
    return (
      <Stack spacing={2}>
        <Typography>We couldn&apos;t work out your number just now. Your entries are safe.</Typography>
        <TryAgainButton />
      </Stack>
    );
  }

  const { result, view, today, isSample } = loaded;
  return (
    <Stack spacing={2}>
      {result.status === "ready" ? (
        <SafeToSpendNumber
          initialView={view}
          perDay={displaySafeAmount(result.perDayCents)}
          untilPayday={displaySafeAmount(result.untilPaydayCents)}
          payday={formatDate(result.steps.payday)}
          daysLeft={describeDaysLeft(result.steps.daysLeft, result.steps.payday === today)}
          shortfall={describeShortfall(
            result.untilPaydayCents,
            result.steps.charges.length > 0 || result.steps.savingsCents > 0,
          )}
        />
      ) : (
        <NotSureYet result={result} isSample={isSample} />
      )}
      {/* When something is missing, adding that is the main thing to do instead. */}
      <ButtonLink href={ADD_TRANSACTION_PATH} variant={result.status === "ready" ? "contained" : "outlined"}>
        Add a transaction
      </ButtonLink>
      {/* Extra space around the words makes the link easier to tap. */}
      <Typography component="div" sx={{ "& a": { display: "inline-block", py: 1.25 } }}>
        <TextLink href={HOW_ITS_WORKED_OUT_PATH}>How is this worked out?</TextLink>
      </Typography>
    </Stack>
  );
}

type Unsure = Extract<SafeToSpend, { status: "unsure" }>;

function NotSureYet({ result, isSample }: { result: Unsure; isSample: boolean }) {
  const next = nextStep(result, isSample);
  return (
    <>
      <Typography sx={{ fontSize: "2rem", fontWeight: 600, lineHeight: 1.2 }}>Not sure yet</Typography>
      <Typography>{next.text}</Typography>
      {next.button ? <ButtonLink href={next.button.href}>{next.button.label}</ButtonLink> : null}
    </>
  );
}

function nextStep(result: Unsure, isSample: boolean) {
  switch (result.reason) {
    case "no_balance":
      return {
        text: "Tell us how much is in your account, and we'll work out your number.",
        button: { href: SET_UP_BALANCE_PATH, label: "Add your balance" },
      };
    case "no_payday":
      return {
        text: "Tell us when your next payday is, and we'll work out your number.",
        button: { href: SET_UP_PAYDAY_PATH, label: "Add your payday" },
      };
    case "payday_passed": {
      const payday = formatDate(result.payday);
      if (isSample) {
        // The sample data note right below has the "start fresh" button.
        return {
          text: `The sample payday was ${payday}, so this sample is out of date. You can start fresh with your own numbers below.`,
          button: null,
        };
      }
      return {
        text: `Payday was ${payday}. How much is in your account now? That's all we need.`,
        button: { href: UPDATE_BALANCE_PATH, label: "Update your balance" },
      };
    }
  }
}
