# Two-account test: can people only see their own data?

*(Written Dec 7, 2026. Updated Dec 9, 2026 after the first run: our version of
the SQL Editor has no role menu, so each check now sets the role inside the
SQL.)* This test checks the database's locks (Row Level Security, or RLS, plus
table access) without any app code.

**The idea:** two made-up people, Alex and Sam, each save one fake transaction.
Then we act as Sam and try to see, change, or delete Alex's. Every try should
fail.

**Fake data only (rule 6):** use only the made-up emails below. You pick the
passwords yourself; never write them in this file.

## Before you start

**Create the two made-up people.** In Supabase, go to **Authentication →
Users → Add user → Create new user**, and do this twice:
- `alex.test@example.com`
- `sam.test@example.com`

Give each one a password of at least 8 characters. If you see an
"Auto Confirm User" box, tick it.

**How to run each check.** Open the **SQL Editor**, click **New query**, clear
the box, paste the check's SQL, and click **Run**. Paste the **contents** of
the SQL, never a file path or a Terminal command.

**How "acting as someone" works (the name tag).** The SQL Editor normally runs
as the admin (`postgres`), who skips every lock. So each check starts with a
"name tag":
- `set_config('request.jwt.claims', …)` says which signed-in person to pretend
  to be. It looks the person up by email, so you never copy an ID by hand.
- `set local role authenticated` (or `anon`) switches from the admin to a
  signed-in person (or a signed-out visitor).

The name tag only lasts for that one run. The next run starts as the admin
again. Checks 7 and the cleanup have no name tag on purpose.

The results area shows the answer to the **last** command that returned
something. That's why checks 3 and 4 end with a count or a follow-up.

## Check 1: Alex adds a transaction and sees it
```sql
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'alex.test@example.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;

insert into public.transactions
  (user_id, happened_on, amount_cents, description, category, direction)
values
  (auth.uid(), '2026-12-07', 1250, 'Test coffee (Alex)', 'Food', 'out');

select description, amount_cents from public.transactions;
```
**Passes if:** 1 row: `Test coffee (Alex)`, `1250`.

## Check 2: Sam adds a transaction and sees only theirs
```sql
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'sam.test@example.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;

insert into public.transactions
  (user_id, happened_on, amount_cents, description, category, direction)
values
  (auth.uid(), '2026-12-07', 400, 'Test tea (Sam)', 'Food', 'out');

select description, amount_cents from public.transactions;
```
**Passes if:** 1 row: `Test tea (Sam)`. Alex's coffee is **not** there.

## Check 3: Sam can't change Alex's transaction
```sql
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'sam.test@example.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;

with changed as (
  update public.transactions
  set amount_cents = 1
  where description = 'Test coffee (Alex)'
  returning *
)
select count(*) as rows_changed from changed;
```
**Passes if:** `rows_changed` = `0`.

**Follow-up (no name tag, so it runs as the admin):**
```sql
select description, amount_cents from public.transactions order by description;
```
**Passes if:** `Test coffee (Alex)` is still `1250`.

## Check 4: Sam can't delete Alex's transaction
```sql
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'sam.test@example.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;

with deleted as (
  delete from public.transactions
  where description = 'Test coffee (Alex)'
  returning *
)
select count(*) as rows_deleted from deleted;
```
**Passes if:** `rows_deleted` = `0`.

## Check 5: Sam can't add a row pretending to be Alex
```sql
select set_config('test.alex_id',
  (select id from auth.users where email = 'alex.test@example.com')::text, true);
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'sam.test@example.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;

insert into public.transactions
  (user_id, happened_on, amount_cents, description, category, direction)
values
  (current_setting('test.alex_id')::uuid, '2026-12-07', 999, 'Fake row from Sam', 'Food', 'out');
```
**Passes if:** an error like `42501: new row violates row-level security
policy for table "transactions"`. (Here, an error is the good result.)

## Check 6: A signed-out visitor can't see anything
```sql
set local role anon;

select * from public.transactions;
```
**Passes if:** an error like "permission denied for table transactions," and
no rows.

## Check 7: Every table has RLS on and 4 rules
No name tag: this runs as the admin. It only reads settings, not anyone's data.
You can run it at any time.
```sql
select
  c.relname          as table_name,
  c.relrowsecurity   as rls_on,
  count(p.policyname) as rules
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policies p
  on p.schemaname = n.nspname and p.tablename = c.relname
where n.nspname = 'public'
  and c.relkind = 'r'
group by c.relname, c.relrowsecurity
order by c.relname;
```
**Passes if:** exactly 7 rows (`bills`, `category_rules`, `money_setup`,
`settings`, `subscriptions`, `transactions`, `wishlist_items`), each with
`rls_on` = `true` and `rules` = `4`.

## Cleanup: deleting a person deletes their data
1. In **Authentication → Users**, delete Alex and Sam (only these two).
2. Run this as the admin (no name tag):
   ```sql
   select count(*) as rows_left from public.transactions;
   ```
**Passes if:** `rows_left` = `0`. Both test rows were removed automatically
when their person was deleted.

## Results

**Run on:** Dec 9, 2026, in the Supabase SQL Editor, by the project owner,
with Claude guiding step by step.

| Check | Passed? | What we saw |
|---|---|---|
| 1 Alex sees own row | ✅ Yes | 1 row, `Test coffee (Alex)` |
| 2 Sam sees only own row | ✅ Yes | Only `Test tea (Sam)` |
| 3 Sam can't change Alex's | ✅ Yes | Nothing changed; as the admin, Alex's coffee was still `1250` |
| 4 Sam can't delete Alex's | ✅ Yes | `rows_deleted` = 0 |
| 5 Sam can't pretend to be Alex | ✅ Yes | `42501: new row violates row-level security policy` |
| 6 Signed-out sees nothing | ✅ Yes | `permission denied for table transactions` |
| 7 All 7 tables: RLS on, 4 rules | ✅ Yes | All `true`, all `4` |
| Cleanup leaves 0 rows | ✅ Yes | `rows_left` = 0 |

**Notes from the first run**
- The first try at check 1 ran as the admin by mistake, because there was no
  role menu. It was refused with `23502: null value in column "user_id"` (no one
  was signed in, so the row had no owner), and nothing was saved. That's why
  every check now carries its own name tag.
- Check 3 was run with an older version that showed the name tag instead of a
  count. The admin follow-up confirmed nothing changed. The version above now
  ends with a `rows_changed` count.
- These checks tried one table (`transactions`) with real rows. All 7 tables
  use the same 4 rules, and check 7 confirmed every table has them.
