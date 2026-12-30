import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  confirmFoundBill,
  dismissFoundBill,
  removeBill,
  saveBill,
  undoNotABill,
  type BillFormState,
} from "@/app/actions/bills";
import { loadBillsAndFound } from "@/lib/bills/store";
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
const BILL_ID = "22222222-2222-2222-2222-222222222222";
const NEWEST = "33333333-3333-3333-3333-333333333333";

const water = (id: string, happened_on: string) => ({
  id, happened_on, amount_cents: 3_000, description: "City Water", category: "Utilities", direction: "out", is_sample: false,
});
const phone = {
  id: BILL_ID, name: "Hello Mobile", amount_cents: 4_500, due_on: "2026-12-28", repeats: "monthly", due_day: 28,
  found_name: null as string | null, is_paid: true, last_paid_on: "2026-12-27", is_confirmed: true,
  is_added_by_hand: true, is_dismissed: false, is_sample: false,
};

let db: { bills: (typeof phone)[]; entries: object[]; subscriptions: object[] };
let failing: (call: FakeCall) => boolean;

type Action = (previous: BillFormState, formData: FormData) => Promise<BillFormState>;
const run = async (action: Action, values: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  try {
    return await action({}, data);
  } catch (error) {
    return (error as Error).message;
  }
};
const typed = { name: "Rent", amount: "900", repeats: "monthly", dueOn: "2027-01-01" };
const phoneAsTyped = { id: BILL_ID, name: "Hello Mobile", amount: "45", repeats: "monthly", dueOn: "2027-01-28" };
const inserted = () => callsTo("bills", "insert")[0]?.args[0];
const updated = () => callsTo("bills", "update")[0]?.args[0];
const ownRow = [["eq", "user_id", USER.id], ["eq", "id", BILL_ID]];

let quiet: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  fakeSupabase.reset();
  fakeSupabase.signIn(USER);
  db = { bills: [phone], entries: [water(NEWEST, "2026-12-20"), water("w1", "2026-11-20")], subscriptions: [] };
  failing = () => false;
  fakeSupabase.respond((call) => {
    if (failing(call)) return { error: { code: "XX000" } };
    if (call.op !== "select") return undefined;
    if (call.table === "settings") return { data: { time_zone: "UTC" } };
    if (call.table === "transactions") return { data: db.entries };
    if (call.table === "subscriptions") return { data: db.subscriptions };
    const isOne = call.filters.some(([, column]) => column === "id");
    return { data: isOne ? (db.bills[0] ?? null) : db.bills };
  });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-30T12:00:00Z"));
  quiet = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  quiet.mockRestore();
});

