# Business Logic + Build Plan – MVP 1

Architecture: Vercel + Supabase + user accounts, with money entered by hand and fake sample data (no bank connection). *(Changed Dec 7, 2026: see ADR-0002)* This app has accounts and stores money data, so the build order starts with sign-in and secure data.

## Business logic (the flow)
1. Start
2. User signs up / signs in
3. User sees a plain-words privacy screen (shown once, right after sign-up), then lands on Home with fake sample data *(Changed Dec 7, 2026: see ADR-0002)*
4. User enters transactions, bills, and subscriptions by hand, or starts from fake sample data; the server saves them securely *(Changed Dec 7, 2026: see ADR-0002)*
5. App suggests a category for each transaction (user can correct; app remembers) *(Changed Dec 7, 2026: see ADR-0002)*
6. App detects recurring bills and subscriptions from the transaction history
7. App calculates SAFE-TO-SPEND = available money − upcoming bills − savings set aside, until next payday
8. Home screen shows ONE number: what's safe to spend today (plain-words explanation available)

Branches from the home screen:
- **A. Bills:** show upcoming bills on a calendar → show in "Due soon" from 3 days before through the due day *(Changed Dec 7, 2026: see ADR-0005)* → one-tap "paid" / "remind me later"
- **B. Pause before you buy:** user enters/plans a purchase → app shows the effect on today's number → yes / wait (wishlist + waiting period) / near-limit heads-up → kind wording, never red
- **C. Subscriptions:** list all + monthly total → warn before free-trial-to-paid and before yearly renewal → show simple cancel steps
- **D. Calm / comeback:** after a slip or a gap, "welcome back" one-step reset; no shame; user controls what shows in "Due soon" + quiet hours *(Changed Dec 7, 2026: see ADR-0005)*

9. When the app opens: app updates categories, bills, subscriptions, and recalculates safe-to-spend. No nightly job and no bank sync. *(Changed Dec 7, 2026: see ADR-0002 and ADR-0005)*
10. User can ~~disconnect bank,~~ export, or delete all data at any time *(Removed Dec 7, 2026: see ADR-0002)*

## Build plan (phases)

### Phase 0 — Foundations
- GitHub repo, Next.js + TypeScript, Vercel project (preview + production); secrets in Vercel env config only.
- Supabase: tables for users, accounts, transactions, bills, subscriptions, settings; Row-Level Security on so each user sees only their own rows; service-role key server-side only.
- Supabase Auth (email/password, optional magic link); password reset; secure sessions.
- Security/privacy baseline: HTTPS, secure headers + CSP, encrypted secrets, dependency pinning/scanning in CI, encryption of sensitive data at rest, data export/delete, "not financial advice" disclaimer.
- Evaluation/test harness early: fake sample data *(Changed Dec 7, 2026: see ADR-0002)* + expected results for categorization, bill and subscription detection, and the safe-to-spend calc, with an accuracy threshold. Measure from day one.

### Phase 1 — Prove the engine (highest risk first)
- ~~Bank connection via the aggregator: connect, store tokens encrypted server-side, handle broken connections + reconnect.~~ *(Removed Dec 7, 2026: see ADR-0002)*
- Add, edit, and delete transactions by hand, plus fake sample data. *(Changed Dec 7, 2026: see ADR-0002)*
- Category suggestions (with user correction that the app remembers). *(Changed Dec 7, 2026: see ADR-0002)*
- Recurring-bill and subscription detection from transaction history.
- Safe-to-spend calculation, showing uncertainty rather than a confidently wrong number.
- Check all of the above against the test data before building screens around it.

### Phase 2 — Make it usable
- Onboarding: sign up → privacy screen → Home with sample data and its safe-to-spend number, in minutes. *(Changed Dec 7, 2026: see ADR-0002)*
- Home screen: the one safe-to-spend number + plain-words explanation.
- Bills: calendar, "Due soon" reminders, one-tap paid / remind later. *(Changed Dec 7, 2026: see ADR-0005)*
- Pause-before-purchase check + wishlist with waiting period + near-limit heads-up.
- Subscriptions: list, monthly total, trial/renewal warnings, cancel steps.

### Phase 3 — Trust, calm, launch-readiness
- Calm by default: no red/shame states, welcome-back one-step reset, kind copy everywhere.
- "Due soon" controls + quiet hours; ~~never show financial detail in a preview.~~ *(Changed Dec 7, 2026: see ADR-0005)*
- Accessibility (WCAG 2.2 AA + W3C COGA), one decision per screen, reduced motion, ~7th-grade reading level.
- Security hardening: RLS review, secrets rotation, rate limits, input sanitization; privacy-safe (content-free) metrics.
- Performance pass (home loads in seconds; ~~sync batched/cached~~ *(Removed Dec 7, 2026: see ADR-0002)*) across major browsers and phone widths.

### Phase 4 — Launch
- End-to-end test with a few accounts (fake data) *(Changed Dec 7, 2026: see ADR-0002)*, run the test harness one more time as a release gate, deploy to production on Vercel, and watch the content-free metrics.
