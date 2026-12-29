// Compares names people type, like "Pizza Palace" and " pizza  palace ".

/** Trims the ends and turns any run of spaces or line breaks into one space. */
export function tidyName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

/** The form used to compare names: tidy, with capital letters ignored. */
export function nameKey(raw: string): string {
  return tidyName(raw).toLowerCase();
}

export function isSameName(a: string, b: string): boolean {
  return nameKey(a) === nameKey(b);
}
