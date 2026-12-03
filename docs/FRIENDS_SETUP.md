# Real friends: Supabase setup

Hexagon works fully without a backend (friends are then simulated demos). To make friends real, connect a free
[Supabase](https://supabase.com) project.

How it works for a student:

1. Open **Friends → Create account** (email + password).
2. Tap the confirmation link in the email (if your project requires it), then sign in.
3. Pick a name. You now have a **6-digit friend code**, like a ride-share OTP.
4. Share the code. When a friend types it under **Add friend**, you're friends, instantly.

Because it's a real account, clearing site data or switching phones just means **signing in again**: the same code and
all your friends come back.

The app already contains your project URL and **publishable** key in `.env.production`. Those two values are meant to be
public. What's left is in the Supabase dashboard.

## 1. Install the database (required)

1. **SQL Editor → New query**.
2. Paste the entire contents of [`supabase/schema.sql`](../supabase/schema.sql) and click **Run**.
3. You should see "Success. No rows returned".

Safe to re-run, and it upgrades older versions of the script. Re-run it whenever `supabase/schema.sql` changes.

## 2. Set the redirect address (required for email links)

**Authentication → URL Configuration:**

- **Site URL:** `https://vismayvchandra.github.io/Hexagon/`
- **Redirect URLs:** add the same URL (and `http://localhost:5173/` if you develop locally).

Without this, the link in the confirmation or password-reset email goes to `http://localhost:3000` and shows a dead page.

## 3. Decide whether to require email confirmation

**Authentication → Sign In / Providers → Email → "Confirm email".**

| Setting | What happens | Needs |
| --- | --- | --- |
| **ON** (recommended) | Sign-up sends a confirmation link. People can't use an email address they don't own. | Working email delivery (see below). |
| **OFF** | Sign-up works instantly with no email. Anyone can register any address. For a small friends circle that's low-risk, since a real owner can still take the account over with "Forgot password". | Nothing. |

The app handles both automatically. **Your project currently has confirmation OFF** (auto-confirm). Turn it on when email
delivery is ready.

### About email delivery

Supabase's **built-in email sender is for testing only**. It is heavily rate-limited (a handful of emails per hour for the
whole project), and on many projects it only delivers to addresses on your own Supabase team. So it may work for you but
not for a friend. Test it by signing up with a friend's email: if they never get the email, you need your own sender.

For real users, set up custom SMTP: **Project Settings → Authentication → SMTP Settings**.
- *Gmail:* host `smtp.gmail.com`, port `465`, username = your Gmail address, password = a Google **App password**
  (Google Account → Security → 2-Step Verification → App passwords). About 500 emails a day, sent from your address.
- *Brevo or Resend:* free tiers, better for many users (Resend needs a domain you own to email other people).

Never paste an SMTP password or a secret key into the app, the repo, or a chat.

Also: **Authentication → Sign In / Providers → Anonymous sign-ins** can stay **off**. Hexagon doesn't use them.

## 4. Usage counts and the owner dashboard (optional)

The same `schema.sql` also adds anonymous usage counts and an owner-only dashboard. After re-running it (step 1):

1. Sign in to the app once with the account you want as owner (the app needs that account to exist).
2. **SQL Editor → New query**, paste this with **your own sign-in email**, and **Run**:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where lower(email) = lower('YOUR-EMAIL@example.com')
   on conflict do nothing;
   ```

   Don't commit your email anywhere: this statement is meant to be run once in the Supabase website, not saved in the project.
3. Reopen the app on that account. An **Admin dashboard** card appears on Home and in Settings. Anyone else who opens
   `#/admin` is refused by the server, not just hidden by the app.

