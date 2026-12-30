import { describe, expect, it } from "vitest";
import { isPaymentFor, matchBill, type MatchableBill } from "@/lib/bills/match";
import { calculateSafeToSpend } from "@/lib/safe-to-spend/calculate";

const phone: MatchableBill = {
  id: "b1",
  name: "Hello Mobile",
  amountCents: 4_500,
  dueOn: "2026-12-30",
  repeats: "monthly",
  dueDay: null,
  foundName: null,
  isPaid: false,
  lastPaidOn: null,
};
const paidPhone: MatchableBill = { ...phone, isPaid: true, lastPaidOn: "2026-12-28" };
const pay = (happenedOn: string, changes = {}) => ({
  description: "hello  mobile",
  direction: "out" as const,
  happenedOn,
  ...changes,
});

describe("an unpaid bill", () => {
  it("matches a payment close to its due date", () => {
    expect(matchBill(pay("2026-12-28"), [phone])).toEqual({
      kind: "pays",
      bill: phone,
      dueOn: "2026-12-30",
    });
  });

  it("matches a late payment, however late", () => {
    expect(matchBill(pay("2027-03-15"), [phone])).toMatchObject({ kind: "pays", dueOn: "2026-12-30" });
  });

  it("doesn't match last month's payment", () => {
    expect(matchBill(pay("2026-12-01"), [phone])).toBeNull();
  });

  it("doesn't match money in, or another name", () => {
    expect(matchBill(pay("2026-12-28", { direction: "in" }), [phone])).toBeNull();
    expect(matchBill(pay("2026-12-28", { description: "Hello Mobile shop" }), [phone])).toBeNull();
  });
});

describe("a bill that's already marked paid", () => {
  it("catches the same payment typed again, that day or after", () => {
    expect(matchBill(pay("2026-12-28"), [paidPhone])?.kind).toBe("already_paid");
    expect(matchBill(pay("2027-01-03"), [paidPhone])?.kind).toBe("already_paid");
  });

  it("ignores payments from before it was marked paid", () => {
    expect(matchBill(pay("2026-12-27"), [paidPhone])).toBeNull();
  });

  it("sees next month's payment as a new one", () => {
    expect(matchBill(pay("2027-01-29"), [paidPhone])).toMatchObject({ kind: "pays", dueOn: "2027-01-30" });
  });
});

it("prefers the unpaid bill when two have the same name", () => {
  const other = { ...phone, id: "b2" };
  expect(matchBill(pay("2026-12-28"), [paidPhone, other])).toMatchObject({ kind: "pays", bill: { id: "b2" } });
});

it("knows which entry marked the bill paid", () => {
  expect(isPaymentFor(pay("2026-12-28"), paidPhone)).toBe(true);
  expect(isPaymentFor(pay("2026-12-27"), paidPhone)).toBe(false);
  expect(isPaymentFor(pay("2026-12-28"), phone)).toBe(false);
});

it("takes the money out once, not twice, when a payment marks its bill paid", () => {
  const numberWith = (isPaid: boolean, hasEntry: boolean) => {
    const result = calculateSafeToSpend({
      today: "2026-12-28",
      setup: {
        balanceCents: 100_000,
        balanceAsOf: "2026-12-27",
        balanceSetAt: "2026-12-27T12:00:00Z",
        nextPayday: "2027-01-06",
        payFrequency: "weekly",
        savingsCents: 0,
        isSample: false,
      },
      transactions: hasEntry
        ? [{ ...pay("2026-12-28"), addedAt: "2026-12-28T12:00:00Z", amountCents: 4_500 }]
        : [],
      bills: [{ ...phone, isPaid, isConfirmed: true, isDismissed: false }],
      subscriptions: [],
    });
    return result.status === "ready" ? result.untilPaydayCents : null;
  };

  expect(numberWith(false, false)).toBe(95_500);
  expect(numberWith(true, true)).toBe(95_500);
  expect(numberWith(false, true)).toBe(91_000); // The double count this prevents.
});
