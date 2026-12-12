// Turns what people type ("$1,240.50") into whole cents (124050), because the
// database saves money in US cents (docs/architecture.md, Tier 3).

/** $10,000,000. Anything bigger is almost surely a typo. */
export const MAX_CENTS = 1_000_000_000;

// An optional minus, whole dollars, then optional cents (1 or 2 digits).
const DOLLARS_PATTERN = /^(-)?(\d+)(?:\.(\d{1,2}))?$/;

export type ParsedCents = { ok: true; cents: number } | { ok: false; error: string };

export const MONEY_MESSAGES = {
  empty: "Please type an amount, or tap Skip for now.",
  notANumber: "Type a dollar amount, like 1240 or 1,240.50.",
  tooBig: "That's more than we can handle. Type an amount under $10,000,000.",
} as const;

/**
 * Reads a dollar amount. Allows "$", commas, spaces, and a minus sign
 * (an account can be below zero). Uses whole-number math, never decimals,
 * so cents are never rounded wrong.
 */
export function parseDollarsToCents(raw: FormDataEntryValue | null): ParsedCents {
  if (typeof raw !== "string" || raw.trim() === "") {
    return { ok: false, error: MONEY_MESSAGES.empty };
  }

  const cleaned = raw.replace(/[\s$,]/g, "").replace("−", "-"); // "−" is a typed minus
  const match = DOLLARS_PATTERN.exec(cleaned);
  if (!match) return { ok: false, error: MONEY_MESSAGES.notANumber };

  const [, minus, dollars, cents = ""] = match;
  if (dollars.length > 8) return { ok: false, error: MONEY_MESSAGES.tooBig };

  const total = Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
  if (total >= MAX_CENTS) return { ok: false, error: MONEY_MESSAGES.tooBig };

  // "-0" is just 0.
  return { ok: true, cents: minus && total !== 0 ? -total : total };
}
