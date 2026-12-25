# Pace project handover

Start here, then use [AGENTS.md](AGENTS.md) for project rules and historical evidence and [README.md](README.md) for the operating procedures. This snapshot describes application commit `fad50b9` on `main` in [bhaikar/Personal_Pace](https://github.com/bhaikar/Personal_Pace). Later documentation commits may be ahead of this baseline. Verify the branch, builds and deployed resources before acting.

## 1. Product and objectives

Pace is a single-owner task manager, daily planner and personal dashboard. The same React app runs in a PC or phone browser, as an installable offline PWA and inside the Android app. The owner wants quick capture, planning, focus, progress tracking and private integrations across networks without operating a server. Priorities are durable offline edits, owner isolation, safe mobile upgrades and low running cost. Hosted Supabase supports independent clients. The laptop only needs to run Vite during local web development.

## 2. Current state

| Area | Last established state |
| --- | --- |
| Git | Clean at inspection. Local and remote main matched `fad50b9`. Beta was at `8fc0699`. Treat beta as a separate release channel. |
| Android | `com.personal.pace`, 1.3.0, versionCode 5, minimum OTA code 5. [Signed release](https://github.com/bhaikar/Personal_Pace/releases/tag/android-v1.3.0-5) and [build](https://github.com/bhaikar/Personal_Pace/actions/runs/50886995517) passed. APK checksum, signer continuity with code 4, package ID and music service verified. |
| Web and OTA | [Production 1.3.0+30](https://github.com/bhaikar/Personal_Pace/actions/runs/50886985956) passed and published at the application baseline. Check Actions for later sequences. Vercel is supported, with no confirmed deployment. OTA publication and website hosting are separate. |
| Backend | Existing hosted Auth, database, Realtime, private OTA Storage and Calendar functions. Initial provisioning is complete. Live account access must be verified separately after switching accounts. |
| Next decision | V4 Part C, Slack mentions, is **planned only**. The owner requested a plan and an approval pause. |

## 3. Delivered milestones

- Core planner — email/password sign-in and recovery, categories, deadlines, priorities, subtasks, recurring tasks, snooze, smart groups, search, filters, undo, top three priorities, time blocks, wrap-up, focus logging, statistics and JSON backup.
- Goals — SVG coin jars, custom deposits, milestone presets and celebrations, goal lifecycle, pace, streaks and Today shortcuts. Progress derives from live check-ins. Completing a linked task adds one automatic deposit. Undo reverses it. Preserve the server and client rules together.
- Everyday Tools V3 — Home dashboard, Notes with drafts and conflict handling, checklists, timers and Pomodoro alerts, study sessions, clocks, weather and synced preferences. Slate and Terminal support light and dark themes.
- Android — session storage, back navigation, safe areas, haptics, alarms, network and lifecycle integration. Coin Jar, Today’s Focus and Notes widgets use local snapshots. Notes shows up to three live unpinned notes ordered through Notes → Widget order. Pinning excludes a note from widget content. Focus starts or opens a timer.
- Delivery — signed Android releases, encrypted web updates with signed manifests, production and beta, compatibility checks, safe activation and rollback.
- V4 A — read-only ICS Calendar, multiple sources, month and agenda views, Home Up next, Today blocks and event-to-task creation. Preserve the event reference line in task notes.
- V4 B — universal Android media sessions, approved for Spotify Free, YouTube Music and other compatible players. Settings → Integrations → Now Playing, Home, More and `:music`. Opt-in notification access permits session discovery. Use only exposed controls and bounded embedded artwork. Disconnect disables Pace access for the owner. Manage access opens Android revocation.

## 4. Current milestone and approval boundary

Part B shipped. Real-device checks remain in section 15. **Wait for explicit Part C approval before coding.** Ask which Slack workspace applies (personal owner, company or college member, or multiple). Multiple workspaces require revisiting connection identity and uniqueness before implementation.

Proposed Slack work, all pending:

1. C1 — owner-run SQL for `slack_mentions`, `slack_connections` and service-only `slack_secrets`. Include owner RLS, indexes, update triggers and Realtime for readable rows. Add JWT-verified `slack-connect`, `slack-sync` and `slack-disconnect` using Calendar’s security helpers. Revoke access and purge secrets and caches on disconnect.
2. C2 — Slack OAuth v2 with user scopes only. Start with `search:read` and use `users:read` only if necessary for names. Keep tokens encrypted server-side. Plan PKCE, single-use state, system browser, Android callback, localhost and HTTPS web redirects, rotating tokens and clear admin-approval errors. A native callback requires a new signed APK. Music uses media sessions and provides no OAuth implementation to copy.
3. C3 — `search.messages` for direct mentions of the connected Slack ID. Verify query behavior against known mentions, parse exact IDs, deduplicate by workspace, channel and message timestamp, preserve read flags across refreshes and cap snippets at 280 characters. Cache per owner, use Realtime, refresh manually and roughly every five minutes while active. Respect 429 Retry-After. Slack search filters and grouped results can omit matches.
4. C4 — Home unread count and latest three, More → Mentions, desktop navigation and `:mentions`. Show author, channel, time, snippet, Pace read/unread, Open in Slack and a task draft titled “Reply to {author}” with permalink in notes. Slack access is read-only. Keep integration exports metadata-only.
5. C5 — test parsing, deduplication, snippets, read state, task mapping, authorization, offline behavior and device flows. Document setup and deployment. Check [Slack search](https://docs.slack.dev/reference/methods/search.messages/), [PKCE](https://docs.slack.dev/authentication/using-pkce/) and workspace policy again before implementation. Workspace permission, actual query results and redirect registration are unverified.

## 5. Technology stack

- Node.js 22.12+ and npm lockfile, Vite 7, React 19, strict TypeScript 5.9, Tailwind CSS 4, Lucide React and JetBrains Mono. PWA via vite-plugin-pwa and Workbox.
- TanStack React Query 5, idb 8, IndexedDB, Web Locks, BroadcastChannel, Zod 4, rrule and UUIDs. Supabase JS 2, Auth, Postgres, RLS, PostgREST, Realtime, Storage and Deno Edge Functions. Calendar uses ical.js. Open-Meteo supplies weather.
- Capacitor 8 for Android, Java/Kotlin, JDK 21, Gradle wrapper, Android SDK 36, App, Preferences, Network, local notifications, geolocation, haptics, status bar, splash, keep-awake, custom plugins and Capgo updater pinned to 8.54.6 in manual mode. Android is the only native target.
- Vitest 3, fake-indexeddb, Deno tests and Android JUnit. GitHub Actions handles CI, signing and publication. Optional Vercel serves static `dist`.

## 6. Architecture and data flow

1. `src/main.tsx` mounts the app. Auth restores a session from web localStorage or Android Preferences. After one online login an offline installation can recover its cached identity. The Android WebView skips PWA service worker registration.
2. The owner workspace renders optimistic changes from the local snapshot and durable pending operations. `queue.ts` persists them in IndexedDB. `store.ts` coordinates TanStack Query, Web Locks and BroadcastChannel. `push.ts` selects the write path. Generate UUIDs before network access.
3. On reconnect replay pending writes, fetch changes, merge and acknowledge after catch-up. The original six tables use transactional `pace_apply`. Compare timestamps for conflicts, use per-table `change_seq` cursors where available and paginated reads including tombstones elsewhere. V3 writes use conditional retries. Settings merge fields independently. Notes preserve stale drafts for user resolution.
4. Realtime wakes the pull loop. Foreground, reconnect and a 30-second interval provide catch-up. Keep Pace open for queue replay. A Synced label and an active Realtime subscription are distinct checks.
5. Calendar uses a separate IndexedDB cache and Realtime subscription. Foreground, open, manual and 15-minute refresh invoke hosted functions. Private feed URLs bypass the offline queue. Widgets consume bounded device snapshots. Active timers and playback stay local.

## 7. Repository map

| Path | Responsibility |
| --- | --- |
| `src/app/` | App shell, shared UI, dialogs, palette, themes, workspace, timers, alerts, back handling and widget publication |
| `src/data/` | Client, schemas, preferences, mobile adapters, queue, push, store and Calendar |
| `src/features/` | Screens, including `goals/`, `calendar/`, `integrations/` and `music/` |
| `src/lib/` | Pure task, goal, coin, timer, study, weather, backup, playback and widget logic |
| `src/updates/` | Update verification, runtime, device bridge and Settings panel |
| `src/tokens.css`, `src/terminal.css`, `src/style.css` | Design tokens and shared styles |
| `android/app/src/main/` | Manifest, resources and `java/com/personal/pace/` native code including MusicBridge, WidgetBridge and PaceUpdates |
| `native/` | Immutable native API snapshots by versionCode |
| `supabase/` | SQL, function config and `functions/_shared/` plus one directory per endpoint |
| `scripts/` and `.github/workflows/` | Guard, setup, signing, rehearsal, publishing, OTA and APK jobs |
| `assets/`, `public/`, `docs/` | Source artwork, static assets, design references |
| `tests/`, `supabase/functions/`, `android/app/src/test/` | Web, Edge and native tests |
| `vite.config.ts`, `capacitor.config.json`, `vercel.json` | Build, packaging and static deployment settings |
| `dist/`, `android/app/build/`, `.android-tools/` | Generated artifacts and optional local tooling. Keep out of commits. |

## 8. Database inventory

The common owner is the authenticated Supabase user. Enforce owner isolation and same-owner references. Normal app deletes use tombstones. See `src/data/model.ts` for field validation and `src/lib/backup.ts` for import relationships.

| Tables | Relationships and invariants |
| --- | --- |
| `categories`, `tasks`, `focus_sessions` | Tasks can reference a category, parent task and goal. Focus sessions reference a task. The RPC protects the three-priority limit. |
| `goals`, `goal_checkins`, `milestones` | Check-ins and milestones belong to goals. Optional task reference identifies automatic deposits. Derive balances and reconcile reached and completed states idempotently. |
| `notes`, `checklists`, `checklist_items` | Independent notes and checklists. Items reference their checklist and have sortable positions. |
| `study_subjects`, `study_sessions`, `user_settings` | Sessions may reference a subject. One settings row per owner holds JSON preferences and field timestamps. |
| `calendar_sources`, `calendar_events` | Owner-readable source metadata and cached occurrences. Events reference sources and carry UID and occurrence identity. Edge functions own writes. |
| `calendar_source_secrets`, `integration_rate_limits` | Service-only encrypted links and rate accounting. Keep these out of client policies, Realtime and backups. |

**Rebuild gap** — The four scripts under `supabase/migrations/` cover the original six collections. The hosted V3 tables were installed separately. The six-table Everyday Tools SQL referenced in README is missing from the tracked migrations. Before rebuilding elsewhere, obtain reviewed schema-only definitions including triggers, grants, RLS and publication membership. Calendar and OTA SQL live separately. Never replay setup against the existing project as a startup step.

## 9. API and service map

Use the SDK and existing helpers. There is no application server process to start.

| Interface | Caller and responsibility |
| --- | --- |
| Supabase Auth `/auth/v1/` | `src/data/client.ts` and Auth screen handle sign-in, session refresh, sign-out and password recovery. Check allowed redirect origins before testing recovery. |
| PostgREST `/rest/v1/<table>` | Owner reads and conditional V3 writes through supabase-js. Enforce RLS even with a public client key. |
| POST `/rest/v1/rpc/pace_apply` | Transactional batch of core and goal changes. Preserve the `changes` payload and retry semantics. |
| Realtime `/realtime/v1/websocket` | Owner subscriptions trigger reconciliation, including separate Calendar refreshes. |
| POST `/functions/v1/calendar-add` | Validate and test a source, encrypt its URL and perform initial import. |
| POST `/functions/v1/calendar-sync` | Refresh feeds, expand recurrence, reconcile occurrences and update source sync state. |
| POST `/functions/v1/calendar-remove` | Disconnect sources and clear secrets and cached events. |
| `pace_calendar_limit`, `pace_calendar_commit` | Internal rate check and guarded database commit for Calendar. |
| Storage `/storage/v1/` | Restricted CI identity publishes to private `pace-updates`. Owner sessions obtain short-lived downloads for Android. |
| Open-Meteo `/v1/search` and `/v1/forecast` | City search and forecasts. GPS is optional. Keep provider attribution. |

All Calendar endpoints use `verify_jwt`, authenticated owner lookup, allowlisted browser origins, bounded input, Zod, per-user limits and sanitized failures. Keep feed URLs private. Preserve HTTPS destination validation through DNS and redirects, time and size limits, date-only semantics and the rolling occurrence window. ICS providers may lag by hours.

## 10. Infrastructure and persistence

No tracked Dockerfile, Compose stack or project-managed Docker volumes. Normal development uses hosted Supabase. Local Docker is unnecessary for the documented hosted deployment. A separate local Supabase stack would be a new environment.

- Durable hosted data lives in Postgres, Auth and private Storage. GitHub holds release assets, Actions configuration and source history.
- IndexedDB `pace-cache` contains owner snapshots and pending writes. `pace-calendar` holds owner-scoped integration cache. The web service worker caches application assets. Android persists sessions in Preferences and stores widget snapshots and updater state locally.
- Device storage also holds drafts, active timers, forecasts and local preferences. The Settings JSON backup covers the twelve synced collections and Calendar metadata. It omits private feed links, credentials, device-only state and event cache. Sync and export before device maintenance. Clearing storage can destroy pending work.
- The owner controls separate encrypted release-key and Windows-account-protected Calendar-key backups outside Git. Preserve the originals. A new Codex login alone does not transfer credentials, key access or device sessions.

## 11. Configuration inventory

Names only. Keep `.env.local`, personal files, access tokens, private keys and backups outside version control. Never print or request secret values in chat. Vite settings are bundled into client assets.

| Names | Purpose and location |
| --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Project endpoint and publishable or anon key for local Vite, hosted web builds and GitHub Actions. Never use a privileged key here. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Edge runtime project and privileged server access. Derive the owner from verified JWTs before privileged operations. |
| `PACE_INTEGRATIONS_KEY` | Existing Edge AES-GCM key. Retain it to decrypt Calendar sources. |
| `PACE_WEB_ORIGIN` | Optional exact HTTPS production origin for Edge CORS. Localhost development and Capacitor origins are in `_shared/security.ts`. |
| `SUPABASE_ACCESS_TOKEN` | Temporary scoped CLI management access for approved deployments. Verify the project explicitly, clear and revoke after use. |
| `OTA_SIGNING_PRIVATE_KEY`, `OTA_MANIFEST_PRIVATE_KEY` | GitHub secrets protecting the bundle and signed manifest. |
| `OTA_PUBLISH_EMAIL`, `OTA_PUBLISH_PASSWORD` | Restricted Storage publishing identity in Actions. |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | Release signing material and key selection in Actions. |
| `OTA_BUNDLE_PUBLIC`, `OTA_MANIFEST_PUBLIC`, `ANDROID_CERT_SHA256` | Public verification pins in GitHub variables. |
| `PACE_OTA_ENABLED` | GitHub variable enabling production and beta publication. Verified enabled at handover. |
| `PACE_BEFORE`, `PACE_CHANNEL`, `PACE_SEQUENCE`, `CI` | Workflow base revision for compatibility checks, channel, monotonic release sequence and CI context. |
| `JAVA_HOME`, `ANDROID_HOME`, `ANDROID_USER_HOME`, `ANDROID_AVD_HOME`, `GRADLE_USER_HOME`, `GRADLE_RO_DEP_CACHE` | JDK, SDK, Android state, emulator and Gradle locations. Last cache is optional. |

## 12. Commands for a Windows development session

Run PowerShell in the checkout. On a fresh clone install Node and Git, then use the commands below. Have the owner supply public client settings locally if needed. Preserve an existing environment file.

```powershell
git status --short --branch
git log -3 --oneline
git ls-remote origin refs/heads/main refs/heads/beta
node --version
npm.cmd --version
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm.cmd ci
npm.cmd run dev
```

Use the printed address, normally `http://localhost:5173`. Stop Vite or preview with Ctrl+C in its terminal. Run preview after building to exercise service-worker installation and offline reload. Avoid using the owner’s live account for synthetic tests.

```powershell
npm.cmd test -- --maxWorkers=2
npm.cmd test -- tests/playback.test.tsx
npm.cmd run guard
npm.cmd run build
npm.cmd run preview -- --port 4173
```

For Calendar use Deno from the functions directory. These commands run local checks.

```powershell
Push-Location supabase/functions
deno check calendar-add/index.ts calendar-sync/index.ts calendar-remove/index.ts
deno test --allow-env --allow-read --allow-sys
Pop-Location
```

For Android use the local activation script if available. Else configure JDK 21, Android SDK 36, platform tools and Android Studio following README. Run sync before Gradle, sequentially.

```powershell
if (Test-Path .android-tools/activate.ps1) { . .\.android-tools\activate.ps1 }
adb devices -l
npm.cmd run cap:sync
Push-Location android
.\gradlew.bat :app:testDebugUnitTest :app:assembleDebug --max-workers 2
.\gradlew.bat --stop
Pop-Location
```

`npm.cmd run android:debug` builds and syncs before debug assembly. `npm.cmd run android:open` opens Android Studio. `npm.cmd run android:run` builds, syncs and prompts for a target. Select an isolated emulator. Stop it from Device Manager. Debug output is `android/app/build/outputs/apk/debug/app-debug.apk`. Upgrade a signed phone through [download.md](download.md) using **Update**. Never uninstall the owner’s app for an upgrade.

## 13. Verification and measurements

| Evidence | Scope |
| --- | --- |
| Part B baseline | 109 web tests across 24 files, strict production PWA build, API guard for code 5, Capacitor sync, nine Android unit tests and debug assembly passed. Both GitHub release jobs succeeded. |
| Browser | Simulated Edge at 375 and 1280 px verified Home, Settings, Calendar and Android-only player gating. Earlier Calendar fixtures covered agenda, event-to-task, offline cache and removal. |
| Android | Isolated Android 15 emulator with synthetic media covered permission denial, grant, revocation, disconnect, controls, art, progress, opening the source and session end. |
| Calendar | Nine Deno tests and type checks previously passed. A public holiday fixture returned seven events. Hosted preflight, rejected origins, missing JWT and anonymous table checks passed. |
| Earlier device evidence | PC-to-emulator task create, rename and soft deletion propagated. The owner confirmed OnePlus OTA upgrades, beta rollback and blocking a bad retry on code 3. Earlier Jar and Focus widgets worked on the phone. |

During handover, 109 tests passed across 24 files in 91.63 seconds using two workers. The native code 5 guard and strict production web build passed. Vite reported 11.20 seconds for bundling and the PWA precached 25 entries (988.61 KiB). Android and Deno results above come from previous checkpoints.

One historical PC-to-emulator create observation was about 4.2 seconds including navigation. There is no controlled latency, load, battery or memory benchmark suite. Test counts and historical observations are baselines, not performance guarantees.

## 14. Design decisions and release boundaries

- Use one UI and runtime platform checks. Web keeps PWA support. Android’s WebView uses packaged assets and native update management to avoid competing caches.
- UUIDs, soft deletion and durable replay prevent duplicate offline inserts and propagate removals. The atomic RPC protects multi-row invariants. Sequence cursors allow late-arriving older client timestamps. Per-field preference stamps reduce cross-device collisions.
- Keep private integration credentials behind authenticated Edge functions. Music uses Android sessions so the source app enforces playback restrictions. Never add notification handlers to MusicAccess, scrape notifications, store listening history, fetch arbitrary cover URLs or query every installed app.
- `package.json` owns app version, native code and minimum. `scripts/guard.mjs` checks direct bridge and plugin use against the oldest supported `native/<code>.json`. Never edit a released snapshot. Native changes require a version and minimum bump, lockfile update, reviewed new snapshot, guard and Signed Pace APK workflow.
- Normal pushes to main and beta run `.github/workflows/ota.yml` and can publish signed production or beta bundles, including documentation pushes. `android.yml` is manually dispatched for signed R8 releases. Verify the certificate and checksum. The installed APK must support the bundle’s minimum code.
- Check on launch and foreground with a 15-minute throttle. Defer activation during edits and timers. Confirm successful boot, retain the built-in fallback and block failed trials. Roll back via a fresh higher-sequence release of known-good code. Run recovery drills only on beta with owner approval. See README for key rotation and recovery.

## 15. Known limitations and incomplete verification

- **Calendar partially verified** — hosted outbound DNS/TLS, authenticated private feeds, refresh, cross-device Realtime and OnePlus behavior need a live check. Preserve the pinned transport if a host rejects it.
- **Android partially verified** — confirm installed code, real Spotify Free and YouTube Music behavior, OEM notification permissions, Notes widget order and pin exclusion, current cross-device V3 edits, exact timer delivery and haptics on hardware. Player capabilities vary by app. The emulator System UI stalled once and recovered.
- **OTA partially verified** — physical process death during a trial, protection during active editing and timers, future minimum-version rejection and Obtainium remain open. Check channel selection separately from the active bundle.
- **Operations** — Vercel deployment is unconfirmed. Verify temporary token revocation with the owner. The saved Supabase CLI account previously targeted another project. Verify access and explicit project selection before deployment.
- **Technical debt** — missing tracked V3 schema, historical instructions interleaved in AGENTS, device-clock dependence of last-write-wins, and local simulation harnesses outside Git. Use isolated fixtures for repeatable QA.

## 16. Hardware and development settings

The inspected Windows workstation reports about 7.8 GiB RAM and eight logical processors. Prefer two Vitest and Gradle workers, one emulator and sequential builds. Gradle heap is 1536 MB. Android min SDK 24, compile and target SDK 36. Historical AVDs include PaceTest35 and PaceMusic35. Verify available devices before use. The owner’s phone is a OnePlus CPH2613. Use explicit device selection and permission before any device modification.

## 17. Recommended order

1. Confirm the intended task with the owner. For integration work, resolve the Slack approval and workspace selection from section 4.
2. When authorized, complete C1–C5 one checkpoint at a time. Keep production entry points safe before hosted prerequisites exist. Record real verification separately.
3. Schedule the outstanding device and private-feed checks with the owner. Capture the missing V3 SQL before any fresh backend rebuild.
4. Vercel remains optional. Interactive Focus widget Step D is explicitly deferred until requested. The saved idea covers task completion, advancing priorities and live timer controls.

## 18. Development rules

- Read the handoff and inspect current code before editing. Present a short plan and wait for approval on new integration parts and major decisions. Work on one integration per session.
- Strict TypeScript, no `any`, Zod validation, shared components, Slate tokens, accessible touch targets, light/dark modes, safe areas and reduced motion. Keep pinned notes private on both Home and Android widgets.
- Write integration SQL for the owner to paste. Do not run hosted migrations. Preserve owner RLS, JWT checks, origin restrictions, service-only secrets, sanitized logs, rate limits, owner-scoped offline data and compatibility with older backups.
- At each approved development checkpoint run tests, guard, web and Android builds and relevant Edge checks. Update README and AGENTS, inspect diffs, stage explicit paths, commit, push to GitHub main and verify remote SHA and Actions. Explain exact phone and web smoke tests and remaining gaps. Preserve unrelated edits.
- Keep secrets and signing material out of logs, messages, docs and commits. Do not repeat release provisioning, reset the database, clear phone storage, publish a broken production bundle or regenerate working encryption keys.

## 19. Documentation index

- [AGENTS.md](AGENTS.md) — working rules, historical checkpoints and owner decisions. Older “Resume here” entries describe prior releases.
- [README.md](README.md) — Integrations, Appearance, Everyday Tools, Widgets, Live updates, Mobile app, Supabase configuration, smoke tests and Vercel setup.
- [download.md](download.md) — signed APK, update and migration instructions. [test.md](test.md) is historical widget material.
- [Slate gallery](docs/slate/README.md), [Terminal gallery](docs/terminal/README.md) and [Home comparison](docs/home-strip/README.md) — design references.
- [Calendar SQL](supabase/integrations-calendar.sql), [Storage policies](supabase/ota-storage.sql), [migrations](supabase/migrations) and [function config](supabase/config.toml) — review alongside the client and deployed catalog.

## 20. First session with a new account

Open the existing checkout or clone the private repo with owner-authorized access. A previous account’s chat history or resume command is unnecessary. Read this file and the current AGENTS header. Compare the checkout to GitHub and review new commits since `fad50b9`. Do not overwrite local work. Check the latest APK, OTA jobs and public publishing switch before any push.

```powershell
gh auth status
gh run list --limit 5
gh release view --json tagName,url
gh variable get PACE_OTA_ENABLED
```

Use the current login’s authorized access. Keep authentication interactive and local. Verify the correct Supabase project against the owner’s dashboard without displaying credentials. Existing setup is valuable production state. A fresh clone needs its own local environment and tooling. Run section 12 checks and report gaps. If the owner asks to resume Slack, review section 4, recover any later approval from the owner and start only at the approved checkpoint.
