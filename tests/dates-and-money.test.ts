import { describe, expect, it } from "vitest";
import { addDays, isIsoDate, todayIn } from "@/lib/dates";
import { MONEY_MESSAGES, parseDollarsToCents } from "@/lib/money/parse";
import { checkNextPayday, isPayFrequency } from "@/lib/money/setup-validation";

describe("today, in the person's time zone", () => {
  // 3 am in London on Dec 11 is still Dec 10 in Chicago.
  const moment = new Date("2026-12-11T03:00:00Z");

  it.each([
    ["UTC", "2026-12-11"],
    ["America/Chicago", "2026-12-10"],
    ["Asia/Tokyo", "2026-12-11"],
  ])("in %s it's %s", (timeZone, expected) => {
    expect(todayIn(timeZone, moment)).toBe(expected);
  });

  it("falls back to UTC for an unknown time zone instead of breaking", () => {
    expect(todayIn("Not/AZone", moment)).toBe("2026-12-11");
  });
});

describe("moving dates", () => {
  it.each([
    ["2026-12-11", 9, "2026-12-20"],
    ["2026-12-30", 3, "2027-01-02"],
    ["2026-03-01", -1, "2026-02-28"],
    ["2028-03-01", -1, "2028-02-29"],
  ])("%s plus %i days is %s", (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });

  it("knows real dates from fake ones", () => {
    expect(isIsoDate("2026-12-11")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("12/11/2026")).toBe(false);
  });
});

describe("reading a typed dollar amount", () => {
  it.each([
    ["1240", 124000],
    ["$1,240.50", 124050],
    [" 1240.5 ", 124050],
    ["0.07", 7],
    ["-20", -2000],
    ["−20", -2000],
    ["$-35.10", -3510],
    ["-0", 0],
  ])("reads %s as %i cents", (typed, cents) => {
    expect(parseDollarsToCents(typed)).toEqual({ ok: true, cents });
  });

  it.each([
    ["", MONEY_MESSAGES.empty],
    [null, MONEY_MESSAGES.empty],
    ["twelve", MONEY_MESSAGES.notANumber],
    ["12.345", MONEY_MESSAGES.notANumber],
    ["1e5", MONEY_MESSAGES.notANumber],
    ["10000000", MONEY_MESSAGES.tooBig],
    ["123456789", MONEY_MESSAGES.tooBig],
  ])("kindly refuses %s", (typed, error) => {
    expect(parseDollarsToCents(typed)).toEqual({ ok: false, error });
  });
});

describe("next payday check", () => {
  const today = "2026-12-11";

  it("accepts today, or a day within the next year", () => {
    expect(checkNextPayday("2026-12-11", today)).toBeUndefined();
    expect(checkNextPayday("2026-12-20", today)).toBeUndefined();
  });

  it.each([
    ["", "Please pick your next payday, or tap Skip for now."],
    ["2026-02-30", "That date doesn't look right. Pick it again."],
    ["2026-12-10", "Pick today or a day after. Your next payday hasn't happened yet."],
    ["2028-01-01", "Pick a day within the next year."],
  ])("kindly refuses %s", (date, message) => {
    expect(checkNextPayday(date, today)).toBe(message);
  });

  it("only allows the three pay schedules", () => {
    expect(isPayFrequency("every_2_weeks")).toBe(true);
    expect(isPayFrequency("daily")).toBe(false);
    expect(isPayFrequency(null)).toBe(false);
  });
});
