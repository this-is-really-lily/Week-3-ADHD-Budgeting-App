import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import TryAgainButton from "@/components/safe-to-spend/TryAgainButton";
import { requireSignedIn } from "@/lib/auth/session";
import { getTimeZone } from "@/lib/auth/settings";
import { todayIn } from "@/lib/dates";
import { getTransaction, loadCategoryMemory } from "@/lib/transactions/store";
import EntryNotFound from "./EntryNotFound";
import TransactionForm from "./TransactionForm";

/**
 * Loads what the form needs, to add an entry or (with an id) edit one. Reads
 * the sign-in cookie, so pages wrap it in <Suspense>.
 */
export default async function TransactionEditor({ id }: { id?: string }) {
  const { supabase, user } = await requireSignedIn();
  const [saved, memory, timeZone, money] = await Promise.all([
    id === undefined ? undefined : getTransaction(supabase, user.id, id),
    loadCategoryMemory(supabase, user.id),
    getTimeZone(supabase, user.id),
    supabase.from("money_setup").select("balance_as_of").eq("user_id", user.id).maybeSingle(),
  ]);

  if (saved === "missing") return <EntryNotFound />;
  if (saved === null || !memory) {
    return (
      <Stack spacing={2}>
        <Typography>We couldn&apos;t open this just now. Your entries are safe.</Typography>
        <TryAgainButton />
      </Stack>
    );
  }

  return (
    <Stack spacing={3}>
      {saved?.isSample ? (
        <Alert severity="info">
          This is a sample entry. You can change it, and it stays a sample, so &quot;Clear sample
          data&quot; still removes it.
        </Alert>
      ) : null}
      <TransactionForm
        today={todayIn(timeZone)}
        balanceAsOf={money.data?.balance_as_of ?? null}
        memory={memory}
        saved={
          saved && {
            id: saved.id,
            values: {
              direction: saved.direction,
              amount: (saved.amountCents / 100).toFixed(2),
              description: saved.description,
              category: saved.category,
              happenedOn: saved.happenedOn,
            },
          }
        }
      />
    </Stack>
  );
}
