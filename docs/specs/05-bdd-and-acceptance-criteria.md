# BDD Scenarios + Acceptance Criteria – MVP 1

One block per feature. Each block has a Given / When / Then scenario and an acceptance-criteria checklist.

## EPIC 1 — Know what's safe to spend

### 1.1 Enter transactions and see them *(Changed Dec 7, 2026: see ADR-0002)*
**BDD:** Given I'm a signed-in user, When I add a transaction by hand (or look at the sample data), Then it appears in my list with a suggested category. *(Changed Dec 7, 2026: see ADR-0002)*
- Adding a transaction takes a few taps; a failed save shows a clear retry, not a crash. *(Changed Dec 7, 2026: see ADR-0002)*
- Each transaction gets a suggested category. *(Changed Dec 7, 2026: see ADR-0002)*
- I can change a category, and the same merchant is categorized that way next time.
- ~~Access tokens are stored encrypted server-side and never exposed to the client.~~ *(Removed Dec 7, 2026: see ADR-0002)*

### 1.2 One safe-to-spend number
**BDD:** Given I've entered transactions (or am using sample data) *(Changed Dec 7, 2026: see ADR-0002)* and bills are known, When I open the app, Then the home screen shows one number — what's safe to spend today — with a plain-words explanation available.
- Exactly one primary number is shown on the home screen.
- Tapping "how is this worked out?" explains it in plain language (available − upcoming bills − savings, to next payday).
- The number updates after I add, edit, or delete an entry. *(Changed Dec 7, 2026: see ADR-0002)*
- If data is incomplete, the app shows uncertainty instead of a confident wrong number.

## EPIC 2 — Never miss a bill

### 2.1 Find bills automatically
**BDD:** Given I have recurring payments in my history, When the app analyzes my transactions, Then it lists recurring bills and lets me confirm, edit, or add one by hand.
- Recurring bills are detected with name, amount, and due date.
- I can confirm, edit, or delete a detected bill, and add one manually.
- Confirmed bills feed the safe-to-spend calculation.

### 2.2 Gentle reminders
**BDD:** Given I have a confirmed bill due soon, When I open the app from 3 days before through the due day, Then I see the bill in the "Due soon" list, and can mark it paid or "remind me later" in one tap. *(Changed Dec 7, 2026: see ADR-0005)*
- The bill shows in "Due soon" from 3 days before through the due day. *(Changed Dec 7, 2026: see ADR-0005)*
- One tap marks "paid"; one tap does "remind me later."
- Upcoming bills show on a calendar.
- Reminder wording is kind; ~~the notification preview shows no sensitive amounts.~~ *(Changed Dec 7, 2026: see ADR-0005. No notifications in this build; this comes back with email reminders.)*

## EPIC 3 — Pause before you buy

### 3.1 Pause-before-purchase check
**BDD:** Given I'm about to make a purchase, When I enter the amount in the pause check, Then I see what it does to today's safe-to-spend number, in kind wording, with a near-limit heads-up if relevant.
- The check shows the new safe-to-spend number after the purchase.
- A heads-up appears when the purchase would take me near or past my limit.
- No red "failure" styling or shaming language is used.

### 3.2 Wishlist with a waiting period
**BDD:** Given I want something but am not sure, When I add it to the wishlist with a waiting period, Then the app holds it and shows it in "Due soon" after the period, so I can decide on purpose. *(Changed Dec 7, 2026: see ADR-0005)*
- I can add an item with a chosen waiting period.
- After the period, the item shows in "Due soon" so I can decide. *(Changed Dec 7, 2026: see ADR-0005)*
- I can remove or buy from the wishlist at any time.

## EPIC 4 — Stop paying for unused subscriptions

### 4.1 See every subscription
**BDD:** Given I have subscriptions in my transactions, When the app analyzes them, Then I see all of them and their total monthly cost in one place.
- Subscriptions are detected and listed with amount and cadence.
- A clear monthly total is shown.
- I can remove something wrongly flagged as a subscription.

### 4.2 Catch charges before they hit
**BDD:** Given a free trial or yearly renewal is coming up, When I open the app in the 3 days before the charge, Then I see a warning in "Due soon" and simple steps to cancel. *(Changed Dec 7, 2026: see ADR-0005)*
- A warning shows in "Due soon" in the 3 days before a known trial-to-paid or yearly renewal date. *(Changed Dec 7, 2026: see ADR-0005)*
- Each subscription shows simple cancel steps.

## EPIC 5 — Calm, not shame

### 5.1 Kind by default
**BDD:** Given I overspent or haven't opened the app in a while, When I return, Then I'm met with a calm "welcome back" that resets my view in one step, with no red numbers or blame.
- No red/shame states anywhere, even when over budget.
- A one-step "welcome back" reset is available after a gap or a slip.
- Copy stays encouraging throughout.

### 5.2 Control the nudges
**BDD:** Given the "Due soon" list feels like too much or too little, When I open notification settings, Then I can choose which types show and how often, and set quiet hours. *(Changed Dec 7, 2026: see ADR-0005)*
- I can turn each reminder type on/off and set how often. *(Changed Dec 7, 2026: see ADR-0005)*
- During quiet hours, the "Due soon" list shrinks to one calm line. *(Changed Dec 7, 2026: see ADR-0005 and docs/architecture.md)*
- Settings take effect immediately.

## EPIC 6 — Account & data foundations

### 6.1 Sign up and sign in
**BDD:** Given I'm a new user, When I create an account and sign in, Then my session is secure and I can reset a forgotten password.
- Sign up, sign in, sign out, and password reset all work.
- Sessions expire and refresh securely; passwords are never stored in plain text.

### 6.2 Privacy and control
**BDD:** Given I care about my data, When I first sign up, Then I see a plain-words privacy screen, and I can export or delete all my data at any time. *(Changed Dec 7, 2026: see ADR-0002)*
- A plain-words privacy screen appears once, right after sign-up, and can be reopened under More → Your data. *(Changed Dec 7, 2026: see ADR-0002)*
- I can ~~disconnect a bank,~~ export my data, and delete all data — each in one place. *(Removed Dec 7, 2026: see ADR-0002)*
- Deletion removes my data from the database (subject to legal retention).
