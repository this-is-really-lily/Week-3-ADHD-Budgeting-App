import { describe, expect, it } from "vitest";
import { describeDue } from "@/lib/bills/describe";
import { findBills, type PastPayment } from "@/lib/bills/find";
import { isPaymentFor, matchBill, nextUnpaidDate, type MatchableBill } from "@/lib/bills/match";
import { checkBill } from "@/lib/bills/validation";
import { addDays, repeatDate } from "@/lib/dates";
import { calculateSafeToSpend } from "@/lib/safe-to-spend/calculate";
import { buildSampleData } from "@/lib/sample-data/build";

const TODAY = "2026-12-30";
let count = 0;
const paid = (happenedOn: string, changes: Partial<PastPayment> = {}): PastPayment => ({
  id: `p${(count += 1)}`,
  description: "City Water",
  direction: "out",
  amountCents: 3_000,
  happenedOn,
  category: "Utilities",
  isSample: false,
  ...changes,
});
const find = (payments: PastPayment[], known: string[] = [], today = TODAY) => findBills(payments, known, today);

describe("finding bills in the sample data", () => {
  const data = buildSampleData(TODAY);
  const payments = data.transactions.map((t) =>
    paid(t.happened_on, { description: t.description, direction: t.direction, amountCents: t.amount_cents, category: t.category, isSample: true }),
  );

  it("finds the rent and the power bill, and nothing else", () => {
    expect(find(payments).map(({ name, amountCents, repeats, isSample }) => ({ name, amountCents, repeats, isSample }))).toEqual([
      { name: "City Power & Light", amountCents: 8_425, repeats: "monthly", isSample: true },
      { name: "Maple Court Apartments", amountCents: 95_000, repeats: "monthly", isSample: true },
    ]);
  });

  it("finds nothing new when the sample bills are there", () => {
    expect(find(payments, data.bills.map((bill) => bill.found_name))).toEqual([]);
  });
});

describe("the pattern", () => {
  it.each([
    ["weekly", ["2026-12-14", "2026-12-21", "2026-12-28"], "2027-01-04"],
    ["every_2_weeks", ["2026-11-30", "2026-12-14", "2026-12-28"], "2027-01-11"],
    ["monthly", ["2026-11-28", "2026-12-28"], "2027-01-28"],
    ["yearly", ["2025-12-29", "2026-12-28"], "2027-12-28"],
  ])("finds %s payments and the next due date, but not with one fewer", (repeats, dates, dueOn) => {
    const payments = dates.map((date) => paid(date));
    expect(find(payments)).toMatchObject([
      { repeats, dueOn, timesSeen: dates.length, lastPaidOn: "2026-12-28" },
    ]);
    expect(find(payments.slice(1))).toEqual([]);
  });

  it("doesn't find weekly groceries, however often they repeat", () => {
    const groceries = ["2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"].map((date) =>
      paid(date, { description: "Green Basket Market", category: "Groceries", amountCents: 6_400 }),
    );
    expect(find(groceries)).toEqual([]);
  });

  it.each(["Groceries", "Eating out", "Shopping", "Fun", "Subscriptions"])("skips %s", (category) => {
    expect(find([paid("2026-11-28", { category }), paid("2026-12-28", { category })])).toEqual([]);
  });

  it("goes by the newest payment's category, so a fix takes effect", () => {
    expect(find([paid("2026-11-28", { category: "Fun" }), paid("2026-12-28")])).toHaveLength(1);
  });

  it("allows 3 days early or late, not 4", () => {
    expect(find([paid("2026-11-20"), paid("2026-12-23")])).toHaveLength(1);
    expect(find([paid("2026-11-20"), paid("2026-12-17")])).toHaveLength(1);
    expect(find([paid("2026-11-20"), paid("2026-12-24")])).toEqual([]);
  });

  it("allows amounts within 10%, and uses the newest", () => {
    expect(find([paid("2026-11-28", { amountCents: 2_700 }), paid("2026-12-28")])).toMatchObject([{ amountCents: 3_000 }]);
    expect(find([paid("2026-11-28", { amountCents: 2_699 }), paid("2026-12-28")])).toEqual([]);
  });

  it("needs payments with the same name, ignoring capitals and spaces", () => {
    expect(find([paid("2026-12-28")])).toEqual([]);
    expect(find([paid("2026-11-28"), paid("2026-12-28", { description: "Other" })])).toEqual([]);
    expect(find([paid("2026-11-28"), paid("2026-12-28", { description: " city  WATER" })])).toHaveLength(1);
  });

  it("leaves out money in", () => {
    const twice = (changes: Partial<PastPayment>) => [paid("2026-11-28", changes), paid("2026-12-28", changes)];
    expect(find(twice({ direction: "in" }))).toEqual([]);
  });

  it("isn't confused by the same payment typed twice in a day", () => {
    expect(find([paid("2026-11-28"), paid("2026-12-28"), paid("2026-12-28")])).toMatchObject([{ timesSeen: 2 }]);
  });

  it("still shows a late bill, but not one that has stopped", () => {
    const payments = [paid("2026-09-28"), paid("2026-10-28")];
    expect(find(payments, [], "2026-12-27")).toMatchObject([{ dueOn: "2026-11-28" }]);
    expect(find(payments, [], "2026-12-28")).toEqual([]);
  });

  it("knows a bill paid Jan 31 and Feb 28 is due on the 31st", () => {
    expect(find([paid("2026-01-31"), paid("2026-02-28")], [], "2026-03-01")).toMatchObject([{ dueOn: "2026-03-31", dueDay: 31 }]);
  });

  it("is only sample when every payment is", () => {
    expect(find([paid("2026-11-28", { isSample: true }), paid("2026-12-28")])[0].isSample).toBe(false);
  });
});