describe("adding a bill by hand", () => {
  it("saves it as theirs, confirmed, with its usual day", async () => {
    expect(await run(saveBill, typed)).toMatch(/^REDIRECT \/bills\?note=added&bill=/);
    expect(inserted()).toMatchObject({
      user_id: USER.id, name: "Rent", amount_cents: 90_000, due_on: "2027-01-01", due_day: 1, repeats: "monthly",
      is_confirmed: true, is_added_by_hand: true, is_paid: false, is_sample: false, is_dismissed: false,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("asks for another name when a bill already uses it, under either name", async () => {
    db.bills = [{ ...phone, found_name: "HM Wireless" }];
    for (const name of ["hello  MOBILE", "hm wireless"]) {
      expect(await run(saveBill, { ...typed, name })).toMatchObject({ fieldErrors: { name: expect.stringMatching(/already have this one as "Hello Mobile\."/) } });
    }
    expect(inserted()).toBeUndefined();
  });

  it("keeps what was typed when something fails", async () => {
    failing = (call) => call.op === "insert";
    expect(await run(saveBill, typed)).toEqual({ formError: expect.stringMatching(/still here/) });
    failing = (call) => call.table === "transactions";
    expect(await run(saveBill, typed)).toEqual({ formError: expect.stringMatching(/still here/) });
  });
});

describe("loading the lists", () => {
  it("shows confirmed bills only, and reads only the person's rows", async () => {
    db.bills = [phone, { ...phone, id: "d", name: "City Water", is_dismissed: true }, { ...phone, id: "u", is_confirmed: false }];
    const loaded = await loadBillsAndFound(fakeSupabase.client as unknown as SupabaseClient, USER.id, "2026-12-30");
    expect(loaded?.bills.map((bill) => bill.id)).toEqual([BILL_ID]);
    // City Water was dismissed, so it isn't found again.
    expect(loaded?.found).toEqual([]);
    for (const call of fakeSupabase.calls) expect(call.filters).toContainEqual(["eq", "user_id", USER.id]);
  });
});

describe("answering a found bill", () => {
  it("confirms it from the entries, not from what the browser sends", async () => {
    expect(await run(confirmFoundBill, { from: NEWEST, amount: "1" })).toMatch(/note=confirmed&bill=/);
    expect(inserted()).toMatchObject({
      user_id: USER.id, name: "City Water", found_name: "City Water", amount_cents: 3_000, is_confirmed: true,
      is_added_by_hand: false, is_dismissed: false, is_paid: true, due_on: "2026-12-20", last_paid_on: "2026-12-20", due_day: 20,
    });
  });

  it("remembers 'Not a bill'", async () => {
    expect(await run(dismissFoundBill, { from: NEWEST })).toMatch(/note=not-a-bill&bill=/);
    expect(inserted()).toMatchObject({ is_dismissed: true, is_confirmed: false, found_name: "City Water" });
  });

  it("doesn't add it twice, or when it's a known subscription", async () => {
    db.bills = [{ ...phone, name: "Water", found_name: "City Water" }];
    expect(await run(confirmFoundBill, { from: NEWEST })).toBe("REDIRECT /bills?note=already");
    db = { ...db, bills: [], subscriptions: [{ name: "City Water" }] };
    expect(await run(dismissFoundBill, { from: NEWEST })).toBe("REDIRECT /bills?note=already");
    expect(inserted()).toBeUndefined();
  });

  it("saves changes made first, and starts fresh from a changed date", async () => {
    const edited = { from: NEWEST, name: "Water", amount: "32", repeats: "monthly", dueOn: "2027-01-22" };
    expect(await run(saveBill, edited)).toMatch(/note=confirmed/);
    expect(inserted()).toMatchObject({
      name: "Water", found_name: "City Water", amount_cents: 3_200, due_on: "2027-01-22", due_day: 22, is_paid: false,
      is_added_by_hand: false,
    });
  });

  it("says so if saving fails", async () => {
    failing = (call) => call.op === "insert";
    expect(await run(confirmFoundBill, { from: NEWEST })).toEqual({ formError: expect.stringMatching(/try again/) });
    expect(await run(dismissFoundBill, { from: NEWEST })).toEqual({ formError: expect.stringMatching(/try again/) });
  });
});

describe("editing a bill", () => {
  it("keeps a paid bill paid when only the name or amount changes", async () => {
    expect(await run(saveBill, { ...phoneAsTyped, name: "Phone", amount: "50" })).toMatch(/note=saved/);
    expect(updated()).toEqual({ name: "Phone", amount_cents: 5_000, found_name: "Hello Mobile" });
    expect(callsTo("bills", "update")[0].filters).toEqual(ownRow);
  });

  it("uses a changed date as the next one to pay", async () => {
    await run(saveBill, { ...phoneAsTyped, dueOn: "2027-01-31" });
    expect(updated()).toMatchObject({ due_on: "2027-01-31", due_day: 31, is_paid: false });
  });

  it("can't reach a bill that isn't theirs", async () => {
    db.bills = [];
    expect(await run(saveBill, phoneAsTyped)).toEqual({ formError: expect.stringMatching(/couldn't find/) });
    expect(updated()).toBeUndefined();
  });
});

describe("removing a bill", () => {
  it("deletes one added by hand", async () => {
    expect(await run(removeBill, { id: BILL_ID })).toBe("REDIRECT /bills?note=deleted");
    expect(callsTo("bills", "delete")[0].filters).toEqual(ownRow);
  });

  it("dismisses a found one, and can undo that", async () => {
    db.bills = [{ ...phone, is_added_by_hand: false }];
    expect(await run(removeBill, { id: BILL_ID })).toBe(`REDIRECT /bills?note=not-a-bill&bill=${BILL_ID}`);
    expect(updated()).toEqual({ is_dismissed: true });
    expect(callsTo("bills", "delete")).toEqual([]);

    fakeSupabase.calls.length = 0;
    db.bills = [{ ...phone, is_added_by_hand: false, is_dismissed: true }];
    expect(await run(undoNotABill, { id: BILL_ID })).toBe("REDIRECT /bills?note=undone");
    expect(updated()).toEqual({ is_dismissed: false });
  });

  it("undoes a never-confirmed one by letting the app find it again", async () => {
    db.bills = [{ ...phone, is_added_by_hand: false, is_dismissed: true, is_confirmed: false }];
    expect(await run(undoNotABill, { id: BILL_ID })).toBe("REDIRECT /bills?note=undone");
    expect(callsTo("bills", "delete")[0].filters).toEqual(ownRow);
  });

  it("never lets Undo touch a bill that wasn't dismissed", async () => {
    await run(undoNotABill, { id: BILL_ID });
    expect(callsTo("bills", "delete")).toEqual([]);
    expect(callsTo("bills", "update")).toEqual([]);
  });

  it("handles a made-up id and a failure kindly", async () => {
    expect(await run(removeBill, { id: "nope" })).toEqual({ formError: expect.stringMatching(/couldn't find/) });
    failing = (call) => call.op === "delete";
    expect(await run(removeBill, { id: BILL_ID })).toEqual({ formError: expect.stringMatching(/Nothing changed/) });
    expect(JSON.stringify(quiet.mock.calls)).not.toMatch(/Hello Mobile|4500/);
  });
});
