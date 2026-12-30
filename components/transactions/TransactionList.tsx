"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { startTransition, useEffect, useOptimistic, useRef, useState } from "react";
import { changeCategory, type CategoryResult } from "@/app/actions/transactions";
import ChoiceChips from "@/components/app/ChoiceChips";
import PendingAnnouncer from "@/components/auth/PendingAnnouncer";
import TextLink from "@/components/auth/TextLink";
import { editTransactionPath } from "@/lib/auth/routes";
import { formatCents } from "@/lib/money/format";
import { describeDay, groupByCategory, groupByDay } from "@/lib/transactions/group";
import type { SavedTransaction } from "@/lib/transactions/store";
import CategoryPicker from "./CategoryPicker";

/** Show this many at a time, so a long list isn't overwhelming. */
const PAGE_SIZE = 50;

const VIEWS = [
  { value: "date", label: "By date" },
  { value: "category", label: "By category" },
] as const;
type View = (typeof VIEWS)[number]["value"];

/** What happened after changing a category, shown under that entry. */
type Message = { entryId: string; text: string };

/** The person's entries, by date or by category. */
export default function TransactionList({ entries, today }: { entries: SavedTransaction[]; today: string }) {
  const [view, setView] = useState<View>("date");
  const [shownCount, setShownCount] = useState(PAGE_SIZE);
  const [message, setMessage] = useState<Message | null>(null);
  // Shows a new category right away, and puts the old one back if saving fails.
  const [current, showCategory] = useOptimistic(
    entries,
    (list, change: { id: string; category: string }) =>
      list.map((entry) => (entry.id === change.id ? { ...entry, category: change.category } : entry)),
  );

  // Leaving the page clears the message, so it isn't there on the next visit.
  useEffect(() => () => setMessage(null), []);

  // In "By category", a changed entry moves to another group, which would lose
  // the keyboard's place. This puts it back on the same entry.
  const lastPicked = useRef<string | null>(null);
  useEffect(() => {
    if (lastPicked.current && document.activeElement === document.body) {
      document.getElementById(categoryButtonId(lastPicked.current))?.focus();
    }
  }, [current]);

  function pickCategory(entry: SavedTransaction, category: string) {
    setMessage(null);
    lastPicked.current = entry.id;
    startTransition(async () => {
      showCategory({ id: entry.id, category });
      const result = await changeCategory(entry.id, category).catch((): CategoryResult => "failed");
      startTransition(() => setMessage({ entryId: entry.id, text: describeResult(result, entry.description, category) }));
    });
  }

  const shown = current.slice(0, shownCount);
  const groups = view === "date" ? groupByDay(shown, today) : groupByCategory(shown);
  const hiddenCount = current.length - shown.length;

  return (
    <Stack spacing={3}>
      <ChoiceChips label="How to sort the list" hideLabel options={VIEWS} value={view} onChange={setView} />
      {groups.map((group) => (
        <section key={group.title}>
          <Typography variant="h6" component="h2">
            {group.title}
          </Typography>
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
            {group.entries.map((entry) => (
              <Entry
                key={entry.id}
                entry={entry}
                day={view === "category" ? describeDay(entry.happenedOn, today) : null}
                message={message?.entryId === entry.id ? message.text : null}
                onPickCategory={(category) => pickCategory(entry, category)}
              />
            ))}
          </Box>
        </section>
      ))}
      {/* Says the message out loud for screen readers. */}
      <PendingAnnouncer pending={message !== null} message={message?.text} />
      {hiddenCount > 0 ? (
        <Button variant="outlined" size="large" onClick={() => setShownCount((count) => count + PAGE_SIZE)}>
          Show {Math.min(PAGE_SIZE, hiddenCount)} more
        </Button>
      ) : null}
    </Stack>
  );
}

type EntryProps = {
  entry: SavedTransaction;
  /** Shown only when the list isn't already sorted by day. */
  day: string | null;
  message: string | null;
  onPickCategory: (category: string) => void;
};

function Entry({ entry, day, message, onPickCategory }: EntryProps) {
  const isIn = entry.direction === "in";
  return (
    <Box component="li" sx={{ py: 1.5, borderBottom: "1px solid", borderColor: "divider" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 2 }}>
        <Box sx={{ minWidth: 0, overflowWrap: "anywhere", "& a": { display: "inline-block", py: 1.25 } }}>
          <TextLink href={editTransactionPath(entry.id)}>{entry.description}</TextLink>
        </Box>
        <Typography sx={{ whiteSpace: "nowrap", fontWeight: 600 }}>
          {isIn ? `+${formatCents(entry.amountCents)}` : formatCents(-entry.amountCents)}
        </Typography>
      </Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
        <CategoryPicker
          buttonId={categoryButtonId(entry.id)}
          entryName={entry.description}
          category={entry.category}
          onPick={onPickCategory}
        />
        {day ? <Typography color="text.secondary">{day}</Typography> : null}
        {entry.isSample ? <Typography color="text.secondary">Sample</Typography> : null}
      </Box>
      {message ? <Typography sx={{ mt: 1 }}>{message}</Typography> : null}
    </Box>
  );
}

function categoryButtonId(entryId: string): string {
  return `category-${entryId}`;
}

function describeResult(result: CategoryResult, name: string, category: string): string {
  switch (result) {
    case "saved":
      return `Changed to ${category}. We'll use that for ${name} from now on.`;
    case "saved-not-remembered":
      return `Changed to ${category}. We couldn't remember it for next time, though.`;
    case "failed":
      return "We couldn't change that just now. Please try again.";
  }
}
