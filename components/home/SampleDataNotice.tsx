import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ButtonLink from "@/components/auth/ButtonLink";
import { requireSignedIn } from "@/lib/auth/session";
import { START_FRESH_PATH } from "@/lib/auth/routes";
import { describeSampleCounts } from "@/lib/sample-data/describe";
import { countSampleRows } from "@/lib/sample-data/store";

/**
 * The "This is sample data" note on Home (ADR-0002). Shows only while the
 * person still has sample rows. Reads the sign-in cookie, so Home wraps it in
 * <Suspense>.
 */
export default async function SampleDataNotice() {
  const { supabase, user } = await requireSignedIn();
  const counts = await countSampleRows(supabase, user.id);
  // If it couldn't check, say nothing rather than something wrong.
  if (!counts || counts.total === 0) return null;

  return (
    <Paper variant="outlined" component="section" aria-labelledby="sample-data-heading" sx={{ p: 3 }}>
      <Stack spacing={2}>
        <Typography id="sample-data-heading" variant="h6" component="h2">
          This is sample data. Start with your own?
        </Typography>
        <Typography color="text.secondary">{describeSampleCounts(counts)}</Typography>
        <ButtonLink href={START_FRESH_PATH}>Clear sample data and start fresh</ButtonLink>
      </Stack>
    </Paper>
  );
}
