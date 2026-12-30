// Finds bills from the payments someone has typed in (task 2.1.1). No database
// here, so it's easy to test. The settings are in rules.ts, and the rules are
// in docs/architecture.md, "Bills".

import { addMonths, dayOfMonth, daysBetween, repeatDate, type Repeats } from "@/lib/dates";
import { nameKey } from "@/lib/names";
import { MAX_AMOUNT_DIFFERENCE, MAX_DAYS_OFF, MIN_PAYMENTS, NOT_BILLS_CATEGORIES } from "./rules";

export type PastPayment = {
  id: string;
  description: string;
  direction: "in" | "out";
  amountCents: number;
  happenedOn: string;
  category: string;
  isSample: boolean;
};

export type FoundBill = {
  /** The newest payment's id. It stands for this found bill until it's saved. */
  from: string;
  name: string;
  amountCents: number;
  repeats: Repeats;
  dueOn: string;
  dueDay: number;
  lastPaidOn: string;
  timesSeen: number;
  /** True only if every payment it was found from is sample data. */
  isSample: boolean;
};

const ALL_REPEATS = Object.keys(MIN_PAYMENTS) as Repeats[];

/**
 * Bills that repeat in these payments, soonest first. knownNames are bills and
 * subscriptions the person already has or said no to, so they're not found again.
 */
export function findBills(payments: PastPayment[], knownNames: string[], today: string): FoundBill[] {
  const known = new Set(knownNames.map(nameKey));
  const byName = new Map<string, PastPayment[]>();
  for (const payment of payments) {
    const key = nameKey(payment.description);
    if (payment.direction !== "out" || known.has(key)) continue;
    byName.set(key, [...(byName.get(key) ?? []), payment]);
  }

  return [...byName.values()]
    .map((group) => findRepeat(group, today))
    .filter((found) => found !== null)
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn));
}

function findRepeat(group: PastPayment[], today: string): FoundBill | null {
  const newestFirst = onePerDay(group).sort((a, b) => b.happenedOn.localeCompare(a.happenedOn));
  // The newest one's category counts, so fixing a category takes effect.
  const { category } = newestFirst[0];
  if (NOT_BILLS_CATEGORIES.some((skipped) => skipped === category)) return null;

  for (const repeats of ALL_REPEATS) {
    const run = takeRun(newestFirst, repeats);
    if (run.length < MIN_PAYMENTS[repeats]) continue;

    const newest = run[0];
    const dueDay = usualDay(run);
    // Two dates in a row with no payment: it has probably stopped.
    if (repeatDate(newest.happenedOn, repeats, 2, dueDay) <= today) return null;
    return {
      from: newest.id,
      name: newest.description,
      amountCents: newest.amountCents,
      repeats,
      dueOn: repeatDate(newest.happenedOn, repeats, 1, dueDay),
      dueDay,
      lastPaidOn: newest.happenedOn,
      timesSeen: run.length,
      isSample: run.every((payment) => payment.isSample),
    };
  }
  return null;
}

/** Goes back from the newest payment for as long as the pattern holds. */
function takeRun(newestFirst: PastPayment[], repeats: Repeats): PastPayment[] {
  const run = [newestFirst[0]];
  for (const older of newestFirst.slice(1)) {
    const newer = run[run.length - 1];
    const expected = repeatDate(older.happenedOn, repeats, 1);
    const isOnTime = Math.abs(daysBetween(expected, newer.happenedOn)) <= MAX_DAYS_OFF;
    if (!isOnTime || !areAmountsClose([...run, older])) break;
    run.push(older);
  }
  return run;
}

function areAmountsClose(payments: PastPayment[]): boolean {
  const amounts = payments.map((payment) => payment.amountCents);
  const highest = Math.max(...amounts);
  return highest - Math.min(...amounts) <= highest * MAX_AMOUNT_DIFFERENCE;
}

/** The same payment typed twice, or split in two, shouldn't hide a pattern. */
function onePerDay(group: PastPayment[]): PastPayment[] {
  return [...new Map(group.map((payment) => [payment.happenedOn, payment])).values()];
}

/**
 * The newest payment's day. On a month's last day, an earlier payment may show
 * the real one: paid Jan 31, then Feb 28, means the 31st.
 */
function usualDay(run: PastPayment[]): number {
  const newest = run[0].happenedOn;
  const isLastDay = addMonths(newest, 0, 31) === newest;
  return isLastDay
    ? Math.max(...run.map((payment) => dayOfMonth(payment.happenedOn)))
    : dayOfMonth(newest);
}
