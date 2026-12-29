// Suggests a category for an entry (task 1.1.2). No database here, so the form
// can use it while someone types, and the server can use the same rules.

import { nameKey } from "@/lib/names";
import { CATEGORIES, CATEGORY_WORDS, type Category } from "./rules";

/** The person's own fixes: name (see nameKey) → category. */
export type CategoryMemory = Record<string, Category>;

export function isCategory(value: unknown): value is Category {
  return (CATEGORIES as readonly unknown[]).includes(value);
}

/**
 * The person's own fix wins. Otherwise money in is Income, and money out goes
 * by the words in the name. If nothing matches, it's Other.
 */
export function suggestCategory(
  description: string,
  direction: "in" | "out",
  memory: CategoryMemory,
): Category {
  const key = nameKey(description);
  if (Object.hasOwn(memory, key)) return memory[key];
  if (direction === "in") return "Income";

  const text = ` ${plainWords(key)} `;
  const match = CATEGORY_WORDS.find(({ words }) =>
    words.some((word) => text.includes(` ${word} `) || text.includes(` ${word}s `)),
  );
  return match?.category ?? "Other";
}

/** "corner café!" → "corner cafe", so accents and signs don't get in the way. */
function plainWords(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
