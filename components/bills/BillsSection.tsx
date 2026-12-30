import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import TextLink from "@/components/auth/TextLink";
import { editBillPath } from "@/lib/auth/routes";
import { requireSignedIn } from "@/lib/auth/session";
import { getTimeZone } from "@/lib/auth/settings";
import { describeDue } from "@/lib/bills/describe";
import { nextUnpaidDate } from "@/lib/bills/match";
import { loadBillsAndFound, type SavedBill } from "@/lib/bills/store";
import { REPEATS_LABELS } from "@/lib/bills/validation";
import { todayIn } from "@/lib/dates";
import { formatCents } from "@/lib/money/format";
import { BillsNotLoaded } from "./BillProblems";
import FoundBillCard from "./FoundBillCard";

/** Found bills to check, then the person's bills, soonest first. */
export default async function BillsSection() {
  const { supabase, user } = await requireSignedIn();
  const today = todayIn(await getTimeZone(supabase, user.id));
  const loaded = await loadBillsAndFound(supabase, user.id, today);
  if (!loaded) return <BillsNotLoaded />;

  const { found } = loaded;
  const bills = loaded.bills.toSorted((a, b) => nextUnpaidDate(a).localeCompare(nextUnpaidDate(b)));
  return (
    <Stack spacing={4}>
      {found.length > 0 ? (
        <section>
          <Typography variant="h6" component="h2">
            {found.length === 1 ? "We found 1 bill" : `We found ${found.length} bills`}
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            These payments repeat. We won&apos;t set money aside until you say yes.
          </Typography>
          <Stack component="ul" spacing={2} sx={{ listStyle: "none", p: 0, m: 0 }}>
            {found.map((bill) => (
              <FoundBillCard key={bill.from} bill={bill} today={today} />
            ))}
          </Stack>
        </section>
      ) : null}
      <section>
        <Typography variant="h6" component="h2">
          Your bills
        </Typography>
        {bills.length === 0 ? (
          <Typography>
            No bills here yet. Add one, or keep typing in what you pay. When a payment repeats,
            we&apos;ll ask if it&apos;s a bill.
          </Typography>
        ) : (
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
            {bills.map((bill) => (
              <BillRow key={bill.id} bill={bill} today={today} />
            ))}
          </Box>
        )}
      </section>
    </Stack>
  );
}

function BillRow({ bill, today }: { bill: SavedBill; today: string }) {
  return (
    <Box component="li" sx={{ py: 1.5, borderBottom: "1px solid", borderColor: "divider" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2 }}>
        {/* Extra space around the name makes the link easier to tap. */}
        <Box sx={{ minWidth: 0, overflowWrap: "anywhere", "& a": { display: "inline-block", py: 1.25 } }}>
          <TextLink href={editBillPath(bill.id)}>{bill.name}</TextLink>
        </Box>
        <Typography sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>{formatCents(bill.amountCents)}</Typography>
      </Box>
      <Typography color="text.secondary">
        {describeDue(bill, today)} · {REPEATS_LABELS[bill.repeats]}
        {bill.isSample ? " · Sample" : ""}
      </Typography>
    </Box>
  );
}
