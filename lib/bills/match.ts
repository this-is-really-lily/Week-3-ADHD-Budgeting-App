// Works out whether an entry is a payment for a bill, so the same money is
// never taken out of safe-to-spend twice. No database here, so it's easy to
// test. Rules: docs/architecture.md, "Transactions".

import { daysBetween, repeatDate, type Repeats } from "@/lib/dates";
import { isSameName } from "@/lib/names";

export type MatchableBill = {
  id: string;
  name: string;
  amountCents: number;
  dueOn: string;
  repeats: Repeats;
  isPaid: boolean;
  lastPaidOn: string | null;
};

export type Payment = {
  description: string;
  direction: "in" | "out";
  happenedOn: string;
};

export type BillMatch<B extends MatchableBill = MatchableBill> =
  /** It looks like the payment for an unpaid bill, due on dueOn. */
  | { kind: "pays"; bill: B; dueOn: string }
  /** It looks like a bill that's already marked paid. */
  | { kind: "already_paid"; bill: B };

/** Finds the bill this entry looks like a payment for, if any. */
export function matchBill<B extends MatchableBill>(payment: Payment, bills: B[]): BillMatch<B> | null {
  const matches = bills
    .filter((bill) => couldPay(payment, bill))
    .map((bill) => matchOne(payment, bill))
    .filter((match) => match !== null);
  return matches.find((match) => match.kind === "pays") ?? matches[0] ?? null;
}

function matchOne<B extends MatchableBill>(payment: Payment, bill: B): BillMatch<B> | null {
  // A paid bill's next unpaid date is one repeat later.
  const unpaidDate = bill.isPaid ? repeatDate(bill.dueOn, bill.repeats, 1) : bill.dueOn;
  const dateBefore = bill.isPaid ? bill.dueOn : repeatDate(bill.dueOn, bill.repeats, -1);

  // Which due date is the payment closer to? Late payments always count for
  // the unpaid one, however late they are.
  const isForUnpaidDate =
    payment.happenedOn >= unpaidDate ||
    daysBetween(payment.happenedOn, unpaidDate) < Math.abs(daysBetween(dateBefore, payment.happenedOn));
  if (isForUnpaidDate) return { kind: "pays", bill, dueOn: unpaidDate };

  const isAlreadyPaid = bill.lastPaidOn !== null && payment.happenedOn >= bill.lastPaidOn;
  return isAlreadyPaid ? { kind: "already_paid", bill } : null;
}

/** Is this saved entry the payment that marked the bill as paid? */
export function isPaymentFor(payment: Payment, bill: MatchableBill): boolean {
  return bill.isPaid && bill.lastPaidOn === payment.happenedOn && couldPay(payment, bill);
}

function couldPay(payment: Payment, bill: MatchableBill): boolean {
  return payment.direction === "out" && isSameName(payment.description, bill.name);
}
