-- Migration: remember the day a bill was last marked "Paid".
-- See docs/database-design.md (bills table) and open question 6 in
-- docs/architecture.md (decided Dec 7, 2026).
--
-- Why this is needed:
--   * Tapping "Paid" now also adds a matching transaction (same name, amount,
--     and today's date), so the safe-to-spend number stays right.
--   * If the person later types a transaction that matches a bill marked paid
--     on that day or after, the app asks: "Looks like your [bill] is already
--     marked paid. Is this the same payment?" To check "that day or after,"
--     the app needs the date "Paid" was tapped.
--   * is_paid goes back to false when the due date rolls forward (see
--     docs/database-design.md, assumption 10). last_paid_on is NOT cleared
--     then, so a late-typed payment can still be caught.
--
-- Safety:
--   * This only adds one empty, optional column. No rows are changed.
--   * The table's existing RLS rules and grants (first migration, section 8)
--     already cover new columns, so nothing else needs to change.
--
-- The first migration (20261124000000_create_mvp1_tables.sql) already ran on
-- Dec 7, 2026 and must not be edited. This file runs after it.

alter table public.bills
  add column last_paid_on date; -- set by the server in the person's time zone
