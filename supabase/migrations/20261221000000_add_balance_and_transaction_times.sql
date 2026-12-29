-- Migration: remember the exact time a balance was typed and a transaction
-- was added. See "Safe-to-spend number" in docs/architecture.md (decided
-- Dec 21, 2026).
--
-- Why this is needed:
--   * Safe-to-spend starts from the balance the person typed, then counts only
--     the transactions that came after it.
--   * Until now only the day was saved. On the day the balance was typed, the
--     app couldn't tell a morning coffee (already in the balance) from an
--     evening one (not in it yet).
--
-- Safety:
--   * This only adds two columns. No amounts, names, or dates are changed.
--   * Rows that already exist all get the same time, so no old transaction
--     counts as "added after" an old balance.
--   * The tables' existing RLS rules and grants (first migration, section 8)
--     already cover new columns, so nothing else needs to change.
--   * "begin" and "commit" make it all-or-nothing: if one step fails, none
--     of it is saved.
--
-- The first two migrations already ran on Dec 7, 2026 and must not be edited.
-- This file runs after them, once.

begin;

-- The database fills this in by itself for every new transaction.
alter table public.transactions
  add column added_at timestamptz not null default now();

-- The server sets this whenever a balance is typed. Empty = no balance yet.
alter table public.money_setup
  add column balance_set_at timestamptz;

update public.money_setup
  set balance_set_at = now()
  where balance_today_cents is not null;

commit;
