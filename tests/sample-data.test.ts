import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/dates";
import { buildSampleData } from "@/lib/sample-data/build";
import { describeSampleCounts } from "@/lib/sample-data/describe";
import {
  SAMPLE_TABLES,
  clearSampleData,
  countSampleRows,
  seedSampleData,
} from "@/lib/sample-data/store";
import { callsTo, fakeSupabase } from "./helpers/fake-supabase";

const TODAY = "2026-12-11";
const USER_ID = "11111111-1111-1111-1111-111111111111";
const data = buildSampleData(TODAY);
const client = fakeSupabase.client as unknown as SupabaseClient;

const allRows = [
  data.moneySetup,
  ...data.transactions,
  ...data.bills,
  ...data.subscriptions,
  ...data.wishlistItems,
];

beforeEach(() => fakeSupabase.reset());

describe("the sample data itself", () => {
  it("marks every single row as sample", () => {
    expect(allRows.length).toBe(21);
    expect(allRows.every((row) => row.is_sample === true)).toBe(true);
  });

  it("counts its dates from the person's today", () => {
    expect(data.moneySetup.balance_as_of).toBe(TODAY);
    expect(data.moneySetup.next_payday).toBe(addDays(TODAY, 9));
    expect(buildSampleData("2027-03-01").moneySetup.next_payday).toBe("2027-03-10");
  });

  it("only has past transactions, so the typed balance stays the starting point", () => {
    expect(data.transactions.every((t) => t.happened_on < TODAY)).toBe(true);
  });

  it("fits the database rules for every row", () => {
    const amounts = [
      ...data.transactions.map((t) => t.amount_cents),
      ...data.bills.map((b) => b.amount_cents),
      ...data.subscriptions.map((s) => s.amount_cents),
      ...data.wishlistItems.map((w) => w.price_cents),
    ];
    expect(amounts.every((amount) => Number.isInteger(amount) && amount > 0)).toBe(true);

    for (const t of data.transactions) {
      expect(t.description.length).toBeGreaterThan(0);
      expect(t.description.length).toBeLessThanOrEqual(200);
      expect(t.category.length).toBeLessThanOrEqual(50);
      expect(["in", "out"]).toContain(t.direction);
    }
    for (const item of [...data.bills, ...data.subscriptions, ...data.wishlistItems]) {
      expect(item.name.length).toBeLessThanOrEqual(100);
    }
    for (const b of data.bills) expect(["weekly", "every_2_weeks", "monthly", "yearly"]).toContain(b.repeats);
    for (const s of data.subscriptions) {
      expect(["weekly", "every_2_weeks", "monthly", "yearly"]).toContain(s.charges_every);
      expect(s.cancel_note.length).toBeLessThanOrEqual(1000);
    }
    for (const w of data.wishlistItems) expect([1, 3, 7]).toContain(w.waiting_days);
  });

  it("has something for the 'Due soon' list to show", () => {
    const soon = addDays(TODAY, 3);
    expect(data.bills.some((b) => b.due_on <= soon)).toBe(true);
    expect(data.subscriptions.some((s) => s.trial_ends_on !== null && s.trial_ends_on <= soon)).toBe(true);
    const [headphones] = data.wishlistItems;
    expect(addDays(headphones.added_on, headphones.waiting_days) <= TODAY).toBe(true);
  });

  it("has repeating payments for bill and subscription finding to work with", () => {
    const streamflix = data.transactions.filter((t) => t.description === "Streamflix");
    expect(streamflix).toHaveLength(2);
  });
});

describe("saving sample data", () => {
  it("saves every table, with the person's ID on every row", async () => {
    await expect(seedSampleData(client, USER_ID, TODAY)).resolves.toBe(true);

    const inserts = fakeSupabase.calls.filter((call) => call.op === "insert");
    expect(inserts.map((call) => call.table)).toEqual([...SAMPLE_TABLES]);
    const rows = inserts.flatMap((call) => call.args[0] as { user_id: string; is_sample: boolean }[]);
    expect(rows).toHaveLength(21);
    expect(rows.every((row) => row.user_id === USER_ID && row.is_sample)).toBe(true);
    // The exact time, so transactions added later the same day are counted.
    expect(rows[0]).toHaveProperty("balance_set_at", expect.any(String));
  });

  it("removes the half-saved rows if one part fails, so nobody gets half the data", async () => {
    fakeSupabase.respond((call) =>
      call.table === "bills" && call.op === "insert" ? { error: { code: "23514" } } : undefined,
    );
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(seedSampleData(client, USER_ID, TODAY)).resolves.toBe(false);

    expect(callsTo("subscriptions", "insert")).toHaveLength(0);
    expect(fakeSupabase.calls.filter((call) => call.op === "delete")).toHaveLength(5);
    expect(quiet).toHaveBeenCalledWith("Could not save sample data.", { table: "bills", code: "23514" });
    quiet.mockRestore();
  });
});

describe("clearing sample data", () => {
  it("deletes only the person's sample rows, in every sample table", async () => {
    await expect(clearSampleData(client, USER_ID)).resolves.toBe(true);

    const deletes = fakeSupabase.calls.filter((call) => call.op === "delete");
    expect(deletes.map((call) => call.table)).toEqual([...SAMPLE_TABLES]);
    for (const call of deletes) {
      expect(call.filters).toContainEqual(["eq", "user_id", USER_ID]);
      expect(call.filters).toContainEqual(["eq", "is_sample", true]);
    }
    // The person's own category fixes are never touched.
    expect(callsTo("category_rules")).toHaveLength(0);
  });

  it("reports when a table couldn't be cleared", async () => {
    fakeSupabase.respond((call) => (call.table === "bills" ? { error: { code: "500" } } : undefined));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(clearSampleData(client, USER_ID)).resolves.toBe(false);
    quiet.mockRestore();
  });
});

describe("counting sample data", () => {
  it("counts the sample rows in each table", async () => {
    const counts: Record<string, number> = {
      money_setup: 1,
      transactions: 13,
      bills: 3,
      subscriptions: 3,
      wishlist_items: 1,
    };
    fakeSupabase.respond((call) => ({ count: counts[call.table] }));

    await expect(countSampleRows(client, USER_ID)).resolves.toEqual({
      transactions: 13,
      bills: 3,
      subscriptions: 3,
      wishlistItems: 1,
      total: 21,
    });
    expect(fakeSupabase.calls.every((call) => call.filters.some((f) => f[1] === "is_sample"))).toBe(true);
  });

  it("says 'don't know' instead of guessing when it can't check", async () => {
    fakeSupabase.respond(() => ({ error: { code: "500" }, count: null }));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(countSampleRows(client, USER_ID)).resolves.toBeNull();
    quiet.mockRestore();
  });
});

describe("describing the sample data in plain words", () => {
  it("lists what's there", () => {
    expect(
      describeSampleCounts({ transactions: 13, bills: 3, subscriptions: 3, wishlistItems: 1, total: 21 }),
    ).toBe(
      "The sample has 13 transactions, 3 bills, 3 subscriptions, and 1 wishlist item, so you can try every screen.",
    );
  });

  it("leaves out empty kinds and handles a single kind", () => {
    expect(
      describeSampleCounts({ transactions: 1, bills: 0, subscriptions: 0, wishlistItems: 0, total: 1 }),
    ).toBe("The sample has 1 transaction, so you can try every screen.");
  });
});
