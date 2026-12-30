import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  changeCategory,
  deleteTransactionAction,
  saveTransaction,
  type TransactionFormState,
} from "@/app/actions/transactions";
import { listTransactions } from "@/lib/transactions/store";
import { callsTo, fakeSupabase, type FakeCall } from "./helpers/fake-supabase";

vi.mock("@/lib/supabase/server", async () => {
  const { fakeSupabase: fake } = await import("./helpers/fake-supabase");
  return { createClient: async () => fake.client };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
}));

const USER = { id: "11111111-1111-1111-1111-111111111111", email: "alex.test@example.com" };
const ENTRY_ID = "22222222-2222-2222-2222-222222222222";
const TWIN_ID = "33333333-3333-3333-3333-333333333333";

const entryRow = {
  id: ENTRY_ID,
  happened_on: "2026-12-28",
  amount_cents: 4_500,
  description: "Hello Mobile",
  category: "Phone",
  direction: "out",
  is_sample: true,
};
const unpaidBill = {
  id: "b1",
  name: "Hello Mobile",
  amount_cents: 4_500,
  due_on: "2026-12-30",
  repeats: "monthly",
  is_paid: false,
  last_paid_on: null as string | null,
};
const paidBill = { ...unpaidBill, is_paid: true, last_paid_on: "2026-12-28" };

/** What's in the pretend database, and which steps should fail. */
let db: { entry: object | null; sameDay: object[]; bills: object[]; rules: object[] };
let failing: (call: FakeCall) => boolean;

const form = (values: Record<string, string> = {}) => {
  const data = new FormData();
  const all = {
    direction: "out",
    amount: "12.50",
    description: "Pizza Palace",
    category: "Eating out",
    happenedOn: "2026-12-28",
    ...values,
  };
  for (const [name, value] of Object.entries(all)) data.set(name, value);
  return data;
};
/** Runs a save or delete and gives back where it went, or what it said. */
const outcome = async (run: Promise<TransactionFormState>) => {
  try {
    return await run;
  } catch (error) {
    return (error as Error).message;
  }
};
const save = (values?: Record<string, string>) => outcome(saveTransaction({}, form(values)));
const remove = (id = ENTRY_ID) => {
  const data = new FormData();
  data.set("id", id);
  return outcome(deleteTransactionAction({}, data));
};
const went = (note: string) => `REDIRECT /transactions?note=${note}`;
const billChanges = () => callsTo("bills", "update").map((call) => call.args[0]);
const phonePayment = { description: "hello mobile", amount: "45", category: "Phone" };

let quiet: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  fakeSupabase.reset();
  fakeSupabase.signIn(USER);
  db = { entry: entryRow, sameDay: [entryRow], bills: [], rules: [] };
  failing = () => false;
  fakeSupabase.respond((call) => {
    if (failing(call)) return { error: { code: "XX000" } };
    if (call.op !== "select") return undefined;
    if (call.table === "settings") return { data: { time_zone: "America/Chicago", privacy_seen_at: null } };
    if (call.table === "bills") return { data: db.bills };
    if (call.table === "category_rules") return { data: db.rules };
    const isOne = call.filters.some(([, column]) => column === "id");
    return { data: isOne ? db.entry : db.sameDay };
  });
  // 3 am UTC on Dec 29 is still Dec 28 in Chicago.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-29T03:00:00Z"));
  quiet = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  quiet.mockRestore();
});

