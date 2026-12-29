const DOLLARS = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** Cents as people read them: 124050 → "$1,240.50", -3500 → "−$35.00". */
export function formatCents(cents: number): string {
  // A real minus sign ("−"), which screen readers say more reliably than "-".
  return cents < 0 ? `−${DOLLARS.format(-cents / 100)}` : DOLLARS.format(cents / 100);
}
