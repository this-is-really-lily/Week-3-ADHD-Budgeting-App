import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveSafeToSpendView, saveSavings } from "@/app/actions/safe-to-spend";
import { loadSafeToSpend } from "@/lib/safe-to-spend/load";
import { callsTo, fakeSupabase } from "./helpers/fake-supabase";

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
const client = fakeSupabase.client as unknown as SupabaseClient;

const savings = (value: string) => {
  const data = new FormData();
  data.set("savings", value);
  return saveSavings({}, data);
};

type Tables = Record<string, unknown>;
const TABLES: Tables = {
  settings: { time_zone: "America/Chicago", safe_to_spend_view: "until_payday" },
  money_setup: {
    balance_today_cents: 100_000,
    balance_as_of: "2026-12-10",
    balance_set_at: "2026-12-10T18:00:00Z",
    next_payday: "2026-12-20",
    pay_frequency: "weekly",
    savings_per_period_cents: 5_000,
    is_sample: true,
  },
  transactions: [],
  bills: [],
  subscriptions: [],
};
const saved = (tables: Tables = {}) =>
  fakeSupabase.respond((call) =>
    call.op === "select" ? { data: { ...TABLES, ...tables }[call.table] } : undefined,
  );

let quiet: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  fakeSupabase.reset();
  fakeSupabase.signIn(USER);
  // 3 am UTC on Dec 11 is still Dec 10 in Chicago.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T03:00:00Z"));
  quiet = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  quiet.mockRestore();
});

describe("loading the number", () => {
  it("uses the person's own time zone, view, and savings", async () => {
    saved();
    expect(await loadSafeToSpend(client, USER.id)).toMatchObject({
      today: "2026-12-10",
      view: "until_payday",
      savingsCents: 5_000,
      isSample: true,
      result: { status: "ready", untilPaydayCents: 95_000, perDayCents: 9_500 },
    });
  });

  it("only ever asks for the person's own rows", async () => {
    saved();
    await loadSafeToSpend(client, USER.id);
    expect(fakeSupabase.calls).toHaveLength(5);
    for (const call of fakeSupabase.calls) {
      expect(call.filters).toContainEqual(["eq", "user_id", USER.id]);
    }
  });

  it("is worked out fresh each time, so a new entry changes it", async () => {
    saved();
    const before = await loadSafeToSpend(client, USER.id);
    saved({
      transactions: [
        {
          happened_on: "2026-12-10",
          added_at: "2026-12-10T20:00:00Z",
          amount_cents: 2_000,
          description: "Corner Café",
          direction: "out",
        },
      ],
      bills: [
        {
          name: "Hello Mobile",
          amount_cents: 4_500,
          due_on: "2026-12-12",
          repeats: "monthly",
          is_confirmed: true,
          is_paid: false,
          is_dismissed: false,
        },
      ],
      subscriptions: [
        {
          name: "Streamflix",
          amount_cents: 1_500,
          next_charge_on: "2026-12-13",
          charges_every: "monthly",
          is_dismissed: false,
        },
      ],
    });
    const after = await loadSafeToSpend(client, USER.id);
    expect(before?.result).toMatchObject({ untilPaydayCents: 95_000 });
    expect(after?.result).toMatchObject({ untilPaydayCents: 87_000 });
  });

  it("uses a bill's saved usual day", async () => {
    const paidOn = { due_on: "2026-11-30", repeats: "monthly", is_confirmed: true, is_paid: true, is_dismissed: false };
    const setup = { ...(TABLES.money_setup as object), next_payday: "2026-12-31", pay_frequency: "monthly" };
    const load = async (due_day: number | null) => {
      saved({ money_setup: setup, bills: [{ name: "Rent", amount_cents: 1_000, ...paidOn, due_day }] });
      return (await loadSafeToSpend(client, USER.id))?.result;
    };
    // The 31st is payday itself, so only the 30th comes out before it.
    expect(await load(31)).toMatchObject({ untilPaydayCents: 95_000 });
    expect(await load(null)).toMatchObject({ untilPaydayCents: 94_000 });
  });

  it("isn't sure when nothing is set up yet", async () => {
    saved({ money_setup: null });
    expect((await loadSafeToSpend(client, USER.id))?.result).toEqual({
      status: "unsure",
      reason: "no_balance",
    });
  });

  it.each(["settings", "money_setup", "transactions", "bills", "subscriptions"])(
    "gives no number, not a wrong one, when %s can't be read",
    async (table) => {
      fakeSupabase.respond((call) =>
        call.table === table ? { error: { code: "500" } } : { data: TABLES[call.table] },
      );
      expect(await loadSafeToSpend(client, USER.id)).toBeNull();
      expect(quiet).toHaveBeenCalledWith("Could not work out safe-to-spend.", { code: "500" });
    },
  );

  it("gives no number when there may be more rows than it was sent", async () => {
    saved({ transactions: Array.from({ length: 1000 }, () => ({})) });
    expect(await loadSafeToSpend(client, USER.id)).toBeNull();
  });
});

describe("saving the view", () => {
  it("saves the choice for this person only", async () => {
    expect(await saveSafeToSpendView("until_payday")).toBe(true);
    const [update] = callsTo("settings", "update");
    expect(update.args[0]).toEqual({ safe_to_spend_view: "until_payday" });
    expect(update.filters).toContainEqual(["eq", "user_id", USER.id]);
  });

  it("refuses anything that isn't one of the two views", async () => {
    expect(await saveSafeToSpendView("per_year")).toBe(false);
    expect(fakeSupabase.calls).toHaveLength(0);
  });

  it("says so when saving fails", async () => {
    fakeSupabase.respond(() => ({ error: { code: "500" } }));
    expect(await saveSafeToSpendView("per_day")).toBe(false);
  });
});

describe("saving savings", () => {
  it("saves cents, keeps the sample mark as it was, and refreshes every page", async () => {
    expect((await savings("75.50")).savedMessage).toBe("Saved. Your number is up to date.");
    expect(callsTo("money_setup", "upsert")[0].args).toEqual([
      { user_id: USER.id, savings_per_period_cents: 7_550 },
      { onConflict: "user_id" },
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("accepts 0", async () => {
    expect((await savings("0")).savedMessage).toBeDefined();
  });

  it.each([
    ["", "Type an amount. Use 0 if you're not saving right now."],
    ["lots", "Type a dollar amount, like 1240 or 1,240.50."],
    ["-5", "Type 0 or more."],
  ])("refuses %j and saves nothing", async (typed, message) => {
    const result = await savings(typed);
    expect(result.fieldErrors?.savings).toBe(message);
    expect(result.values?.savings).toBe(typed);
    expect(fakeSupabase.calls).toHaveLength(0);
  });

  it("shows a kind retry message when saving fails", async () => {
    fakeSupabase.respond(() => ({ error: { code: "500" } }));
    expect((await savings("10")).formError).toMatch(/Please try again/);
  });
});

it("both actions send signed-out visitors to Sign in, without touching data", async () => {
  fakeSupabase.signIn(null);
  await expect(saveSafeToSpendView("per_day")).rejects.toThrow(/^REDIRECT \/sign-in$/);
  await expect(savings("10")).rejects.toThrow(/^REDIRECT \/sign-in$/);
  expect(fakeSupabase.calls).toHaveLength(0);
});
