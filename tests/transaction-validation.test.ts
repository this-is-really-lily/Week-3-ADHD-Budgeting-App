import { describe, expect, it } from "vitest";
import { checkTransaction, type TransactionValues } from "@/lib/transactions/validation";

const TODAY = "2026-12-28";
const good: TransactionValues = {
  direction: "out",
  amount: "$1,012.50",
  description: "  Pizza   Palace ",
  category: "Eating out",
  happenedOn: TODAY,
};
const errorsFor = (changes: Partial<TransactionValues>, savedDate?: string) => {
  const result = checkTransaction({ ...good, ...changes }, TODAY, savedDate);
  return result.ok ? {} : result.errors;
};

describe("checking an entry", () => {
  it("accepts a good one and tidies it up", () => {
    expect(checkTransaction(good, TODAY)).toEqual({
      ok: true,
      checked: {
        direction: "out",
        amountCents: 101_250,
        description: "Pizza Palace",
        category: "Eating out",
        happenedOn: TODAY,
      },
    });
  });

  it.each(["", "abc", "0", "-5", "12.345", "10000000"])("turns down the amount %j", (amount) => {
    expect(Object.keys(errorsFor({ amount }))).toEqual(["amount"]);
  });

  it("needs a name of 200 letters or fewer", () => {
    expect(errorsFor({ description: " \n " }).description).toBeDefined();
    expect(errorsFor({ description: "a".repeat(201) }).description).toBeDefined();
    expect(errorsFor({ description: "a".repeat(200) })).toEqual({});
  });

  it("allows today back to a year ago", () => {
    expect(errorsFor({ happenedOn: "2025-12-28" })).toEqual({});
    for (const happenedOn of ["2026-12-29", "2025-12-26", "2026-02-30", ""]) {
      expect(Object.keys(errorsFor({ happenedOn }))).toEqual(["happenedOn"]);
    }
  });

  it("lets an old entry keep its own date", () => {
    expect(errorsFor({ happenedOn: "2024-01-01" }, "2024-01-01")).toEqual({});
  });

  it("turns down choices that aren't on the form", () => {
    expect(Object.keys(errorsFor({ direction: "sideways", category: "<b>Hi</b>" })).sort()).toEqual([
      "category",
      "direction",
    ]);
  });

  it("lists every problem at once", () => {
    expect(Object.keys(errorsFor({ amount: "", description: "", happenedOn: "" }))).toHaveLength(3);
  });
});
