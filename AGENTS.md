# Pace project handoff

Last updated 2026-12-09. Read this file before continuing. Use README.md for Supabase dashboard setup, checkpoint smoke tests, and Vercel deployment instructions. Check current files and remote state before acting on this snapshot.

## Product and architecture

Pace is a single-user personal task manager and daily planner for laptop and phone, with hosted sync across networks, offline use, and PWA installation. The user owns the Supabase free-tier project and wants a static Vercel deployment.

The agreed stack is Vite, React, strict TypeScript, Tailwind CSS, Supabase Auth/Postgres/Realtime, TanStack Query, IndexedDB via idb, zod validation and vite-plugin-pwa. Application data access uses supabase-js with owner-scoped RLS. Ask before a major product or architecture decision outside the agreed specification.

## Repository and checkpoint workflow

- Workspace is D:\PROJECT\PROJECT\Personal-analytic.
- Origin is https://github.com/bhaikar/Personal_Pace.git and the branch is main.
- Implementation checkpoints ended at e2d6c5d. Commit 43850b0 added initial agent guidance. This handoff is a subsequent documentation checkpoint.
- After every checkpoint, run relevant tests and npm run build, fix failures, update documentation as needed, commit, push to origin/main, and verify the remote commit. Tell the user what changed, how to test it, and whether the push succeeded.
- Inspect the diff and stage explicit paths. Preserve unrelated user edits.
- The user explicitly requested that pace-private.txt and its .gitignore change stay local. Preserve both. Keep that file's contents out of documentation, commits, tool output and messages.
- .env.local and other .env files are ignored. .env.example is tracked and must have empty placeholder values. Keep keys out of commits and tool output.
- Git commands in the sandbox may report dubious ownership. A command-scoped safe.directory for this workspace has worked. Git writes and network operations have required approved escalation in this environment.

## Resume here

The hosted schema is installed in project lbmddwfgkpyasseczzoc. MCP migration history records 20261208214914 (`pace`) and 20261208214959 (`pace_client_grants`). Use follow-up migrations for changes. The first migration requires an empty schema.

1. The owner account is confirmed, email authentication is enabled and public signups are disabled, verified on 2026-12-09. The owner signed in privately and Pace reached Synced. Session persistence across reload passed.
2. Hosted UI checks passed for task creation and edits, two tabs sharing an edit, soft deletion and Undo. External database edits appeared without reload for tasks and categories. A focus session logged through Pace reached Postgres, and external duration and tombstone updates changed Stats. The UI reported Realtime connected. The two browser tabs shared origin storage, so independent-device verification remains pending.
3. Hosted offline replay and conflict convergence passed on 2026-12-09. A temporary test route served the production shell from its service-worker cache with outbound connections blocked for that document. The signed-in app showed Offline. A new task and a rename survived a reload. A hosted read confirmed the new task was absent and the original title still present. A separate database session then applied a newer rename. Opening the normal planner URL restored connectivity. Pace reached Synced, uploaded exactly one queued task and displayed the newer hosted title. Postgres retained the newer title and its change sequence. Both verification tasks were soft-deleted. This exercised replay on reopening the app, with a database session as the concurrent writer. Physical two-device testing and checking the development redirect URLs remain available as separate checks.
4. Vercel deployment remains pending. Follow the README when deployment is authorized, set both Vite environment variables, and add the actual production origin to Supabase Site URL and redirect settings.

## Supabase connection and environment

- Project reference is lbmddwfgkpyasseczzoc and URL is https://lbmddwfgkpyasseczzoc.supabase.co.
- Global Codex MCP server name is supabase, using streamable HTTP at https://mcp.supabase.com/mcp. Its query parameters select this project and features docs,account,database,debugging,development,functions,branching,feedback,notebooks.
- Live MCP project URL, catalog reads and migrations succeeded during the hosted database checkpoint.
- Optional supabase/agent-skills installation has not been performed.
- The public client key in ignored .env.local was accepted by the project's Auth settings endpoint. Keep .env.example values empty.
- The development server was replaced with production preview on port 5173 for the hosted PWA tests. Check the listener before starting another instance. To resume development, stop only that preview process and run npm run dev -- --host 0.0.0.0.
- The hosted catalog verified all three owner RLS policies, authenticated read/insert/update grants, sync indexes, stamp triggers, Realtime memberships and the security-invoker RPC with if_absent support. Migration 002 removes broader hosted default privileges on the sequence and trigger function. The security advisor returned zero findings after migration.
- The later account/sync security advisor check reported Auth leaked-password protection disabled. No Pace table or RPC finding was returned. See https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection.
- A rolled-back hosted SQL check under the authenticated database role verified RPC writes, direct-update timestamp and sequence assignment, stale-write rejection, if_absent preservation and a soft delete. This preceded owner account creation. See Resume here for subsequent authenticated UI checks.

