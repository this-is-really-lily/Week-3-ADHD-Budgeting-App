import Typography from "@mui/material/Typography";
import TextLink from "@/components/auth/TextLink";
import { BILLS_PATH } from "@/lib/auth/routes";
import { requireSignedIn } from "@/lib/auth/session";
import { getTimeZone } from "@/lib/auth/settings";
import { loadBillsAndFound } from "@/lib/bills/store";
import { todayIn } from "@/lib/dates";

/**
 * One calm line on Home when there are found bills to check. If it can't load,
 * it shows nothing: the Bills screen explains problems.
 */
export default async function FoundBillsNote() {
  const { supabase, user } = await requireSignedIn();
  const today = todayIn(await getTimeZone(supabase, user.id));
  const count = (await loadBillsAndFound(supabase, user.id, today))?.found.length ?? 0;
  if (count === 0) return null;
  return (
    <Typography component="div" sx={{ "& a": { display: "inline-block", py: 1.25 } }}>
      <TextLink href={BILLS_PATH}>
        {count === 1 ? "We found 1 bill. Is it right?" : `We found ${count} bills. Are they right?`}
      </TextLink>
    </Typography>
  );
}
