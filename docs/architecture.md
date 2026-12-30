# Architecture – MVP 1

This page explains how the app is put together, in plain words. It's built from
docs/specs and these decisions:
- ADR-0001: Next.js + Material UI (Accepted)
- ADR-0002: manual entry with fake sample data, no bank connection (Accepted)
- ADR-0003: host on Vercel (Accepted)
- ADR-0004: store data in Supabase (Accepted)
- ADR-0005: in-app reminders for the first build (Accepted)
- ADR-0006: no email confirmation or SMS in the class build (Accepted)
- ADR-0007: keep people signed in with secure cookies, handled by the server (Accepted)

The details of every saved table and column are in docs/database-design.md.

Answers to earlier open questions are marked with the day they were decided, like
*(Decided Nov 24, 2026)*.

The app has three layers, or "tiers." Think of a restaurant:
- **Tier 1, screens:** the dining room. It's what people see and touch.
- **Tier 2, server code on Vercel:** the kitchen. It's where the work and the
  rules happen.
- **Tier 3, database on Supabase:** the pantry. It's where information is kept.

Guests never walk into the pantry. The browser never talks to the database
directly. It asks the server, and the server talks to the database (rule 5 in
CLAUDE.md).

---

## Tier 1: Screens (built with Material UI)

| Screen | What people do there | From spec |
|---|---|---|
| Sign up | Create an account with an email and password. There's no confirmation email, so the person is signed in right away. The browser's time zone is saved. *(Decided Nov 24, 2026)* | 6.1, ADR-0006 |
| Sign in | Sign in, or tap "Forgot password?" After signing in: if the last visit was under 7 days ago, go to Home. If it was 7 days or more, go to Welcome back. *(Decided Nov 24, 2026)* | 6.1, 5.1 |
| Forgot password | Four screens, one action each, with kind wording, using Supabase's emailed reset link: (1) enter your email; (2) "Check your email. The link works for 1 hour."; (3) set a new password, with a show/hide button; (4) "All set! You're signed in." → Home. *(Decided Nov 24, 2026)* | 6.1, T9, ADR-0006 |
| Privacy screen | Read, in plain words, what we save and why, plus a "not financial advice" note. Shown **only once**, right after sign-up, and the app saves that it was seen. Can be opened anytime under More → Your data. *(Decided Nov 18, 2026; "only once" decided Nov 24, 2026)* | 6.2, T13 |
| Home | See one safe-to-spend number, with a toggle between **"Per day"** (the default) and **"Until payday."** Tap the "Pause check" button. See the "Due soon" list (see below). While sample data is in use, see a note: "This is sample data. Start with your own?" with a "Clear sample data and start fresh" button. *(Decided Nov 18, 2026; toggle decided Nov 24, 2026)* | 1.2, 2.2, 3.1, ADR-0002, ADR-0005 |
| Set up your money | Two short screens, one question each, shown right after "Clear sample data and start fresh": "How much is in your account today?" and "When is your next payday, and how often does it come?" Each has a "Skip for now" button; if skipped, Home shows "not sure yet" instead of a number. *(Decided Nov 22, 2026)* | 1.2, T7, T9 |
| Update your balance | One question, "How much is in your account today?", opened from Home after a payday has passed. *(Decided Dec 21, 2026)* | 1.2, T7 |
| How it's worked out | Plain-words explanation of both views. "Until payday" = money available − upcoming bills before next payday − savings set aside. "Per day" = that amount ÷ days left until payday. Change the "savings set aside" amount here. Includes the "not financial advice" note. *(Decided Nov 18, 2026; two views decided Nov 24, 2026)* | 1.2, T13 |
| Transactions | See entries newest first, by date or by category, and fix a category. *(Details decided Dec 28, 2026: see "Transactions" below)* | 1.1 |
| Add or edit a transaction | Type in a transaction by hand, edit it, or delete it. The app suggests a category, and the person can change it in one tap. *(Decided Nov 18, 2026)* If it matches a bill already marked paid that day or after, the app asks once: "Looks like your [bill] is already marked paid. Is this the same payment?" Yes = it isn't added twice. *(Decided Dec 7, 2026)* If it matches a bill that **isn't** paid yet, the app asks "Is this your [bill] bill?" Yes = the bill is marked paid too. *(Decided Dec 28, 2026)* | 1.1, ADR-0002 |
| Bills | See found bills; confirm, edit, or dismiss them; add a bill by hand, and delete one you added by hand; mark a bill "paid" or "remind me later" in one tap. *(Delete rule decided Nov 24, 2026)* Tapping "paid" also adds a matching transaction (same name, amount, and today's date). *(Decided Dec 7, 2026)* *(Details decided Dec 30, 2026: see "Bills" below)* | 2.1, 2.2 |
| Upcoming bills calendar | See which bills are coming up before payday. Shows confirmed bills and payday for now; subscriptions and trial dates join it in Epic 4. *(Decided Dec 30, 2026)* | 2.2 |
| Pause check | Opened from the button on Home. Type a price, see the new safe-to-spend number **in whichever view is on** (per day or until payday), and get a heads-up if it's near the limit. *(Decided Nov 24, 2026)* | 3.1 |
| Wishlist | Park a want with a waiting period of 1 day, 3 days, or 1 week (1 day is picked by default). Remove it or buy it later. *(Decided Nov 18, 2026)* | 3.2 |
| Subscriptions | See every subscription and the monthly total; dismiss one that was wrongly found, or delete one you added by hand. *(Delete rule decided Nov 24, 2026)* | 4.1 |
| Subscription details | See the next charge, an optional trial end date, and a "How to cancel" note the person can fill in. *(Decided Nov 18, 2026)* | 4.2 |
| Welcome back | Shown after a gap (7 days or more since the last visit) or a slip (safe-to-spend below zero). Says "Welcome back! Let's take a quick look at your plan," then asks one question: "How much is in your account today?" → Home. Old entries, bills, and subscriptions stay as they are. *(Decided Nov 18 and 22, 2026; wording and flow decided Nov 24, 2026)* | 5.1 |
| Notification settings | Choose which types, how often, and quiet hours. These control what shows in the "Due soon" list, and when (see below). *(Decided Nov 18, 2026)* | 5.2, ADR-0005 |
| Your data | Export all your data, or delete your account and all your data. Open the privacy screen. **For now, export and delete say "coming soon"** (see "Must do before submission" below). *(Dec 11, 2026)* | 6.2 |
| Sign out | A "Sign out" button under More. *(Decided Nov 24, 2026)* | 6.1 |

**The "Due soon" list on Home** *(Decided Nov 18, 2026)*
There are no emails or push notifications in this build (ADR-0005). Reminders and
warnings appear in a "Due soon" list on Home instead:
- bills due today or in the next 3 days
- free trials ending, or yearly renewals charging, in the next 3 days
- wishlist items whose waiting period is over

**Overdue bills, for when "Due soon" is built** *(Decided Dec 21, 2026)*: "Due
soon" will also ask **"Did you pay [bill]?"** for each unpaid bill whose due date
has passed. An overdue bill keeps lowering safe-to-spend until it's marked paid
or dismissed, so people need an easy way to answer.

How notification settings change the list *(Decided Nov 22, 2026)*:
- **Types:** turn each kind on or off: bills, trials and renewals, wishlist.
- **How often:** "Every time I open the app," or "Once a day." With "Once a day,"
  after the first look the list shrinks to one line until tomorrow.
- **Quiet hours:** during those hours, the list shrinks to one calm line, like
  "3 things are due soon. Tap to see." It never disappears, so a bill due today
  is never fully hidden.

**Getting around** *(Decided Nov 18, 2026)*
A Material UI bottom menu with five items: Home, Transactions, Bills,
Subscriptions, and More. "More" holds the wishlist, notification settings,
"Your data," and "Sign out." *(Sign out added Nov 24, 2026)*

**First visit** *(Decided Nov 18, 2026; updated Nov 24, 2026)*
Sign up (signed in right away) → privacy screen (shown only this once) → Home,
which shows the sample data's safe-to-spend number with the "This is sample data"
note.

**Coming back** *(Decided Nov 24, 2026)*
Sign in → if the last visit was under 7 days ago: Home. If it was 7 days or more:
Welcome back → one-step balance reset → Home.

**Rules every screen follows (from the specs)**
- One decision per screen (T9).
- No red numbers, no "you overspent," and kind, non-judging words, even when the
  number is low or zero (5.1, 1.2).
- Text at about a 7th-grade reading level (T9).
- Meets WCAG 2.2 AA and W3C COGA (T9).
- Reduced motion follows the person's device setting, with no separate in-app
  switch (T9). *(Decided Nov 18, 2026)*
- Works on current Chrome, Safari, Firefox, and Edge, and on small phones with
  no sideways scrolling (T11).
- Screens never talk to the database. They only ask the server (rule 5).

---

## Tier 2: Server code on Vercel (where the rules live)

| Business rule | What it does | From spec |
|---|---|---|
| Who's asking? | Checks that the person is signed in on every request, and only lets them reach their own data | T2, T3 |
| Sign-in and sign-out | Supabase Auth with email and password. No confirmation email (ADR-0006). "Forgot password" sends Supabase's reset link, which works for 1 hour. "Sign out" ends the session. **Passwords must be at least 8 characters.** We keep Supabase's built-in limits on repeated sign-in, sign-up, and reset attempts, and Supabase's default session settings (how long someone stays signed in, and how sessions refresh). *(Decided Nov 24, 2026)* | 6.1, T3, T5 |
| Check what's typed in | Makes sure amounts, dates, and names make sense before saving, and cleans the text | T5 |
| Dates and time zone | "Today," due dates, and payday all use the time zone saved from the person's browser at sign-up. *(Decided Nov 24, 2026)* | T7 |
| Sort into categories | Suggests a category from the transaction's name using simple rules, and remembers when a person fixes one. *(Decided Nov 18, 2026)* | 1.1, T12 |
| Find repeat bills | Looks through entered transactions for payments that repeat, and finds their name, amount, and due date | 2.1, T12 |
| Find subscriptions | Looks through entered transactions for subscriptions, finds the amount and how often they charge, and adds up the monthly total | 4.1, T12 |
| Dismissed bills and subscriptions | **Found bills and subscriptions are dismissed; ones you added by hand can be deleted.** When a person says a found bill or subscription is wrong, it's marked "dismissed" instead of deleted, so the app doesn't find it again. Each bill and subscription is marked as added by hand or found, so the app knows which choice to offer. *(Decided Nov 24, 2026)* | 2.1, 4.1 |
| Safe-to-spend math | **One calculation, two views.** *(Decided Nov 24, 2026)* **Until payday** = money available − upcoming bills before next payday − savings set aside. **Per day** = the until-payday amount ÷ days left until payday. Days left counts from today, so if payday is tomorrow, there's 1 day left. If payday is today or tomorrow, both views show the same number. **Per day is the default**, and each person's choice is saved in their settings. The toggle only changes what's shown, not the math. **Bills and subscriptions are never subtracted twice.** Tapping "Paid" takes the bill out of upcoming bills and adds it as a transaction, so money available goes down once. *(Decided Dec 7, 2026)* **Money available** = the "money in my account today" number the person typed, raised or lowered by each transaction that came after it (see "Safe-to-spend number" below for the exact rule). *(Rule made exact Dec 21, 2026)* **Savings set aside** = one amount per pay period, starting at $0. If the balance or payday is missing, it shows "not sure yet" instead of guessing. It records how each number was worked out. *(Decided Nov 18, 2026)* | 1.2, T7 |
| Pause check math | Shows the effect of a planned purchase in whichever view is on. It's "near the limit" when less than 20% of today's safe-to-spend would be left, or the purchase would go past it. *(Decided Nov 18, 2026)* The 20% rule works the same in both views. *(Decided Nov 24, 2026)* | 3.1 |
| "Due soon" list | Builds the list on Home: bills due today or in the next 3 days, trials and yearly renewals in the next 3 days, and wishlist items whose waiting period is over. Follows each person's notification settings. "Paid" removes a bill. "Remind me later" hides it until tomorrow. *(Decided Nov 18, 2026)* Shows only the types that are turned on. Shrinks the list to one line during quiet hours, and after the first look of the day when "Once a day" is chosen. *(Decided Nov 22, 2026)* | 2.2, 3.2, 4.2, 5.2, ADR-0005 |
| Welcome back | Shows Welcome back when the last visit was 7 days ago or more, or when safe-to-spend is below zero. The below-zero rule works the same in both views. *(Decided Nov 18 and 24, 2026)* The reset saves the new "money in my account today" number and its date, keeps everything else, and works out safe-to-spend again. *(Decided Nov 22, 2026)* | 5.1 |
| Privacy screen, once | Shows the privacy screen right after sign-up, then saves that it was seen so it doesn't show again. *(Decided Nov 24, 2026)* | 6.2 |
| Worked out when the app opens | There's no daily scheduled job. Bills, subscriptions, safe-to-spend, the "Due soon" list, and welcome back are all worked out when the person opens the app. *(Decided Nov 18, 2026)* | Changes 06 step 9 |
| Sample data | Every new person starts with clearly labeled sample data. Every sample row has an "is sample" marker, and "Clear sample data" deletes **only** rows with that marker. *(Decided Nov 18, 2026; marker rule decided Nov 24, 2026)* After clearing, the person goes to the "Set up your money" screens. *(Decided Nov 22, 2026)* | ADR-0002 |
| Export and delete | Gives a person all their data, or deletes their account and all their data right away and completely. *(Decided Nov 18, 2026)* Deleting the account uses Supabase's admin delete with the service-role key, **only in server code**. The database then removes all their rows automatically. (ADR-0004) | 6.2, T6 |
| Privacy-safe counting | Uses Vercel Web Analytics, which counts page visits without cookies or personal details. *(Decided Nov 18, 2026)* | T14 |

**How the server keeps things safe**
- People sign in with an email and password only, through Supabase Auth.
  *(Decided Nov 18, 2026)* (T3, ADR-0004)
- Email confirmation is off for this class build (ADR-0006). It must be turned
  back on, with a real email sender, before any real launch.
- Passwords are at least 8 characters. Supabase's built-in attempt limits slow
  down anyone guessing passwords, and its default session settings handle how
  long people stay signed in (T3, T5). *(Decided Nov 24, 2026)*
- Secret keys live only in Vercel's settings and in `.env.local` on your
  computer. They never go in the code or on GitHub (rule 4, T1, ADR-0003).
- The powerful Supabase "service-role" key (a master key that skips the safety
  checks) is used only in server code, only for actions that truly need it, like
  deleting an account (T2, ADR-0004).
- Only signed-in people are allowed to use the tables. Signed-out visitors
  aren't allowed anything. Together with RLS, this means people can only reach
  their own rows (T2). *(Added Dec 7, 2026)*
- HTTPS only, plus security settings on every page (T5).
- The rules for categories, bills, and subscriptions are settings with
  automatic tests, not fixed in the code (T12).

---

## Tier 3: Database on Supabase (what we save)

Every saved item belongs to one person. The database also checks this itself,
using a feature called **Row-Level Security**, so each person can only read and
change their own items (T2, ADR-0004). We save only what we need (T6).

**Money is saved in US cents, as whole numbers.** For example, $12.50 is saved
as 1250. US dollars only. *(Decided Nov 24, 2026)*

- **People:** an email address and sign-in details. Supabase handles passwords,
  and they're never saved as plain text (6.1, T3).
- **Money setup:** "money in my account today" and the date it was typed; the
  next payday and how often it repeats; and savings set aside per pay period.
  Each person has one money total, with no separate accounts like checking or
  credit card. *(Decided Nov 18, 2026)*
- **Transactions:** the date, the amount, what it was for, its category, and
  whether money came in or went out.
- **Category memory:** "when it says *this*, use *that* category," saved when a
  person fixes a category (1.1).
- **Bills:** the name, amount, due date, how often it repeats, whether the person
  confirmed it, whether it's paid this time, the day "Paid" was last tapped, the
  date "remind me later" hides it until, and whether it was dismissed (2.1, 2.2).
  *(Decided Dec 7, 2026)*
- **Subscriptions:** the name, amount, how often it charges, the next charge
  date, an optional trial end date, the "How to cancel" note, and whether it was
  dismissed (4.1, 4.2). *(Decided Nov 18, 2026)*
- **Wishlist items:** the name, price, waiting period (1 day, 3 days, or 1 week),
  date added, and whether the person has decided (3.2).
- **Settings:** which types show in "Due soon," how often, and quiet hours
  (5.2); the date the person last opened the app, so welcome back knows about a
  7-day gap (5.1), and so "Once a day" knows whether they've already looked
  today *(Decided Nov 22, 2026)*; plus their **time zone**, their **safe-to-spend
  view** (per day or until payday), and **when they saw the privacy screen**
  *(Decided Nov 24, 2026)*.
- **Sample data mark:** every sample row has an "is sample" marker, so one button
  can remove all of it and nothing else (ADR-0002). *(Decided Nov 24, 2026)*

**How saved data is protected** *(Decided Nov 18, 2026)*
- Supabase encrypts all stored data on its disks, and all data travels over
  HTTPS (T6). We add nothing extra for now, because all the data is fake. If the
  app ever holds real data, amounts and transaction names should get extra
  protection.
- When someone deletes their account, their data is deleted right away and
  completely. Nothing is kept, because all the data is fake.

---

## How one request travels

Example: a person opens the Home screen.

```mermaid
sequenceDiagram
    participant B as Browser (Tier 1: screens)
    participant S as Server code on Vercel (Tier 2)
    participant D as Supabase database (Tier 3)
    B->>S: 1. "Show my Home screen" (plus proof I'm signed in)
    S->>S: 2. Check who is asking
    S->>D: 3. Ask for this person's money setup, transactions, bills, subscriptions, wishlist, and settings
    D->>D: 4. Row-Level Security: only this person's items
    D-->>S: 5. Send back the items
    S->>S: 6. Work out safe-to-spend (in the person's chosen view), the "Due soon" list, and welcome back
    S-->>B: 7. Send the Home screen
```

The same steps in words:
1. The browser asks the server for the Home screen. It includes a small saved
   note (a "cookie") that proves the person is signed in.
2. The server checks who is asking. If they're not signed in, it sends them to
   the Sign in screen.
3. The server asks the database for that person's money setup, transactions,
   bills, subscriptions, wishlist, and settings.
4. The database checks that every item belongs to that person.
5. The database sends the items back to the server.
6. The server works out the safe-to-spend number in the person's chosen view
   (using their time zone for "today"), builds the "Due soon" list, and checks
   whether to show welcome back. This happens every time the app opens, because
   there's no daily job.
7. The server sends back the Home screen, and the browser shows it.

The browser never talks to the database, and secret keys never leave the server.

---

## Open questions

These were found when checking the docs on Nov 24, 2026. Each has a suggested
answer. **All 7 were decided on Dec 7, 2026,** using the suggested answers,
except question 6, which was changed (and the live Vercel address for
question 3).

1. **How exactly are repeat bills and subscriptions found?** T12 asks for written
   rules with automatic tests, and these aren't written yet.
   *Decided Dec 7, 2026:* A repeat payment is the same name appearing at least 2 times,
   about the same time apart (weekly, every 2 weeks, monthly, or yearly, give or
   take 3 days), with amounts within 10% of each other. If its category is
   "Subscriptions," it's a subscription; otherwise it's a bill. The rules live
   in a settings file, with tests that use the sample data.
   *Updated Dec 30, 2026, for finding bills:* **weekly and every-2-weeks bills need 3
   payments;** monthly and yearly still need 2. Payments in the **Groceries, Eating
   out, Shopping, and Fun** categories are never found as bills, but people can
   still add those by hand. Why: in testing, two pizzas about a week apart were
   found as a weekly bill. The rest of the Dec 7 rule stays the same.
2. **What format is the data export?**
   *Decided Dec 7, 2026:* One JSON file (a plain-text data file) with everything in it.
   It's the simplest to build and nothing gets left out. A spreadsheet-friendly
   CSV version can come later.
3. **Which web addresses can Supabase's sign-in and reset links send people
   back to?** These are called "redirect URLs." *(Decided Dec 7, 2026)*
   - Supabase's main address ("Site URL"): `https://week-3-adhd-budgeting-app-dusky.vercel.app`
   - Allowed redirect URLs:
     - `http://localhost:3000/**` (the app on your computer)
     - `https://week-3-adhd-budgeting-app-dusky.vercel.app/**` (the live app)
     - `https://*-lilia-s-team.vercel.app/**` (Vercel preview addresses, which
       all end in `-lilia-s-team.vercel.app`)
4. **Where exactly is the "Per day / Until payday" toggle?** The decision says
   "on the safe-to-spend screen."
   *Decided Dec 7, 2026:* On Home, right under the number, because that's where the number
   is. (This document already shows it there.)
5. **Does "upcoming bills" also include subscription charges due before payday?**
   *Decided Dec 7, 2026:* Yes. Both are money that will leave before payday. Each charge is
   counted once, even if it shows up in both lists.
6. **How does the app avoid subtracting a bill twice when the person also types
   in the payment as a transaction?**
   *Decided Dec 7, 2026 (changed from the suggested answer):* Tapping "Paid" on a
   bill also adds a matching transaction automatically (same name, amount, and
   today's date), so money available goes down and safe-to-spend stays correct.
   If the person later types a transaction that matches a bill already marked
   paid that day or after, the app asks once: "Looks like your [bill] is already
   marked paid. Is this the same payment?" Yes = it isn't added twice. The bill
   saves the day "Paid" was tapped (`last_paid_on`, added in the second
   migration).
7. **How is the per-day number rounded?**
   *Decided Dec 7, 2026:* Round down to the whole cent, so it never shows more than is
   safe.

---

## Step 8 setup list (Supabase dashboard)

*(Started Nov 24, 2026.)* Settings to change by hand in the Supabase dashboard
(Supabase's settings website). Only decided items are listed here.

- [x] Run the first migration in the SQL Editor. *(Done Dec 7, 2026)*
- [x] Test with two made-up accounts that neither one can see the other's data.
      *(Done Dec 9, 2026: all checks passed. See docs/testing/two-account-rls-test.md)*
- [x] Turn off "Confirm email" for email sign-ups (ADR-0006). *(Done Dec 7, 2026)*
- [x] Set the minimum password length to 8 characters. *(Decided Nov 24, 2026;
      done Dec 7, 2026)*
- [x] Leave the built-in limits on sign-in, sign-up, and reset attempts as they
      are. *(Decided Nov 24, 2026; checked Dec 7, 2026)*
- [x] Leave the default session settings as they are. *(Decided Nov 24, 2026;
      checked Dec 7, 2026)*
- [x] Set the Site URL and the 3 redirect URLs from open question 3.
      *(Decided and done Dec 7, 2026)*
- [x] "Allow new users to sign up" is on, and "Allow anonymous sign-ins" is off,
      so only people with an email and password get an account.
      *(Checked Dec 7, 2026)*

---

## Privacy screen and sample data

*(Decided Dec 11, 2026, when building task 6.2.1 and the sample data.)*

- **The privacy screen keeps showing until "Got it" is tapped.** It shows right
  after sign-up. If someone closes the app before tapping "Got it, take me
  Home," they see it again at their next sign-in. Opening it later from More →
  Your data never changes the saved date.
- **"Who can see it" wording:** "Other people using the app can't see your
  information. As this is a class project, the person running the app can see
  the database, which is another reason to use made-up details."
- **The sample data list** lives in `lib/sample-data/build.ts`, with made-up
  names only. Its dates count from the person's "today," so it always looks
  fresh.
- **Sample data is only made at sign-up.** Accounts made before Dec 11, 2026
  have none. If saving it fails halfway, the half-saved rows are removed, and
  sign-up still works.
- **A confirm screen comes before "Clear sample data,"** because it can't be
  undone: "Clear the sample data?" with "Clear sample data" or "Keep it for
  now."
- **No bottom menu on the privacy, Start fresh, and Set up your money screens,**
  so the person can focus on one thing. Each screen has a clear way back or
  forward.

### Must do before submission

- [ ] **Replace "coming soon" on More → Your data with working export and delete
      (task 6.2.3).** The page says "Downloading your data and deleting your
      account are coming soon" for now. The privacy screen's "Your choices"
      line also promises this, so it must work before the class submission.

---

## Safe-to-spend number

*(Decided Dec 21, 2026, when building tasks 1.2.1, 1.2.2, and 1.2.3.)*

The math is in `lib/safe-to-spend/calculate.ts`, with tests in
`tests/safe-to-spend-math.test.ts`. It's worked out fresh from saved data on
every visit, and the number itself is never saved, so it can't go out of date.

- **Which transactions count.** The typed balance is the starting point. A
  transaction counts if it happened on a later day, or on the same day but was
  added after the balance was typed. Older ones are already in the balance, and
  future ones haven't happened yet. To know this, the app saves the exact time
  of both (`balance_set_at` and `added_at`, added in the third migration).
- **When payday has passed** and no balance was typed since, Home says "Not sure
  yet," because the pay isn't in the old balance. It asks only for today's
  balance, and the app works out the next payday from how often it comes. For
  sample data, it points to "Clear sample data and start fresh" instead.
- **Overdue bills keep counting.** An unpaid bill is subtracted until it's marked
  paid or dismissed. **Typing a new balance doesn't remove it.** If a repeating
  bill has missed more than one date, each missed date counts (two unpaid months
  of rent count as two). *(Confirmed Dec 28, 2026)* "Due soon" will
  later ask "Did you pay [bill]?" for these.
- **Subscriptions charge by themselves** and have no "Paid" button. So a passed
  charge counts until a newer balance includes it, or the person types it in as
  a transaction (same name, within 3 days). *(Confirmed Dec 28, 2026)*
- **Below zero shows $0.00** with a calm line, like "Your bills and savings need
  $20.00 more than you have right now. That happens." **The real below-zero
  amount is kept in the calculation** (`untilPaydayCents`), so the "slip" rule
  (5.1, Welcome back) can use it later. "How is this worked out?" shows the real
  amount.
- **"Before payday" means before that day.** A bill due on payday comes out of
  the new pay. If payday is today, bills due today still count.
- **Savings on sample data** can be changed to try it out, with a note that
  clearing the sample data clears it too.
- **If anything can't be loaded,** the app shows no number and a "Try again"
  button, never a wrong number (T7).

---

## Transactions

*(Decided Dec 28, 2026, when building tasks 1.1.1, 1.1.2, and 1.1.3.)*

**Categories.** There are 12: Groceries, Eating out, Rent, Utilities, Phone,
Transport, Subscriptions, Shopping, Health, Fun, Income, and Other. Eight were
already in the sample data; Shopping, Health, Fun, and Other are new. People
can't make their own categories in MVP 1.

**How a category is suggested.** The person's own fix for that name wins.
Otherwise, money in is Income, and money out goes by the words in the name (like
"pizza" → Eating out). If nothing matches, it's Other. The words are settings in
`lib/categories/rules.ts`, with tests in `tests/categories.test.ts` (T12).

**Fixing a category.**
- The app remembers the fix for that name, ignoring capital letters and extra
  spaces, and suggests it next time.
- **Older entries don't change.** Only that entry and future ones do, so nothing
  changes without the person asking.
- A fix made on a sample entry is remembered too. "Clear sample data" doesn't
  remove it, because the fix is the person's own choice. *(Confirmed Dec 29,
  2026)*

**Entries that look like a bill.** These rules are in `lib/bills/match.ts`, with
tests in `tests/bill-matching.test.ts`. Only money out with the same name as a
confirmed, not dismissed bill counts as a match.
- **The bill isn't paid yet:** the app asks once, "Is this your [bill] bill?" Yes
  = the entry is saved and the bill is marked paid, so the money comes out once.
- **The bill is already marked paid** that day or before: the app asks, "Looks
  like your [bill] is already marked paid. Is this the same payment?" Yes = it
  isn't added twice.
- **Which due date?** The entry counts for whichever due date it's closest to, so
  last month's payment doesn't pay next month's bill. A late payment always
  counts for the oldest unpaid date.
- A payment made more than halfway early doesn't get the question. The bill then
  stays set aside, so the number is too low, never too high. *(Confirmed Dec 29,
  2026)*
- When editing, the app asks only if the name, date, or direction changed.

**Deleting the entry that paid a bill** marks the bill as not paid, and the
delete screen says so first. If another entry with the same name and day is still
there, the bill stays paid. The same happens if the entry is edited into something
else. Entries and bills aren't linked in the database, so the app finds the match
by name and by the day the bill was paid (`last_paid_on`).

**Sample entries** can be edited and stay marked as sample, so "Clear sample
data" removes them. The edit screen says so. Entries people add are always their
own.

**Dates** can be today or earlier, up to one year back. Future costs belong in
Bills. If an entry is from before the last typed balance, the form explains that
the balance already includes it.

**If saving fails partway** (for example, the entry saves but the bill doesn't),
the app undoes the first part and says to try again.

---

## Bills

*(Decided Dec 30, 2026, before building Epic 2.)* Tasks 2.1.1 to 2.1.3 (finding and
managing bills) are built first. Reminders and the calendar (2.2.1 to 2.2.3) come
in the next pull request.

**Finding bills.** The rule is in open question 1 above, with its Dec 30 update. The settings are in
`lib/bills/rules.ts`, with tests in `tests/bill-finding.test.ts` (T12).
- Found bills are worked out fresh from the entries each time a page opens. **Nothing
  is saved until the person answers,** so a found bill never lowers safe-to-spend by
  itself.
- The person can say "Yes, it's a bill," "Edit," or "Not a bill." "Not a bill" has
  an Undo right after.
- The amount is the newest payment's. The next due date is one repeat after it.
- If two due dates in a row have no payment, the bill has probably stopped, so it
  isn't found.
- Payments in the "Subscriptions" category wait for the Subscriptions screen.
  Groceries, Eating out, Shopping, and Fun are skipped too. The newest payment's
  category is the one that counts.
- Entries only go back a year, so yearly bills are mostly added by hand.
- **Home shows one calm line** when there's something to check: "We found 1 bill.
  Is it right?"

**What a bill remembers.**
- **Its usual day** (`due_day`): a bill due on the 31st is due on Feb 28, then goes
  back to Mar 31.
- **The name in the person's entries** (`found_name`): a renamed bill still matches its
  payments and isn't found again.

**Adding and editing.**
- Two bills can't have the same name, because payments are matched by name.
- A due date can be up to a year ahead. It can be in the past only if one date was
  missed, because every missed date comes out of safe-to-spend.
- Changing the date or how often it repeats makes that date the next one to pay.
- Edited sample bills stay sample.

**For the next pull request** *(also decided Dec 30, 2026)*
- **"Paid" on an overdue bill** asks "When did you pay it?" with Today or Another
  day. Other bills use today.
- **After "Paid,"** the message has Undo and Change amount. **Undo also removes the
  transaction that "Paid" added.**
- **The calendar** shows confirmed bills and payday. **Subscriptions and trial dates
  join it in Epic 4.**

---

## Later ideas (not MVP 1 requirements)

*(Added Nov 24, 2026.)* These are ideas for later versions. MVP 1 doesn't need
them.

- **FAQ in the menu:** a short help page with common questions.
- **Email reminders:** reminders that reach people when the app is closed
  (ADR-0005).
- **Custom email sender:** our own email service, so reset emails reach anyone,
  not just our Supabase team (ADR-0006).
- **SMS confirmation:** confirming accounts by text message, which needs a paid
  service and real phone numbers (ADR-0006).
- **Review what we found (subscriptions):** an interactive walk-through of each
  found subscription, one at a time, to confirm it, edit it, or mark it "not a
  subscription." It gives people more control and peace of mind. *(Added Dec 30,
  2026)*
