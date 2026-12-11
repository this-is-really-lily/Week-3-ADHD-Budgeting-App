# ADR-0007: Keep people signed in with secure cookies, handled by the server

## Date and status
December 10, 2026. Accepted

## Context
Step 9 builds sign up, sign in, forgot password, and sign out (spec 6.1).
ADR-0004 chose Supabase Auth. Now we have to decide how the app remembers
that someone is signed in, and where sign-in code runs.

Things that matter here:
- **Rule 5 in CLAUDE.md:** every database call happens in server code,
  never in the browser.
- **Rule 4 and ADR-0003:** keys live only in `.env.local` and Vercel's
  settings, never in `NEXT_PUBLIC_` settings that reach the browser.
- **T3:** sessions expire and refresh securely.
- **Next.js 16:** the old "middleware" file is now called "proxy." Its own
  docs say proxy is only for quick checks; the real "who is this?" check
  must happen where the data is read.

## Options
- Option 1: Supabase in the browser, session saved in browser storage
  - Good:
    - The simplest setup, and the most common in tutorials.
  - Bad:
    - The browser would talk to Supabase directly, which breaks rule 5.
    - The key would have to be sent to the browser.
    - Browser storage can be read by any script on the page, so a
      session there is easier to steal.
- Option 2: Supabase's server tools (`@supabase/ssr`), with secure cookies
  - Good:
    - Only the server talks to Supabase (rule 5). Keys stay on the server.
    - The session is saved in a cookie the server sets and refreshes, as T3
      asks.
    - It's Supabase's official way to use sign-in with Next.js.
  - Bad:
    - More moving parts: a proxy file, server helpers, and server actions.
    - The forgot-password link must be opened in the same browser where it
      was asked for (a Supabase safety feature).
- Option 3: Build our own sign-in sessions
  - Good:
    - Full control.
  - Bad:
    - Writing our own security code is risky and against our security
      rules. Supabase already does this well.

## Decision
We will use **Option 2**.
- Forms send their answers to **server actions** (server code that a form
  calls). Only server actions and server pages call Supabase.
- `proxy.ts` refreshes the session cookie on every visit and sends
  signed-out visitors to Sign in. That's a quick check only.
- Every server page and action **also** checks who is signed in, with
  Supabase's verified `getUser()`, before reading or changing data.
- The keys are read only on the server, from `SUPABASE_URL` and
  `SUPABASE_PUBLISHABLE_KEY` in `.env.local` (no `NEXT_PUBLIC_` prefix). The
  service-role key isn't used for sign-in.

We chose this because it's the only option that keeps every database call on
the server, keeps keys out of the browser, and uses Supabase's own tested code.

## Consequences
**What gets easier**
- Sign-in follows the same "browser asks, server answers" path as
  everything else (docs/architecture.md).
- No key or session is readable by scripts in the page.

**What gets harder**
- Two places check who is signed in (proxy and the page or action). Both
  are needed, because proxy alone isn't safe enough.
- Signed-in pages read the cookie when someone visits, so with Next.js 16's
  "cache components" they show a short loading state while that happens.
- The reset link only works in the browser it was requested from, and
  (ADR-0006) only reaches Supabase team addresses for now.

**What we need to do next**
1. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to `.env.local` on your
   computer, and later to Vercel's settings.
2. Build the sign-in screens on this design.
3. Change this ADR's status to "Accepted" once it's approved.
