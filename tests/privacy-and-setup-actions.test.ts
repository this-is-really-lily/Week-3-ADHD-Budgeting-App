import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveBalance, savePayday } from "@/app/actions/money-setup";
import { acknowledgePrivacy } from "@/app/actions/privacy";
import { clearSampleDataAction } from "@/app/actions/sample-data";
import { callsTo, fakeSupabase } from "./helpers/fake-supabase";

vi.mock("@/lib/supabase/server", async () => {
  const { fakeSupabase: fake } = await import("./helpers/fake-supabase");
  return { createClient: async () => fake.client };
});

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

// Next.js's redirect() stops the action by throwing; we copy that.
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
}));

const USER = { id: "11111111-1111-1111-1111-111111111111", email: "alex.test@example.com" };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  Object.entries(fields).forEach(([key, value]) => data.set(key, value));
  return data;
}

beforeEach(() => {
  fakeSupabase.reset();
  fakeSupabase.signIn(USER);
  // 3 am UTC on Dec 11 is still Dec 10 in Chicago.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T03:00:00Z"));
  fakeSupabase.respond((call) =>
    call.table === "settings" && call.op === "select"
      ? { data: { time_zone: "America/Chicago", privacy_seen_at: null } }
      : undefined,
  );
});

afterEach(() => vi.useRealTimers());

describe("every action checks who is signed in", () => {
  it.each([
    ["privacy", () => acknowledgePrivacy()],
    ["clear sample data", () => clearSampleDataAction()],
    ["save balance", () => saveBalance({}, form({ balance: "1240" }))],
    ["save payday", () => savePayday({}, form({ nextPayday: "2026-12-20", payFrequency: "weekly" }))],
  ])("%s sends signed-out visitors to Sign in, without touching data", async (_name, run) => {
    fakeSupabase.signIn(null);

    await expect(run()).rejects.toThrow(/^REDIRECT \/sign-in$/);
    expect(fakeSupabase.calls.filter((call) => call.op !== "select")).toHaveLength(0);
  });
});

describe("privacy screen: Got it", () => {
  it("saves when it was first seen, then goes Home", async () => {
    await expect(acknowledgePrivacy()).rejects.toThrow(/^REDIRECT \/$/);

    const [update] = callsTo("settings", "update");
    expect(update.args[0]).toEqual({ privacy_seen_at: "2026-12-11T03:00:00.000Z" });
    expect(update.filters).toContainEqual(["eq", "user_id", USER.id]);
    // Only the first time counts: a later visit never changes the date.
    expect(update.filters).toContainEqual(["is", "privacy_seen_at", null]);
  });

  it("still goes Home if saving fails; the screen just shows again next time", async () => {
    fakeSupabase.respond((call) => (call.op === "update" ? { error: { code: "500" } } : undefined));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(acknowledgePrivacy()).rejects.toThrow(/^REDIRECT \/$/);
    quiet.mockRestore();
  });
});

describe("clear sample data", () => {
  it("deletes only sample rows, then starts Set up your money", async () => {
    await expect(clearSampleDataAction()).rejects.toThrow(/^REDIRECT \/set-up\/balance$/);

    const deletes = fakeSupabase.calls.filter((call) => call.op === "delete");
    expect(deletes).toHaveLength(5);
    expect(deletes.every((call) => call.filters.some((f) => f[1] === "is_sample" && f[2] === true))).toBe(true);
  });

  it("says kindly when it couldn't, and stays on the screen", async () => {
    fakeSupabase.respond((call) => (call.op === "delete" ? { error: { code: "500" } } : undefined));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await clearSampleDataAction();
    expect(result.formError).toMatch(/couldn't clear all the sample data/);
    quiet.mockRestore();
  });
});

describe("set up your money: balance", () => {
  it("refuses an amount it can't read, keeps what was typed, and saves nothing", async () => {
    const result = await saveBalance({}, form({ balance: "twelve" }));

    expect(result.fieldErrors?.balance).toBe("Type a dollar amount, like 1240 or 1,240.50.");
    expect(result.values?.balance).toBe("twelve");
    expect(callsTo("money_setup")).toHaveLength(0);
  });

  it("saves the amount in cents, dated today in the person's time zone", async () => {
    await expect(saveBalance({}, form({ balance: "$1,240.50" }))).rejects.toThrow(
      /^REDIRECT \/set-up\/payday$/,
    );

    const [upsert] = callsTo("money_setup", "upsert");
    expect(upsert.args).toEqual([
      {
        user_id: USER.id,
        balance_today_cents: 124050,
        balance_as_of: "2026-12-10",
        balance_set_at: "2026-12-11T03:00:00.000Z",
        is_sample: false,
      },
      { onConflict: "user_id" },
    ]);
  });

  it("goes straight Home when payday is already known (updating after a payday)", async () => {
    fakeSupabase.respond((call) =>
      call.table === "money_setup" && call.op === "select"
        ? { data: { next_payday: "2026-12-04", pay_frequency: "weekly" } }
        : undefined,
    );
    await expect(saveBalance({}, form({ balance: "900" }))).rejects.toThrow(/^REDIRECT \/$/);
  });

  it("accepts a balance below zero", async () => {
    await expect(saveBalance({}, form({ balance: "-35" }))).rejects.toThrow(/REDIRECT/);
    expect((callsTo("money_setup", "upsert")[0].args[0] as { balance_today_cents: number }).balance_today_cents).toBe(-3500);
  });

  it("shows a kind retry message if saving fails", async () => {
    fakeSupabase.respond((call) =>
      call.op === "upsert" ? { error: { code: "500" } } : call.op === "select" ? { data: { time_zone: "UTC" } } : undefined,
    );
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await saveBalance({}, form({ balance: "100" }));
    expect(result.formError).toBe("We couldn't save that just now. Please try again.");
    quiet.mockRestore();
  });
});

describe("set up your money: payday", () => {
  it("asks for both answers, and saves nothing", async () => {
    const result = await savePayday({}, form({ nextPayday: "", payFrequency: "" }));

    expect(result.fieldErrors).toEqual({
      nextPayday: "Please pick your next payday, or tap Skip for now.",
      payFrequency: "Pick how often payday comes.",
    });
    expect(callsTo("money_setup")).toHaveLength(0);
  });

  it("uses the person's today: Dec 10 is fine in Chicago, Dec 9 isn't", async () => {
    const past = await savePayday({}, form({ nextPayday: "2026-12-09", payFrequency: "weekly" }));
    expect(past.fieldErrors?.nextPayday).toMatch(/Pick today or a day after/);

    await expect(
      savePayday({}, form({ nextPayday: "2026-12-10", payFrequency: "weekly" })),
    ).rejects.toThrow(/^REDIRECT \/$/);
  });

  it("refuses a made-up pay schedule", async () => {
    const result = await savePayday({}, form({ nextPayday: "2026-12-20", payFrequency: "daily" }));
    expect(result.fieldErrors?.payFrequency).toBe("Pick how often payday comes.");
  });

  it("saves the payday and schedule, then goes Home", async () => {
    await expect(
      savePayday({}, form({ nextPayday: "2026-12-20", payFrequency: "every_2_weeks" })),
    ).rejects.toThrow(/^REDIRECT \/$/);

    const [upsert] = callsTo("money_setup", "upsert");
    expect(upsert.args[0]).toEqual({
      user_id: USER.id,
      next_payday: "2026-12-20",
      pay_frequency: "every_2_weeks",
      is_sample: false,
    });
  });
});
