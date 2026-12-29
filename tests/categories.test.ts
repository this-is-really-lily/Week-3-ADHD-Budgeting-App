import { describe, expect, it } from "vitest";
import { CATEGORIES, CATEGORY_WORDS } from "@/lib/categories/rules";
import { isCategory, suggestCategory } from "@/lib/categories/suggest";
import { buildSampleData } from "@/lib/sample-data/build";

describe("suggesting a category", () => {
  it("gets every sample entry right", () => {
    for (const entry of buildSampleData("2026-12-28").transactions) {
      expect([entry.description, suggestCategory(entry.description, entry.direction, {})]).toEqual([
        entry.description,
        entry.category,
      ]);
    }
  });

  it.each([
    ["Tacos with Sam", "Eating out"],
    ["CAFÉ LUNA!", "Eating out"],
    ["Gas station", "Transport"],
    ["Gas bill", "Utilities"],
    ["Gym membership", "Health"],
    ["Museum membership", "Subscriptions"],
    ["Movie tickets", "Fun"],
    ["New shoes", "Shopping"],
    ["Business cards", "Other"], // Not "bus".
    ["Barber", "Other"], // Not "bar".
    ["Something new", "Other"],
    ["", "Other"],
  ])("suggests for %j: %s", (description, category) => {
    expect(suggestCategory(description, "out", {})).toBe(category);
  });

  it("treats money in as Income", () => {
    expect(suggestCategory("Pizza Palace", "in", {})).toBe("Income");
  });

  it("uses the person's own fix first, whatever the capitals or spaces", () => {
    const memory = { "pizza palace": "Fun" } as const;
    expect(suggestCategory(" PIZZA  Palace ", "out", memory)).toBe("Fun");
    expect(suggestCategory("Pizza Palace", "in", memory)).toBe("Fun");
    expect(suggestCategory("Pizza Place", "out", memory)).toBe("Eating out");
  });

  it("isn't fooled by names that are built into JavaScript", () => {
    expect(suggestCategory("constructor", "out", {})).toBe("Other");
  });
});

describe("the category settings", () => {
  it("has the 12 decided categories, with no repeats", () => {
    expect(new Set(CATEGORIES).size).toBe(12);
    expect(isCategory("Fun")).toBe(true);
    expect(isCategory("fun")).toBe(false);
  });

  it("writes words the way they're compared: small letters, no accents", () => {
    for (const word of CATEGORY_WORDS.flatMap(({ words }) => words)) {
      expect(word).toMatch(/^[a-z]+( [a-z]+)*$/);
    }
  });
});
