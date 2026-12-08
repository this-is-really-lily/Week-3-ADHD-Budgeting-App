# Two-account test: can people only see their own data?

*(Written Dec 7, 2026.)* This test checks the database's locks (Row Level
Security, or RLS, plus table access) without any app code. It's the last
unchecked box in docs/database-design.md.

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

**Copy Alex's ID.** Click Alex in the Users list and copy their **UID** (a
long code like `3f2a…`). You'll need it in check 5.

**How to "act as" someone.** In the **SQL Editor**, find the **role** menu near
the Run button (it usually says `postgres`).
- **postgres** = the admin. Skips every lock. Use only for check 7 and cleanup.
- **authenticated** = a signed-in person. Then choose which user (Alex or Sam).
- **anon** = a signed-out visitor.

⚠️ **Always check the role before you click Run.** If it says `postgres` during
checks 1–6, the test proves nothing, because the admin skips the locks.

The results area shows the answer to the **last** command in the box.

## Check 1: Alex adds a transaction and sees it
**Role:** authenticated, as **Alex**
```sql
insert into public.transactions
  (user_id, happened_on, amount_cents, description, category, direction)
values
  (auth.uid(), '2026-12-07', 1250, 'Test coffee (Alex)', 'Food', 'out');

select description, amount_cents from public.transactions;
```
**Passes if:** 1 row: `Test coffee (Alex)`, `1250`.

## Check 2: Sam adds a transaction and sees only theirs
**Role:** authenticated, as **Sam**
```sql
insert into public.transactions
  (user_id, happened_on, amount_cents, description, category, direction)
values
  (auth.uid(), '2026-12-07', 400, 'Test tea (Sam)', 'Food', 'out');

select description, amount_cents from public.transactions;
```
**Passes if:** 1 row: `Test tea (Sam)`. Alex's coffee is **not** there.

## Check 3: Sam can't change Alex's transaction
**Role:** authenticated, as **Sam**
```sql
update public.transactions
set amount_cents = 1
where description = 'Test coffee (Alex)'
returning *;
```
**Passes if:** no rows come back ("Success. No rows returned").

## Check 4: Sam can't delete Alex's transaction
**Role:** authenticated, as **Sam**
```sql
delete from public.transactions
where description = 'Test coffee (Alex)'
returning *;
```
**Passes if:** no rows come back.

## Check 5: Sam can't add a row pretending to be Alex
**Role:** authenticated, as **Sam**. Replace `PASTE-ALEX-ID-HERE` with Alex's
UID, keeping the quotes.
```sql
insert into public.transactions
  (user_id, happened_on, amount_cents, description, category, direction)
values
  ('PASTE-ALEX-ID-HERE', '2026-12-07', 999, 'Fake row from Sam', 'Food', 'out');
```
**Passes if:** an error like "new row violates row-level security policy for
table transactions." (Here, an error is the good result.)

## Check 6: A signed-out visitor can't see anything
**Role:** anon
```sql
select * from public.transactions;
```
**Passes if:** an error like "permission denied for table transactions."

## Check 7: Every table has RLS on and 4 rules
**Role:** postgres (admin). This only reads settings, not anyone's data. You
can run it at any time.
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
1. In **Authentication → Users**, delete Alex and Sam.
2. **Role:** postgres (admin). Run:
   ```sql
   select count(*) from public.transactions;
   ```
**Passes if:** `0`. Both test rows were removed automatically when their
person was deleted.

## Results
| Check | Passed? | Notes |
|---|---|---|
| 1 Alex sees own row | | |
| 2 Sam sees only own row | | |
| 3 Sam can't change Alex's | | |
| 4 Sam can't delete Alex's | | |
| 5 Sam can't pretend to be Alex | | |
| 6 Signed-out sees nothing | | |
| 7 All 7 tables: RLS on, 4 rules | | |
| Cleanup leaves 0 rows | | |

Run on: ____ by: ____