What it counts: devices that opened the app, started or finished a session, built a car, installed the app or finished the
first-run welcome (a random id per device), and, from the database itself, accounts, confirmed emails, friend codes,
friendships, who shares status, who shares their hive and cars, how many of those have actually sent them (fewer than
"share" means some people haven't updated the app yet), car likes and cheers. Re-run `schema.sql` after updating the app
to see the newer numbers and to allow the welcome count.
What it never receives: names, subjects, topics, notes, study time or anything typed. People can switch the counts off in
Settings → Privacy (that also deletes their device's counts), and **Delete my friends data** removes the events tied to
their account. Events older than about 13 months are removed automatically.

Limits worth knowing: a "visitor" is a device, not a person; counts start the day this version goes live; ad blockers can
stop the counts; and because anyone can call the counting function, someone determined could inflate numbers (each device is
capped at 150 events a day, and repeated opens within 30 minutes count once).

## 5. Friend profiles, likes and cheers (re-run `schema.sql`)

Tapping a friend opens their profile: their honey cell count, bee rank and the cars they have built. Friends can like a car
(you see "3 friends like this" under your own cars) and send each other a one-tap **cheer** (Nice!, Keep going, On fire).
To switch it on for real accounts, re-run `supabase/schema.sql` once (step 1); until then profiles show an "needs the latest
setup SQL" message and everything else keeps working.

- **Who sees it:** only accepted friends. It is on by default, with one switch in Settings → Privacy ("Let friends see my hive
  and cars"). Switching it off deletes the shared copy straight away.
- **What is shared:** the honey cell count and the list of built car ids (with dates). Never sessions, subjects, topics or notes.
  Note the honey count is about total study time (12 cells is an hour), which is why it is a visible setting.
- **Storage:** one small row per person for the shared copy, about 100 bytes per like, and at most one cheer per pair of friends
  (a newer cheer replaces the older one; old ones are cleaned up automatically). Cheers are presets, so there is no free text
  to moderate. There is deliberately no chat.
- **Try it without Supabase:** in `?mockcloud=1`, sign up, add code `482913` (Ava), then tap her in the list.

## 6. Sign in with Google (optional, a few minutes)

The "Continue with Google" button is already in the app. It works as soon as Google is switched on in Supabase:

1. In the [Google Cloud console](https://console.cloud.google.com/) create a project (or use one you have), open **APIs & Services → OAuth consent screen**, choose **External**, give the app a name (Hexagon), your email as the support email, and save. Publish it ("In production") so anyone can sign in, not only test users.
2. Open **APIs & Services → Credentials → Create credentials → OAuth client ID**, choose **Web application**, and add this under **Authorised redirect URIs**: `https://<your-project-ref>.supabase.co/auth/v1/callback` (Supabase shows the exact address on its Google provider page).
3. Copy the **Client ID** and **Client secret** Google gives you.
4. In Supabase open **Authentication → Providers → Google**, switch it on and paste the Client ID and secret, then save.
5. In Supabase **Authentication → URL Configuration**, make sure your live address (for example `https://hexagon-gilt.vercel.app`) is in **Redirect URLs**. It already is if email links work.

Nothing else changes in the app. A Google sign-in creates the same kind of account as an email one (same friends, same dashboard row), and the name typed in the welcome becomes the friends name. If the button says Google sign-in "isn't switched on yet", step 4 isn't done.

## 7. Study reminders (push notifications)

This is what lets Hexagon send a real notification to a phone where the app is closed: "Your 5-day streak is waiting." It needs a push key, one small scheduled job, and a few minutes. Until it is set up the app keeps working and falls back to the older on-device reminder (installed Android Chrome only).

1. **Make the push keys.** In a terminal in the project folder run `npx web-push generate-vapid-keys`. It prints a **Public Key** and a **Private Key**. The public key is safe to share. The private key is a secret: only ever paste it into Supabase, never into the app, a chat or GitHub.
2. **Give the app the public key.** In Vercel, open the project → **Settings → Environment Variables**, add `VITE_VAPID_PUBLIC_KEY` with the public key (for Production), then **Redeploy**. Until this is set the reminder settings behave as before.
3. **Re-run `supabase/schema.sql`** in the Supabase SQL editor. It adds the `push_subscriptions` table and two functions.
4. **Create the sender.** In Supabase open **Edge Functions → Deploy a new function → Via Editor** and name it `send-reminders`. It has two files. Paste the whole of `supabase/functions/send-reminders/index.ts` into `index.ts`, then click **Add File**, name it `logic.ts`, and paste in `supabase/functions/send-reminders/logic.ts`. Deploy. Open the function's settings and switch **Verify JWT off** (the schedule calls it with a secret instead of a login). If two files are a hassle, paste the single file `supabase/functions/send-reminders/single-file.ts` into `index.ts` instead and add nothing else (it is `index.ts` and `logic.ts` joined; `node scripts/bundle-function.mjs` rebuilds it). If the test in step 7 fails, open the function's **Logs** tab: the error is written there.
5. **Add its secrets** (Edge Functions → **Secrets**):
   - `VAPID_PUBLIC_KEY`: the public key from step 1
   - `VAPID_PRIVATE_KEY`: the private key from step 1
   - `VAPID_SUBJECT`: `mailto:` plus your email, for example `mailto:you@example.com`
   - `CRON_SECRET`: any long random string you make up (30 or more characters)
6. **Schedule it every hour.** In the SQL editor run this, putting your own secret from step 5 where it says so:

   ```sql
   create extension if not exists pg_cron;
   create extension if not exists pg_net;
   select cron.schedule('hexagon-reminders', '5 * * * *', $$
     select net.http_post(
       url := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/send-reminders',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'PASTE_YOUR_CRON_SECRET'),
       body := '{}'::jsonb
     );
   $$);
   ```

7. **Try it.** On a phone, open the app, go to **Settings → Notifications**, switch notifications on and allow them. Then call the function by hand to see the result (it answers with how many it checked and sent):

   ```powershell
   Invoke-RestMethod -Method Post -Uri "https://YOUR-PROJECT-REF.supabase.co/functions/v1/send-reminders" -Headers @{ "x-cron-secret" = "PASTE_YOUR_CRON_SECRET" }
   ```

   A reminder only goes out at the hour the student chose (6 pm by default), once a day, and only if they haven't studied yet that day. To test sooner, set "Remind me from" to the current hour in Settings.

**On iPhone** push only works once the app is added to the Home Screen (iOS 16.4 or later). The app already suggests this after a first session.

**What is stored:** for each device that turns reminders on, the browser's push address, the hour, the first name, the streak, the number of streak freezes and the last day studied. Never what was studied. Turning reminders off in Settings, or "Delete my friends data", removes it. It is described on the privacy page.

## 8. The class league (re-run `schema.sql`)

The class league (divisions, groups of 20, promotion and demotion every Monday) lives in the same `supabase/schema.sql`. Re-run the whole file after updating the app; it is safe to run again. Nothing else to set up: a week is settled by the first person who opens the league six hours after it ends (Monday 06:00 UTC), so there is no scheduled job.

- Honey for a week can't exceed 160 cells a day, non-stop focus since the week began, or a whole week; it can only grow about as fast as time passes. This keeps the table believable if someone fiddles with their phone.
- The crash screen records an anonymous `app_error` event (at most one an hour per device), shown on the owner dashboard as "Crash screens". It needs the re-run to be recorded.
- Tidy-up is automatic: usage events older than about 13 months are deleted, and so are league results older than about four months.

### Changing the reminder secret (`CRON_SECRET`)

Do this if the secret was ever shared or is short. Make a new one in PowerShell (it prints a random 40-character string), then:

1. Supabase, Edge Functions, Secrets: replace `CRON_SECRET` with the new value.
2. In the SQL editor, run `select cron.unschedule('hexagon-reminders');`, then create the schedule again from section 7 with the new secret in the `x-cron-secret` header.
3. Test with the `Invoke-RestMethod` line from section 7. It should answer, not say "Not allowed".

## 9. Study timer events (re-run `schema.sql`)

The setup SQL adds a table, `timer_events`, and a function, `log_timer_event`. Together they keep a small trail for every study session: it started, paused, resumed, was seen open now and then (about every five minutes), a countdown ran out, it was finished by hand, Hexagon asked about it after it was left behind, the student chose, it was saved or thrown away, and whether its sync to the account worked. Each row has the session's id, times, the minutes counted, the timer type, where it was started from and how it ended. Never a subject, topic, note or name.

- **It only adds.** The old `events` table and `log_event` keep working exactly as before. The one edit to an old function is that `forget_device` now also deletes a phone's timer events, so switching usage counts off removes them.
- **It is safe to repeat.** Every event has an id, and the same id is ignored. A phone can send at most 800 a day, and rows older than about 13 months are removed.
- **Re-running the SQL is safe.** Nothing is deleted and no column is changed. An app that is not updated yet simply sends nothing.
- **See the numbers.** `supabase/timer_metrics.sql` is one read-only query that answers: who started, whose first session was saved, how sessions ended, how many were recovered, how long stopwatches were left, credited focus time, countdowns that reached zero, return days, where sessions start from, sync failures, abandoned sessions and blocked duplicates. Paste it into the SQL editor. It changes nothing.

## Keys: what is safe

| Key | Where it lives | Safe in the app? |
| --- | --- | --- |
| Project URL | `.env.production` | Yes |
| Publishable key (`sb_publishable_…`) | `.env.production` | Yes. Designed to be public. Grants nothing by itself. |
| **Secret key (`sb_secret_…`)** | Nowhere in this repo | **No, never.** It bypasses all security rules. If it was ever pasted into a chat or committed, regenerate it under **Project Settings → API Keys**. |

## Try it

1. Deploy (push to `main`, or `npm run build` and host `dist/`).
2. On two devices, open **Friends**, create accounts, and pick names.
3. On one device tap **Add friend** and type the other's code. You're friends right away. The other device shows a
   "…added you as a friend" notice within about 20 seconds.
4. In **Settings → Privacy**, turn on "Let friends see when I'm studying" on both. Start a session on one and watch it
   appear on the other within about 20 seconds.
5. Sign out in **Settings → Friends**, clear the site's data, sign in again, and check your code and friends are back.

## How it stays safe

- Whoever has your code can add you, like handing over an OTP. So: wrong guesses are limited to **8 per hour per account**,
  you can **replace your code any time** (Friends → Replace my code; existing friends stay), and friends can be removed by
  either side.
- Your study data (sessions, subjects, notes, exams, cars and goals) is **saved to your own account, and only visible to it,
  while you are signed in and "Keep my study data in my account" is on** (Settings → Account). Friends never see it. The server
  holds: your email (for sign-in), display name, friend code, friendships, your current status, that one private study-data
  copy, and (unless you switch it off) anonymous usage counts such as "opened the app" with a random device id. Whoever runs the
  Supabase project can technically read the database, like with any app, so say that plainly if you promise privacy to people.
- Status is **on by default** in the app (new installs), and the sign-up step says so. Only your friends see it, and each person can switch it off in
  Settings → Privacy. The subject stays hidden unless they also turn on "Also show my subject". The server enforces both, not just the app.
  People who had already chosen (or never touched it before this change) keep their saved setting; nobody is switched on retroactively.
- Status expires on its own: a few minutes after the app closes, friends see you as offline.
- **Settings → Friends → Delete my friends data** removes your name, code, friendships and status from the server. (Your
  email account itself stays, and can be removed from the Supabase dashboard under Authentication → Users.)

## Things to know

- **Study data syncs through your account.** It is one document per account (`public.user_data`), merged on each device so
  nothing is lost; see `src/cloud/syncMerge.ts`. It needs the latest `supabase/schema.sql` (step 1). If you have not re-run it,
  Settings → Account says "Syncing needs the latest setup SQL" and everything keeps working on the device.
- A different account signing in on a device does not inherit the previous account's data. A safety copy of the previous data
  is kept in the browser's storage under `hexagon.v1.other-account`.
- **iPhone home-screen app:** an email link opens in Safari, not in the installed app. That's fine: after you tap the
  confirmation link, go back to the app and sign in with your password.
- 6-digit codes can be guessed (1 in a million per try), which is why guesses are rate-limited. If you expect a lot of
  users, make codes longer: change `lpad(..., 6, '0')` and the `^[0-9]{6}$` checks in `supabase/schema.sql`, and the code
  helpers in `src/cloud/presence.ts`.
- Not built yet: blocking/reporting, true real-time updates (it polls every ~20 seconds).

## Troubleshooting

- **Link goes to `localhost:3000`** → step 2 (Site URL).
- **"Email link was already used or has expired"** → mail apps sometimes open links first. If you just signed up you're
  probably already confirmed: sign in with your password. Otherwise tap **Forgot your password?** for a fresh link.
- **A friend never gets the confirmation email** → built-in sender limits (see above), or turn "Confirm email" off.
- **"The friends database isn't set up yet"** → step 1.
- **No Admin dashboard card, or "needs the latest setup SQL"** → re-run `supabase/schema.sql` (step 1), then do the owner step (step 4) while signed in with the same email you use in the app. The numbers are empty until people open the new version.
- **"Wrong email or password"** → use **Forgot your password?** on the Sign in tab.

## Local development

`npm run dev`, then open `http://localhost:5173/?mockcloud=1`. An in-memory fake server (development builds only) lets you
try friends without a Supabase project. Sign up with any email; the "confirmation" happens by itself after 3 seconds (use an
email containing `+instant` to skip it). Test friend codes: `482913` (Ava, studying), `715204` (Ben, online), `690138`
(Chloe, finished). To see the owner dashboard with made-up numbers, sign up with an email containing `admin`, for example
`admin+instant@example.com`.