describe("adding an entry", () => {
  it("saves it as the person's own and refreshes every page", async () => {
    expect(await save()).toBe(went("added"));
    expect(callsTo("transactions", "insert")[0].args[0]).toMatchObject({
      user_id: USER.id,
      happened_on: "2026-12-28",
      amount_cents: 1_250,
      description: "Pizza Palace",
      category: "Eating out",
      direction: "out",
      is_sample: false,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect(callsTo("category_rules", "upsert")).toHaveLength(0);
  });

  it("saves nothing when something needs fixing, using the person's own today", async () => {
    expect(await save({ amount: "", happenedOn: "2026-12-29" })).toEqual({
      fieldErrors: { amount: expect.any(String), happenedOn: expect.any(String) },
    });
    expect(callsTo("transactions")).toHaveLength(0);
  });

  it("gives a kind message if it can't save", async () => {
    failing = (call) => call.table === "transactions" && call.op === "insert";
    expect(await save()).toEqual({ formError: expect.stringContaining("Please try again") });
  });

  it("saves nothing if it can't check the bills", async () => {
    failing = (call) => call.table === "bills";
    expect(await save()).toEqual({ formError: expect.any(String) });
    expect(callsTo("transactions", "insert")).toHaveLength(0);
  });

  it("sends signed-out people to Sign in", async () => {
    fakeSupabase.signIn(null);
    expect(await save()).toBe("REDIRECT /sign-in");
    expect(await remove()).toBe("REDIRECT /sign-in");
    await expect(changeCategory(ENTRY_ID, "Fun")).rejects.toThrow("REDIRECT /sign-in");
    expect(fakeSupabase.calls).toHaveLength(0);
  });
});

describe("remembering a category", () => {
  it("remembers a pick that's different from the suggestion", async () => {
    await save({ category: "Fun" });
    expect(callsTo("category_rules", "upsert")[0].args).toEqual([
      { user_id: USER.id, match_text: "pizza palace", category: "Fun" },
      { onConflict: "user_id,match_text" },
    ]);
  });

  it("doesn't save a fix it already knows", async () => {
    db.rules = [{ match_text: "pizza palace", category: "Fun" }];
    await save({ category: "Fun" });
    expect(callsTo("category_rules", "upsert")).toHaveLength(0);
  });

  it("says so if it couldn't remember", async () => {
    failing = (call) => call.table === "category_rules" && call.op === "upsert";
    expect(await save({ category: "Fun" })).toBe(went("category-not-remembered"));
  });

  it("changes only that one entry from the list, and remembers it", async () => {
    expect(await changeCategory(ENTRY_ID, "Fun")).toBe("saved");
    const [change] = callsTo("transactions", "update");
    expect(change.args[0]).toEqual({ category: "Fun" });
    expect(change.filters).toEqual([["eq", "user_id", USER.id], ["eq", "id", ENTRY_ID]]);
    expect(callsTo("category_rules", "upsert")[0].args[0]).toMatchObject({
      match_text: "hello mobile",
      category: "Fun",
    });
  });

  it("turns down made-up categories and ids", async () => {
    expect(await changeCategory(ENTRY_ID, "Hacked")).toBe("failed");
    expect(await changeCategory("1 or 1=1", "Fun")).toBe("failed");
    expect(fakeSupabase.calls).toHaveLength(0);
  });
});

describe("an entry that looks like an unpaid bill", () => {
  beforeEach(() => (db.bills = [unpaidBill]));

  it("asks first, and saves nothing yet", async () => {
    expect(await save(phonePayment)).toEqual({
      question: {
        key: "pays:b1",
        kind: "pays",
        billName: "Hello Mobile",
        billAmountCents: 4_500,
        dueOn: "2026-12-30",
      },
    });
    expect(callsTo("transactions", "insert")).toHaveLength(0);
  });

  it("marks the bill paid on yes", async () => {
    expect(await save({ ...phonePayment, answerFor: "pays:b1", answer: "yes" })).toBe(went("added-bill-paid"));
    expect(billChanges()).toEqual([{ due_on: "2026-12-30", is_paid: true, last_paid_on: "2026-12-28" }]);
    expect(callsTo("bills", "update")[0].filters).toContainEqual(["eq", "user_id", USER.id]);
  });

  it("only adds the entry on no", async () => {
    expect(await save({ ...phonePayment, answerFor: "pays:b1", answer: "no" })).toBe(went("added"));
    expect(billChanges()).toEqual([]);
  });

  it("still asks after the bill is renamed, by the name in the entries", async () => {
    db.bills = [{ ...unpaidBill, name: "Phone bill", found_name: "Hello Mobile" } as object];
    expect(await save(phonePayment)).toMatchObject({ question: { billName: "Phone bill" } });
  });

  it("asks again if the answer was for another question", async () => {
    expect(await save({ ...phonePayment, answerFor: "pays:other", answer: "yes" })).toHaveProperty("question");
  });

  it("takes the entry back out if the bill can't be marked, so a retry can't double it", async () => {
    failing = (call) => call.table === "bills" && call.op === "update";
    const result = await save({ ...phonePayment, answerFor: "pays:b1", answer: "yes" });
    expect(result).toEqual({ formError: expect.stringContaining("Please try again") });
    const added = callsTo("transactions", "insert")[0].args[0] as { id: string };
    expect(callsTo("transactions", "delete")[0].filters).toContainEqual(["eq", "id", added.id]);
  });
});

describe("an entry for a bill that's already marked paid", () => {
  beforeEach(() => (db.bills = [paidBill]));

  it("asks, and adds nothing if it's the same payment", async () => {
    expect(await save(phonePayment)).toMatchObject({ question: { kind: "already_paid", dueOn: null } });
    expect(await save({ ...phonePayment, answerFor: "already_paid:b1", answer: "yes" })).toBe(went("not-twice"));
    expect(callsTo("transactions", "insert")).toHaveLength(0);
  });

  it("adds it if it's a different payment", async () => {
    expect(await save({ ...phonePayment, answerFor: "already_paid:b1", answer: "no" })).toBe(went("added"));
    expect(billChanges()).toEqual([]);
  });
});

describe("editing an entry", () => {
  const edit = (values: Record<string, string> = {}) =>
    save({ id: ENTRY_ID, description: "Hello Mobile", amount: "45", category: "Phone", ...values });

  it("changes only that entry, and leaves its sample mark alone", async () => {
    expect(await edit({ amount: "50" })).toBe(went("saved"));
    const [change] = callsTo("transactions", "update");
    expect(change.args[0]).toMatchObject({ amount_cents: 5_000 });
    expect(change.args[0]).not.toHaveProperty("is_sample");
    expect(change.filters).toEqual([["eq", "user_id", USER.id], ["eq", "id", ENTRY_ID]]);
    expect(callsTo("transactions", "insert")).toHaveLength(0);
  });

  it("says so if the entry is gone, or isn't theirs", async () => {
    db.entry = null;
    expect(await edit()).toEqual({ formError: expect.stringContaining("couldn't find") });
    expect(callsTo("transactions", "update")).toHaveLength(0);
  });

  it("doesn't ask about a bill for a small fix like the amount", async () => {
    db.bills = [unpaidBill];
    expect(await edit({ amount: "46" })).toBe(went("saved"));
  });

  it("asks when a fixed name now matches a bill", async () => {
    db.bills = [unpaidBill];
    db.entry = { ...entryRow, description: "Helo Mobile" };
    expect(await edit()).toMatchObject({ question: { kind: "pays" } });
    expect(await edit({ answerFor: "pays:b1", answer: "yes" })).toBe(went("saved-bill-paid"));
  });

  it("keeps the bill paid, and moves the day, when the payment's date changes", async () => {
    db.bills = [paidBill];
    expect(await edit({ happenedOn: "2026-12-27" })).toBe(went("saved"));
    expect(billChanges()).toEqual([{ due_on: "2026-12-30", is_paid: true, last_paid_on: "2026-12-27" }]);
  });

  it("marks the bill not paid when the entry becomes something else", async () => {
    db.bills = [paidBill];
    expect(await edit({ description: "Pizza Palace", category: "Eating out" })).toBe(went("saved-bill-unpaid"));
    expect(billChanges()).toEqual([{ is_paid: false, last_paid_on: null }]);
  });

  it("puts the bill back if the entry can't be saved", async () => {
    db.bills = [paidBill];
    failing = (call) => call.table === "transactions" && call.op === "update";
    expect(await edit({ description: "Pizza Palace" })).toEqual({ formError: expect.any(String) });
    expect(billChanges().at(-1)).toEqual({ due_on: "2026-12-30", is_paid: true, last_paid_on: "2026-12-28" });
  });
});

describe("deleting an entry", () => {
  it("deletes only that one, and only if it's theirs", async () => {
    expect(await remove()).toBe(went("deleted"));
    expect(callsTo("transactions", "delete")[0].filters).toEqual([
      ["eq", "user_id", USER.id],
      ["eq", "id", ENTRY_ID],
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("marks the bill it paid as not paid", async () => {
    db.bills = [paidBill];
    expect(await remove()).toBe(went("deleted-bill-unpaid"));
    expect(billChanges()).toEqual([{ is_paid: false, last_paid_on: null }]);
  });

  it("keeps the bill paid if another payment that day is still there", async () => {
    db.bills = [paidBill];
    db.sameDay = [entryRow, { ...entryRow, id: TWIN_ID }];
    expect(await remove()).toBe(went("deleted"));
    expect(billChanges()).toEqual([]);
  });

  it("puts the bill back if the delete fails", async () => {
    db.bills = [paidBill];
    failing = (call) => call.table === "transactions" && call.op === "delete";
    expect(await remove()).toEqual({ formError: expect.stringContaining("Nothing changed") });
    expect(billChanges().at(-1)).toMatchObject({ is_paid: true, last_paid_on: "2026-12-28" });
  });

  it("handles an id that isn't real", async () => {
    expect(await remove("not-an-id")).toEqual({ formError: expect.stringContaining("couldn't find") });
    expect(fakeSupabase.calls).toHaveLength(0);
  });
});

it("lists only the person's own entries, newest first", async () => {
  await listTransactions(fakeSupabase.client as unknown as SupabaseClient, USER.id);
  expect(callsTo("transactions")[0].filters.slice(0, 2)).toEqual([
    ["eq", "user_id", USER.id],
    ["order", "happened_on", { ascending: false }],
  ]);
});

it("never writes names or amounts to the error log", async () => {
  failing = (call) => call.op !== "select";
  await save();
  await remove();
  expect(quiet).toHaveBeenCalled();
  expect(JSON.stringify(quiet.mock.calls)).not.toMatch(/Pizza|Mobile|1250|4500|alex/);
});
