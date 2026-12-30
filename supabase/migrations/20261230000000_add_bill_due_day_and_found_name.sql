-- Migration: remember a bill's usual day, and the name it was found under.
-- See docs/database-design.md (bills table) and docs/architecture.md, "Bills"
-- (decided Dec 30, 2026).
--
-- Why this is needed:
--   * due_day: a bill due on the 31st is due on Feb 28 in February. Without
--     its usual day, the app would think it's due on the 28th from then on.
--   * found_name: the name the bill has in the person's entries. If someone
--     renames "City Power & Light" to "Electric," their entries still say
--     "City Power & Light." Without that name, the app would find the same
--     bill again, and miss its payments.
--
-- Safety:
--   * This only adds two optional columns and fills them in from what each
--     bill already has. Nothing is deleted.
--   * The table's existing RLS rules and grants (first migration) already
--     cover new columns, so nothing else needs to change.
--
-- Run this once, after the first three migrations.

alter table public.bills
  add column due_day smallint check (due_day between 1 and 31),
  add column found_name text check (char_length(found_name) between 1 and 200);

update public.bills set due_day = extract(day from due_on);
update public.bills set found_name = name where not is_added_by_hand;
