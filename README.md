# Pace

A personal task manager and daily planner built for a static Vercel site and a hosted Supabase project.

## 1. Set up Supabase

1. Sign in to [Supabase](https://supabase.com/dashboard), click **New project**, choose your free organization, enter **Pace**, generate and save a database password, pick a nearby region, then click **Create new project**. Wait for provisioning.
2. Open **SQL Editor → New query**. Paste the entire [migration](supabase/migrations/001_pace.sql) and click **Run** once on the fresh project. The migration creates three tables, owner-only RLS, the sync function, update triggers and the Realtime publication memberships.
3. Open **Database → Publications → supabase_realtime**. Verify **tasks**, **categories** and **focus_sessions** are enabled. If a switch is off, enable it. To verify in SQL Editor, run the query below. Expect three rows with RLS and Realtime both true.
4. Open **Authentication → Sign In / Providers → Email** and enable email authentication. Under **Authentication → Users → Add user → Create new user**, enter your email and a password, select **Auto Confirm User** and create the account. Under **Authentication → Sign In / Providers → User Signups**, turn off **Allow new users to sign up** and save. Pace uses the same email and password on each device.
5. Open **Authentication → URL Configuration**. Set **Site URL** to `http://localhost:5173` for development. Under **Redirect URLs**, click **Add URL**, enter `http://localhost:5173/`, and save. After deployment, update these settings as described below.
6. Click **Connect** in your project and copy the **Project URL**. Open **Settings → API Keys** and copy the publishable key, or the legacy **anon** public key. Copy `.env.example` to `.env.local` at the repository root. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` respectively. Only the public client key belongs in Vite.

```sql
select t.tablename, t.rowsecurity as rls,
       exists (select 1 from pg_publication_tables p
               where p.pubname='supabase_realtime' and p.schemaname=t.schemaname
                 and p.tablename=t.tablename) as realtime
from pg_tables t where t.schemaname='public'
  and t.tablename in ('tasks','categories','focus_sessions');
```

Dashboard references: [Realtime](https://supabase.com/docs/guides/realtime/postgres-changes), [auth configuration](https://supabase.com/docs/guides/auth/general-configuration), [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).

## 2. Run auth and data access

Install Node 22.12+ and run `npm ci`, then `npm run dev`. Open the localhost address printed by Vite. Sign in with your confirmed account, refresh, and check that the session persists. Run `npm run build` for strict type checking and a production build. A fresh account starts with an empty planner.

## 3. Test tasks

Run `npm run dev`. Open Tasks, press **N**, enter a title and save. Use **Add details** for a due date, repeat rule and notes. Open the task to add a subtask, snooze it, edit it, or delete it and use **Undo**. Press **/** to search. Complete a repeating task and inspect the next due date. Run `npm test` for smart-group and recurrence tests.

## 4. Test the planner

Run `npm run dev` and open Today. Add tasks with **Add to today**, choose up to three priorities, and drag a task onto an hour. On a phone, tap the hour and choose the task and duration. Open **End-of-day wrap-up** and move an unfinished task to tomorrow. Verify its deadline and time block in Tasks.

## 5. Test focus and stats

Run `npm run dev`. Select a task under **Today → Focus session**, start the timer, refresh and check its remaining time. Choose **Finish and log** to record elapsed seconds or let it finish automatically. A short break is available after a work interval. Complete a task, then open Stats. Weeks start Monday. The streak counts consecutive local dates with a completion, starting yesterday if today is still empty.

## 6. Test offline, Realtime and installation

Run `npm test`, then `npm run build` and `npm run preview -- --port 4173`. Sign in online at `http://localhost:4173` once and allow the service worker to finish installing. In Chromium DevTools, **Application → Service Workers** shows the active worker. Under **Network**, select **Offline**, reload, add or edit a task, reload again, and verify it is still there. Switch to **No throttling**, wait for **Synced**, then check the same account in a second browser. Test soft deletion and a conflict by editing the same task offline on A and later on B before reconnecting A.

Pace stores each account's pending batches and records in IndexedDB. A batch is committed locally before it appears in the UI. Each reconnect replays batches with their original edit times, then pulls paginated changes. Postgres assigns a per-write sequence under an owner lock. This sequence is the incremental sync watermark, so an offline edit with an old wall-clock timestamp can still reach every device. `updated_at` chooses the winning row. Keep device clocks set automatically. Realtime wakes the pull loop on all three tables, with catch-up on foregrounding, resubscription and a 30-second retry. Supabase outages leave the queue intact. The app must be open to replay it.

Use the deployed HTTPS URL for installation on phones. On iPhone open Safari, tap **Share → Add to Home Screen → Add**. In Chrome or Edge use the address-bar install icon or the browser menu's **Install** option. Open Pace and sign in online once per installation before going offline. Browser storage clearing removes local data including unsent edits.