const rent: MatchableBill = {
  id: "b1", name: "Home", amountCents: 90_000, dueOn: "2027-02-28", repeats: "monthly",
  dueDay: 31, foundName: "Maple Court", isPaid: true, lastPaidOn: "2027-02-27",
};

describe("a bill's usual day and entry name", () => {
  it("goes back to the 31st after February", () => {
    expect(nextUnpaidDate(rent)).toBe("2027-03-31");
    expect(repeatDate("2027-02-28", "monthly", 1)).toBe("2027-03-28");
    expect(repeatDate("2027-02-28", "yearly", 1, 29)).toBe("2028-02-29");
  });

  it("uses that day in the safe-to-spend math", () => {
    const result = calculateSafeToSpend({
      today: "2027-02-28",
      setup: {
        balanceCents: 500_000, balanceAsOf: "2027-02-28", balanceSetAt: null, nextPayday: "2027-03-30",
        payFrequency: "monthly", savingsCents: 0, isSample: false,
      },
      transactions: [],
      bills: [{ ...rent, isConfirmed: true, isDismissed: false }],
      subscriptions: [],
    });
    expect(result).toMatchObject({ steps: { charges: [] } });
  });

  it("matches entries under either name after a rename", () => {
    const pay = (description: string) => ({ description, direction: "out" as const, happenedOn: "2027-02-27" });
    expect(isPaymentFor(pay("maple court"), rent)).toBe(true);
    expect(isPaymentFor(pay("Home"), rent)).toBe(true);
    expect(matchBill(pay("Maple"), [rent])).toBeNull();
  });
});

describe("describing when it's due", () => {
  const say = (dueOn: string, isPaid = false) => describeDue({ dueOn, repeats: "monthly", dueDay: null, isPaid }, TODAY);
  it("uses plain words", () => {
    expect(say(TODAY)).toBe("Due today");
    expect(say("2026-12-21")).toBe("Was due Mon, Dec 21");
    expect(say("2027-01-04")).toBe("Due Mon, Jan 4, 2027");
    expect(say("2026-12-29", true)).toBe("Paid. Next due Fri, Jan 29, 2027");
  });
});

describe("checking the form", () => {
  const good = { name: " City  Water ", amount: "$30", repeats: "monthly", dueOn: "2027-01-05" };
  const errors = (changes: Partial<typeof good>, savedDate?: string) => {
    const result = checkBill({ ...good, ...changes }, TODAY, savedDate);
    return result.ok ? {} : result.errors;
  };

  it("tidies a good one", () => {
    expect(checkBill(good, TODAY)).toEqual({
      ok: true,
      checked: { name: "City Water", amountCents: 3_000, repeats: "monthly", dueOn: "2027-01-05" },
    });
  });

  it("says what to fix", () => {
    expect(errors({ name: " ", amount: "", repeats: "daily", dueOn: "" })).toEqual({
      name: "Type the bill's name, like Rent.",
      amount: "Type an amount, like 45.00.",
      repeats: "Pick how often it repeats.",
      dueOn: "Pick the next day it's due.",
    });
    expect(errors({ amount: "0" }).amount).toMatch(/above 0/);
    expect(errors({ amount: "-5" }).amount).toMatch(/above 0/);
    expect(errors({ name: "x".repeat(101) }).name).toMatch(/100 letters/);
    expect(errors({ dueOn: "2027-02-30" }).dueOn).toMatch(/doesn't look right/);
    expect(errors({ dueOn: addDays(TODAY, 367) }).dueOn).toMatch(/within the next year/);
    expect(errors({ repeats: "toString" }).repeats).toBeDefined();
  });

  it("allows one missed date, not more, unless it's already saved", () => {
    expect(errors({ dueOn: "2026-12-01" })).toEqual({});
    expect(errors({ dueOn: "2026-11-30" }).dueOn).toMatch(/a while ago/);
    expect(errors({ dueOn: "2026-12-20", repeats: "weekly" }).dueOn).toMatch(/a while ago/);
    expect(errors({ dueOn: "2026-10-01" }, "2026-10-01")).toEqual({});
  });
});