## Implemented features

- Persisted email/password sessions and cached identity for offline use.
- Fast title-first task creation, details, notes, due datetime, low/med/high priority, categories, subtasks, editing, snooze, soft delete and undo.
- Search, category/priority filters, smart groups Overdue, Today, Upcoming, Someday and Snoozed, plus Done.
- Daily/weekly recurrence and custom RRULE with COUNT/UNTIL handling. Completion generates a deterministic successor UUID. Conditional insert preserves a successor already edited on another device.
- Today view, up to three priorities, desktop drag-and-drop time blocks, tap-to-schedule on phones, and end-of-day completion or move-to-tomorrow.
- Persistent focus timer, logged work intervals and an optional five-minute break. Timer state is local to the device. Logged sessions sync.
- Daily/weekly completions, local-date streak and focus minutes. Weeks start Monday.
- Settings for category creation/removal, system/light/dark appearance, JSON export/import validation and restore confirmation, and device sign-out.
- Desktop sidebar, mobile bottom tabs, large controls, N for new task and / for search.
- PWA manifest, PNG icons, production service worker and static shell precaching.

## File map

- src/app/App.tsx wires navigation, workspace context, editing and undo. Dialog.tsx supplies native dialogs, and theme.ts controls appearance.
- src/features/Auth.tsx handles sign-in and identity. Tasks.tsx implements task rows/editing. Today.tsx implements priorities, timeline and wrap-up. Focus.tsx persists timers. Stats.tsx and Settings.tsx implement the remaining screens.
- src/data/model.ts holds zod schemas/types. client.ts creates the Supabase client from VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
- src/data/queue.ts implements IndexedDB snapshots, mutation batches, optimistic projection, merge and replay. store.ts connects TanStack Query, Supabase RPC and Realtime.
- src/lib/tasks.ts provides local dates, smart groups and recurrence. backup.ts validates relationships and restores records for the same account.
- supabase/migrations/001_pace.sql contains the schema and RPC. 002_pace_client_grants.sql narrows client privileges. README.md contains setup, deployment and checkpoint testing instructions.
- tests/tasks.test.ts and tests/queue.test.ts cover domain and sync behavior.
- vite.config.ts configures React, Tailwind, chunks and PWA generation. vercel.json configures static output and service-worker cache headers.

## Data and sync behavior

Read model.ts and the SQL for the full fields. Primary tables are tasks, categories and focus_sessions. Records have a client UUID and user_id. Tasks and categories use tombstones. Focus sessions also have updated_at and deleted_at for the shared sync and backup path.

The migration adds owner policies using auth.uid(), restricts anonymous access, grants authenticated select/insert/update, and uses composite foreign keys to prevent cross-owner relationships. Normal client operations use soft deletion.

pace_apply is a security-invoker RPC. Each queued batch is transactional, retains RLS, compares updated_at for last-write-wins conflicts, and enforces the three-priority limit after concurrent offline pins. The stamp trigger assigns change_seq and updates updated_at for direct updates that leave its value unchanged. The RPC preserves original client edit timestamps for conflict resolution.

Incremental pulls use per-table change_seq cursors so accepted offline writes with older wall-clock timestamps remain discoverable. Preserve this distinction when maintaining sync. Owner advisory locks serialize server writes. Replay sends queued batches, fetches paginated deltas and acknowledges batches only after successful catch-up. Failure leaves persisted edits available for retry.

Realtime events on all three tables wake the pull loop. Catch-up also runs on foreground, subscription recovery, reconnect and a 30-second interval. BroadcastChannel and Web Locks coordinate tabs where supported. Replay requires an open app. Device clock accuracy affects conflict ordering.

Offline use requires opening and signing into each installation online once. Test service-worker behavior with a production build under preview or HTTPS hosting. Clearing browser storage removes pending edits.

## Commands and verification history

Use Node 22.12 or newer. Run npm ci when dependencies need installation, npm run dev for development, npm test for automated checks, npm run build for strict TypeScript and production output, and npm run preview -- --port 4173 for production PWA testing.

Last completed verification before this handoff:

- All 12 tests passed, as did strict TypeScript and the production PWA build.
- A temporary isolated PGlite harness tested migration execution, RPC behavior, stale-write rejection, priority cap and owner isolation. Hosted Supabase was not part of that check.
- A temporary headless Edge harness against a local test endpoint tested sign-in, priorities, time blocks, focus logging, categories, backup round trip, dark mode, mobile overflow, offline reload and reconnect replay. Hosted Auth and online sync were subsequently checked through the current browser as recorded above.
- Temporary harnesses were outside the repository. The committed tests and README manual checks are available to the next chat.

Report hosted verification separately from local results. Update this file when completing Supabase setup or deployment so later chats can resume accurately.
