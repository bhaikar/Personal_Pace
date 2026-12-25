# Pace project handoff

**Start every new session by reading [PROJECT_HANDOVER.md](PROJECT_HANDOVER.md).** It covers the application baseline, verified releases, setup, missing schema scripts and pending decisions. Check the current branch and the owner's latest instructions before acting on older entries below.

Last updated 2026-12-22. Read this file before continuing. Use README.md for Supabase dashboard setup, checkpoint smoke tests, and Vercel deployment instructions. Check current files and remote state before acting on this snapshot.

## Current checkpoint

**Part B2 · Now Playing on Android** Pace 1.3.0, Android versionCode and minimum 5. B1 is 86b55bb. Check GitHub main, production OTA and Signed Pace APK for the latest run and release tag android-v1.3.0-5. Install over the previous signed release. Do not uninstall. Settings → Integrations → Now Playing → Connect enables media sessions for this owner and phone. Android separately grants broad notification access. Disconnect stops the feature, and Manage access opens system revocation. Keep MusicAccess free of notification handlers. PaceMusic in MusicBridge.kt publishes only the foreground session snapshot to the visible player. Never persist track metadata, request broad package queries, fetch art from external URLs or sync listening data. The PC UI is unchanged. No OAuth, database, deployment or account changes for music. See README → Now Playing on Android.

Local checks passed 109 web tests, strict PWA build, code 5 API guard, Capacitor sync, nine Android unit tests and debug APK. Headless Edge at 375 and 1280 px confirmed the web UI excludes the player. On isolated offline Android 15 AVD PaceMusic35 a synthetic two-track session exercised Settings, permission refusal and grant, More, :music, Home, cover art, progress, action gating, pause/play, both skips, opening the source, session end, revocation and disconnect. Android System UI stalled during testing and recovered. Real Spotify Free, YouTube Music, OEM restrictions and signed upgrade on the OnePlus remain unverified. Stop after Part B. Await explicit authorization for Part C. Keep interactive Focus Step D deferred.

**Part B1 · Universal Android player** The owner chose Android media sessions for Spotify Free, YouTube Music and other players. Skip Spotify OAuth, server tables and PC playback. The player views and capability rules are staged without enabling them on versionCode 4. Run `npm.cmd test -- tests/playback.test.tsx` for play state, timing, privacy and restricted commands. Keep media data off disk, out of backups and out of sync. Part C and interactive Focus Step D remain deferred.

**V4 Calendar hosted deployment · 2026-12-21** The owner ran the SQL and reported success. Do not reapply it or regenerate the existing PACE_INTEGRATIONS_KEY. The local backup at `$HOME\pace-calendar-key.dpapi` is protected by the current Windows account. Keep it outside Git. Use the explicit Pace project ref with a temporary scoped token for future deployment. The saved CLI login targets a different project. The deployment process cleared its token and asked the owner to revoke it.

Deployed calendar-add, calendar-sync and calendar-remove from b0d7ea3. Supabase reported all three ACTIVE with verify_jwt enabled. Each live endpoint passed Android and localhost preflights, rejected a disallowed origin (403) and rejected a POST without JWT (401). All four tables denied anonymous HEAD requests. Nine local Deno tests and all function type checks passed. No authenticated feed was added. Hosted outbound DNS/TLS, signed-in refresh, cross-device delivery and OnePlus testing remain open. Use README → Test on PC and Android. Wait for explicit Part B approval.

**V4 Calendar A5** Part A complete in code. See README → Integrations for manual owner SQL, CLI 3.7.0 link, secrets, deploy and device steps. Do not run hosted migrations. No Vercel deployment needed. 104 web tests, 9 Deno tests, 6 Android unit tests, native guard, production web build and debug APK passed. Local Google public holiday fetch returned seven events. Simulated Edge tests at 375 and 1280 px covered Settings, calendar, event-to-task link, Up next, mobile timeline, offline reload and cache removal. Hosted Edge DNS/TLS, real private feeds, cross-device Realtime and OnePlus UI unverified. Uses existing native code 4. Stop here until the owner explicitly requests Part B. Focus widget Step D still deferred.


**V4 Calendar A4** Calendar appears in More, desktop navigation and :calendar. Keep the Pace event reference line in task notes to retain the in-app link. All-day events use local midnight for tasks. Web tests, guard, web and Android builds and synthetic dark mobile and light desktop event details, task draft, link and offline viewing passed.


**V4 Calendar A3** Settings → Integrations supports multiple feeds and exports metadata only. No URLs in the write queue. Calendar uses its own owner-scoped IndexedDB cache, Realtime and 15-minute refresh. 101 tests plus web and Android builds passed. Simulated Edge browser tests passed at 375 and 1280 px. SQL and deployment are still manual.


**V4 Calendar A2** Run deno check **/index.ts and deno test --allow-env --allow-read --allow-sys from supabase/functions. Eight local Deno tests and a public Google holiday feed passed, plus web and debug Android checks. No hosted deployment or private feed test yet. No insecure fallback if a host denies pinned TLS.


**V4 Calendar A1** SQL is for the owner to paste manually. No hosted changes. PGlite checks passed repeat installation, RLS, rates, revision checks, event replacement and disconnect. Two Deno tests, 100 web tests, guard, web and Android builds passed. No Vercel origin yet. Only Part A authorized.


### Android Notes widget • Pace 1.2.0 (versionCode and minimum 4)

Use the signed APK upgrade over the existing signed OnePlus app. Never uninstall for this upgrade. Check main and Signed Pace APK for the release status. Code 3 cannot receive this native widget through OTA. Keep interactive Focus Step D deferred.

Notes → Widget order and the launcher Reorder link open the same list. Persist noteWidgetOrder through preference() and the existing offline queue. Both Home and the Android snapshot use noteCards() for up to three unpinned, live notes. Exclude pinned notes before ranking and serializing. Do not expose them through old shortcuts. The snapshot includes only note IDs, colors and bounded title and body previews. Pinning controls widget visibility only. Open Pace on the phone to sync changes from other devices.

Local checks passed 100 web tests, strict production build, code 4 guard, Capacitor sync, Android debug unit tests and APK assembly. On a separate Android 15 emulator with synthetic notes, tested drag ordering, moving down, row taps, and replacing a newly pinned note with the next eligible one. Restored regular web assets and rebuilt. OnePlus installation and live desktop-to-phone ordering remain to be verified. See README.md under Widgets.

### Live OTA and signed Android releases verified on the OnePlus

PACE_OTA_ENABLED is true. Every main push, even a documentation update, runs CI and publishes a signed production bundle on success. Beta publishes from the beta branch. Both use the signing code on main. Do not provision again. Use the existing encrypted backup for disaster recovery. No APK change for web-only releases. For native changes bump the version and minimum, capture the new native API and run Signed Pace APK. Keep Widget Step D deferred.

After the repeat-publish fix 8fc0699, all 97 tests, the compatibility guard and production build passed. GitHub delivered [production +18](https://github.com/bhaikar/Personal_Pace/actions/runs/50459084421). The owner saw +18 on the OnePlus. During the [beta +19 drill](https://github.com/bhaikar/Personal_Pace/actions/runs/50459271407) the owner saw the recovery page, automatic return to +18 and Release blocked on a second beta check. [Healthy beta +20](https://github.com/bhaikar/Personal_Pace/actions/runs/50460100396) replaced the failed release via normal beta push. Never repeat the drill on production. Return the channel selector to production after testing. A selected channel can differ from the active bundle until restart or after rollback.

Verified on the phone by owner report. CI and installed APK integrity were checked directly. Automatic foreground timing, hard process death during trial, mid-edit and active timer behavior on physical hardware, a future native incompatibility, Obtainium installation and token revocation have not been witnessed. Check the most recent successful run on each branch for the latest sequence. The PC backup preview used localhost port 5173. No Vercel change was made.

### First live delivery and repeat-publication history

Pushing 5904534 delivered production 1.1.0+15. The owner verified the new Bundle built caption on Android versionCode 3. Fast-forwarding beta delivered +16, confirmed running with no edits or timers. The requested beta drill run 50458774238 failed at publication before replacing the pointer. Supabase Storage downloads return a Blob, so the publisher must read text before parsing JSON. Tests cover this second publication path. Check latest runs before proceeding. The APK and phone setup remain valid. Keep recovery tests on beta only and restore a healthy beta afterward.

### OnePlus release signed in — first production OTA test

The owner confirmed both devices synced and exported a JSON backup. A recent nonempty Desktop export passed Pace's import schema and relationship checks without restoring it. The owner authorized the debug migration. Android reported the old package absent before installation, so no uninstall command was run. Installed the verified release via USB on the OnePlus CPH2613 owner profile only. Verified non-debug mode, version 1.1.0 (code 3), exact installed APK SHA-256 match and successful MainActivity launch. No USB connection is required for OTA. The owner confirmed sign-in, Synced, versionCode 3 and working Updates controls. The first production OTA test changes the Settings caption from Built to Bundle built. The owner confirmed both production and beta on the phone. The private bucket and release keys are already provisioned.

### First signed APK published

[Signed Pace APK run 50456136457](https://github.com/bhaikar/Personal_Pace/actions/runs/50456136457) passed on b3ec682. [android-v1.1.0-3](https://github.com/bhaikar/Personal_Pace/releases/tag/android-v1.1.0-3) is the first verified release. Downloaded Pace.apk into ignored .android-tools/verified-release-1.1.0-3 and verified SHA-256 9b50f8a0e2bb2169a997787507d944ea5b3b2a579776f9484ecb1f64d9a86908, signing certificate, app ID, code 3, version 1.1.0, manual mode and both OTA public keys. Hosted CI, R8 and Android tests passed. Do not rerun provisioning or republish this tag.

Never uninstall without explicit approval. PACE_OTA_ENABLED controls publishing from main and beta. Check its live value and the run summary before another push. Then fast-forward beta, test a healthy beta, and only then run the beta-only recovery drill at a safe moment. Restore beta afterward. Live delivery and rollback have been verified. Widget Step D remains deferred.

### OTA provisioning complete — first workflow attempt

The owner confirmed private bucket and three Storage policies. The interactive setup at f24e5ac completed after verifying publisher login and listing Storage. GitHub has the ten expected Actions secret names and three public verification variables. Do not repeat setup. Keep the original encrypted backup. Temporary token revocation was requested but is unconfirmed. Publishing was disabled until verified installation. The first signed release run 50455872639 passed web checks but failed before Gradle or signing because sdkmanager was absent from PATH. Both jobs now use the Android SDK path explicitly. The following run succeeded as recorded above. Never remove the debug app without owner approval.

### OTA provisioning resumed from 88585a8

The owner confirmed the Supabase Owner role. Both API key permissions and Project settings were Read only. Database was also Read only, sufficient for the initial account query but insufficient for Storage policy writes. This does not establish why the prior key lookup returned 403. Setup now checks transaction_read_only before publisher creation and reports known missing permissions without echoing the response. Reuse the original encrypted backup. At resume the worktree was clean, main CI passed and no secrets, pins or signed APK runs were present. All 91 tests, the native guard and production build passed. Keep publishing off until the signed APK is installed.

The next hosted attempt passed the writable account check and key listing, then returned HTTP 400 on single-key lookup before publisher creation. The original lookup preferred legacy service_role and did not validate the nullable ID. Supabase requires UUIDs on this route. The fix prefers a modern secret UUID and uses the list route only for legacy-only admin access. Keep secret values and response bodies out of all logs. All 94 local tests, the native guard and production build passed. Check hosted provisioning separately from the fixture tests.

### Previous pause on 2026-12-19

- Last implementation commit `b6ba700` on main passed [GitHub CI](https://github.com/bhaikar/Personal_Pace/actions/runs/50395601202), 88 local tests and the production build. Beta remains at `376e5db`. Widget Step D stays deferred.
- At pause the setup process had exited. The encrypted backup exists at `$HOME\Pace-release-v1.enc`. Reuse it and keep its passphrase private. GitHub had 0 of 10 release secrets, no public pins, no enable flag and no signed APK workflow run. No phone installation or live OTA test has taken place. Keep the debug installation intact.
- Last reported error was HTTP 403 during project key lookup, after the account query succeeded and before publisher creation. Hosted publisher and bucket setup remain unverified. The earlier terminal combined two key lookup errors. Commit `b6ba700` now distinguishes key listing from key secret lookup. Local simulations covered both. Revocation of temporary tokens is unconfirmed.
- On resume check branch heads, setup process, secret names and variable names first. Ask whether the owner selected **both** API keys and API key secrets under Application services. If both were granted, investigate the project role and failed endpoint before repeating setup. Follow [Live updates](README.md#live-updates) for the scoped permissions. Only run `npm.cmd run setup:release` interactively with the owner present. Never collect credentials in chat. Revoke temporary tokens after use.
- After verified provisioning, run Signed Pace APK on main and verify the certificate, checksum, embedded public keys and version 1.1.0 (code 3). Follow [download.md](download.md) for a safe migration. Wait for installation confirmation before enabling OTA. Test a visible Updates caption change on production, then a good beta, then the beta-only rollback drill and restore a healthy beta. Record observed results separately.

Live updates E documents the [release procedure](README.md#live-updates). Checkpoint commits A 48cc77b, B 6c5c061, C 3c7d909 and D 099e93b are on main. The private GitHub CI test builds passed at C and D with publishing gated off. Local checks passed 88 tests, strict TypeScript, PWA, Android widget tests, R8 assembly and disposable APK signing. The rehearsal verified backup recovery and encrypted round trips with tamper rejection for beta and production. Rehearsal files under Android build output are disposable. Never install them over a real installation.

Both main and beta CI passed at 9acef6e. Local PGlite tests confirmed the Storage script is repeatable, rejects non-owner reads and owner writes, allows both publisher pointers and prevents replacing existing ZIPs. The owner created the encrypted backup during setup. Reuse it on retry. The first valid-format management token received HTTP 403 on the initial account query. Both branches passed at 376e5db. Setup now prompts for a replacement on Supabase management 401 or 403 without reopening the backup. An isolated simulation covered empty input, invalid format, 401, 403 and success. Live setup reached the project key lookup after the database query passed, then received a 403. Distinguish listing API keys from reading one secret. Both are under Application services. Never ask for a full-access token.

Use npm run setup:release only interactively on the owner's trusted PC. Never request or log secret values. Keep the encrypted owner backup outside the repository. Check Actions secret names and release state before provisioning. Keep publishing disabled until a signed release APK is installed. Separate hosted and device tests from the simulation. Do not remove the owner's debug build without explicit permission. Only drill on beta after confirming a good beta bundle and a safe moment. Never drill on production.

Live updates D prepares the first signed APK (version 1.1.0, code and minimum 3). Run Signed Pace APK manually on main after provisioning. This is the first release baseline. Code 2 was a development checkpoint. Never distribute app-release-unsigned.apk or reuse the debug certificate. download.md now points at the stable release asset, which only exists after publication.

Live updates C builds and tests main and beta in .github/workflows/ota.yml. Publishing requires PACE_OTA_ENABLED=true after restricted Storage, signing secrets and a release APK are ready. Keep this off for setup. Use a new run for rollback and avoid reusing sequence numbers. Publish immutable encrypted ZIPs before the signed channel pointer. No production bundle or hosted policy is implied by this commit.

Live updates B checks the signed app ID, channel, sequence, native minimum and encrypted zip, then activates only at a safe foreground moment. Capgo’s eight-second watchdog handles a live WebView. PaceUpdates guards process death before confirmation. Keep the pinned Capgo version and test its WebView preference path before changing it. Use npm run guard for the oldest supported API. Any native change must bump package.json nativeVersionCode, require the appropriate minimum, and trigger an APK release. Never mutate a released native API snapshot. Code must stay compatible with the oldest declared native version.

Live updates A adds Capgo 8.54.6 in manual mode and an Android-only Updates panel. package.json owns native code 2, minimum code 2 and version 1.1.0. The checked-in debug verification key has no retained private counterpart. Keep publishing and installation disabled until real keys and native compatibility checks are provisioned. The desktop PWA stays on Vercel. Widget Step D remains deferred.

Android widget Step C adds the resizable 4×2 FocusWidget. Use More → Today → Add widget. The title opens the selected task and Start uses the saved Pomodoro duration. A running or paused session displays Open timer. Never start a replacement from a stale shortcut. widgetRoute rechecks todaysFocus against the restored workspace, and TimerProvider guards repeated taps. The snapshot adds only a timer-present flag. The provider hides previous-day work on its next refresh. See README.md under Widgets. Run both FocusWidgetTest and JarGoalTest with :app:testDebugUnitTest.

Step C verification on 2026-12-18 passed 82 web tests, 5 Android widget unit tests, strict TypeScript, PWA packaging, Capacitor sync, debug assembly and APK signature verification. On PaceTest35 Android 15 the pin flow worked, a warm title tap opened the matching task editor, and the widget resized to 3×2. The first cold Start opened Today above the timer. After moving the scroll to a post-render effect, a cold Start showed the controls immediately. Open timer preserved the exact paused countdown. Discard restored Start without logging the test session. The Step C APK from `18dc70f` was installed over USB on the OnePlus. Its SHA-256 matched the verified build and Android registered FocusWidget. The owner confirmed the widget appeared and Start worked. test.md describes the historical Step A build.

**Deferred Step D idea — interactive Today’s Focus widget.** The owner asked to save this idea for later. Wait for a request to resume. Let the user complete a task from the home screen, show the next priority automatically and celebrate when all tasks are done. Display a live Pomodoro countdown with pause and resume controls. Reuse Pace’s offline queue and sync task changes to the PC when the app reconnects. Timer runs currently stay local to each device.

Android widget Step B adds the 2×2 resizable CoinJarWidget provider, native JarArt and per-widget selection. Use Goals → Add widget or the launcher picker. Step A added WidgetBridge, private snapshot storage and authenticated routes through the non-exported WidgetEntry alias. Wait for the workspace cache before consuming widget taps. Preserve an existing Pomodoro when opening Focus. Never serialize full rows, credentials or settings. Test with npm test and npm run android:debug.

Home prefers the next scheduled task. Android widgets use the shared priority-first todaysFocus(data.tasks, now) in src/lib/widgets.ts. Leave Home unchanged until requested. Step B rechecks completed_at on every update and approximately every 30 minutes with the provider refresh interval. Keep the golden jar for 24 hours from completion, then fall back to the first active goal. Archived and deleted goals switch immediately. No exact alarms or network for widgets. Run :app:testDebugUnitTest --tests com.personal.pace.JarGoalTest from android with Gradle for expiry and selection tests. Keep Step D separate from Step C.

Step B verification on 2026-12-18 passed 80 web tests and 3 native unit tests, the production PWA build, Capacitor sync, debug assembly and APK signature verification. On PaceTest35 Android 15, Goals → Add widget opened the launcher preview. The placed jar showed 10%, switched to a different goal, persisted its selection and opened matching goal details on warm and cold taps. Dragging the right handle expanded the card from 380 to 794 pixels. The OnePlus passed the Step A snapshot timestamp check. The owner confirmed the Step B Coin Jar appeared and updated on the OnePlus.

Home header checkpoint `fda04f3` was verified on GitHub main. All 74 tests, strict TypeScript, the production PWA build, Capacitor sync, Android debug assembly and APK signature verification passed. The APK contains the same hashed JS and CSS filenames as the web build. Physical phone testing and live V3 sync between phone and PC remain open. Vercel deployment still needs authorization.

Slate is the default preset following the Terminal checkpoint `b87d7aa`. See [Appearance](README.md#appearance) and [the Slate gallery](docs/slate/README.md). No migration, RPC or replay changes.

Home keeps local time and weather in the header. Only pinned zones appear in the lower Clocks widget. Keep the legacy Weather entry when serializing the full layout so existing backups and clients validate. See [Home comparison](docs/home-strip/README.md).

### Slate and Terminal UI rules

- Use the Tailwind v4 inline theme in src/tokens.css. Reference bg-surface, bg-inset, border-line, text-muted, text-accent and rounded-card. Keep colors in tokens. Use --accent paired with opaque --on-accent for selected tiles and the hero, --accent-text for small accent text, and --coin and --coin-edge for jar art. Keep the light and dark AA checks passing on background, surface, raised and inset for both presets and every override.
- Share src/app/ui.tsx and Dialog.tsx primitives across screens. Use the existing shared stylesheet src/terminal.css, 4px spacing, 12px gaps, 1px borders, no shadows, tabular JetBrains Mono and visible keyboard focus. Radius tokens --card, --hero, --tile and --pill switch from 18, 22, 12 and 999px to 2px in Terminal. Avoid component forks. Keep 84px phone navigation clear of content and safe insets.
- Write preset, theme, accent and dailyFocusTarget independently through preference(). Absence of dailyFocusTarget means 120 minutes. Null and zero disable the target. Keep font and CRT local. Only Terminal enables CRT. Respect reduced motion.
- Regenerate native graphics from assets/logo.svg, keep PWA icons consistent and complete Capacitor sync before Gradle. Check the palette, sheet, focus target, time rail, jar drops and narrow and wide layouts. Physical Android testing, live hosted phone and PC sync and Vercel authorization remain open.

Slate verification on 2026-12-16 passed 70 automated tests, strict TypeScript, production PWA packaging, Capacitor sync, Android debug assembly and APK signature verification. Isolated Edge sessions with synthetic data covered both modes at 390px and 1280px, screen navigation, the focus target default, edit and clear, preset switching, CRT gating, Pomodoro, task priority and completion, notes, checklists and coin Undo. Hosted data and physical hardware were not exercised.

### V3 baseline

The last V3 application commit was `0d68f7eb0104404d96499deb6f0c30eeab6bf154` (`0d68f7e`), verified on GitHub `main`. It completes Everyday Tools V3 with the Home dashboard, five phone tabs, offline note conflict recovery, and the fix that lets pending Android timer alerts fire after the countdown ends. All six V3 checkpoints are on `main`. The pre-V3 rollback point is `ef9acac`.

The V3 baseline passed 48 automated tests, the production PWA build, Android debug APK signing verification, and an Android 15 emulator test that delivered a background timer notification. Physical Android hardware checks, live V3 data sync between phone and PC, and Vercel deployment remain open. See **Resume here** before starting any of those checks.

## Everyday Tools V3

2026-12-16 pre-implementation rollback point. The owner approved Home, Tasks, Goals, Notes and More on phones, direct desktop links, and quick Add on Home and Tasks. The supplied SQL was installed on the hosted project via MCP. All six new tables have owner RLS, a timestamp trigger and Realtime membership verified in the catalog. The project lacks set_updated_at so the supplied triggers use the existing pace_goal_stamp to preserve explicit offline timestamps. Only select, insert and update are granted to authenticated clients. No new migration or changes to pace_apply. Returning the client to this commit leaves the additive tables intact.

A. V3 collections use full paginated reads and idempotent conditional PostgREST writes via supabase-js. Settings use user_id as the key, per-field JSON timestamps and conditional retries. Original data stays on pace_apply. Check npm test and Settings JSON backups for all twelve collections.

B. Notes use an escaped Markdown subset with a 500 ms autosave, device drafts and conflict controls. Checklists use fractional positions with tie rebalancing. Notes is a phone tab and Checklists is under More. Test two editors and reorder with touch or arrows.

C. Runs stay local per owner. Use Timers to test presets, auto-start, task focus, notification permission and exact alarm access. The foreground computes all elapsed phases from timestamps. Android schedules up to 32 automatic phases in advance. Settings controls timer sound and shared haptics.

D. Study sessions reuse device timers and the durable queue. Each study run has one stable UUID per work phase. Subject metrics use the local start date and Monday weeks. Check resumed timers, manual sessions, archive, Stats and undo.

E. Clocks, city and units sync through preferences. Weather defaults to a city search. GPS is optional and rounded to two decimals. Open-Meteo is credited in the UI. Test temperature conversion, time zones and cached weather in airplane mode.

F. Home is the root screen. Phone navigation uses Home, Tasks, Goals, Notes and More. Home widget order and visibility sync as one layout field. Notes autosaves compare the editor's base timestamp with the hosted row before updating. A rejected stale edit is retained locally for Reload or Keep mine.

V3 verification on 2026-12-16 passed 48 automated tests, strict TypeScript, production PWA build, Android sync, debug APK compilation and apksigner verification. Isolated Edge contexts with simulated Auth, PostgREST, Realtime and weather covered mobile navigation and width, note conflicts including divergent offline edits, checklist progress, timer alerts, study persistence after reload, world clocks, unit and layout preferences, cached weather and offline replay. A live London geocoding and forecast check returned 24 hourly and seven daily entries. Hosted catalog checks confirmed all six new tables have owner policies, grants, timestamp triggers and Realtime. End-to-end hosted V3 data edits between a physical phone and PC remain untested.

PaceTest35 Android 15 retained the existing signed-in session and reported Realtime connected. The emulator System UI stalled on the first launch during the web build and recovered after Wait. Verified Home, the five tabs, More, timer controls and permission explanations. Enabled notifications on the test emulator only. Without exact alarm access the first test scheduled an alarm but delivery was not observed. Corrected the expiry race so a due alarm is not cancelled while Android defers it. Rebuilt and reinstalled. One Pace notification was visible at the 30-second check for a 20-second background countdown. Exact delivery, locked-screen sound, physical vibration and GPS permission still need a hardware check. Run cap:sync before Gradle, never concurrently, because sync rewrites generated Android directories.

## Account recovery

Web sign-in supports Forgot password via Supabase resetPasswordForEmail. Open the link on the PC, update the password on the recovery screen and sign in on Android. The PC origin must be in the Auth redirect allowlist. Never log or commit passwords or recovery links. The client subscribes early to PASSWORD_RECOVERY so the reset form can render even when Supabase processes the URL before React mounts.

On 2026-12-14, project and public key checks passed on both builds. Supabase showed a confirmed, unblocked owner with a matching email identity and invalid credential errors. The web recovery changes passed 35 tests and a production PWA build. An isolated Edge test simulated Auth to check the request, recovery callback and update. This did not reset the hosted password. Android uses the same account and does not require a reinstall to sign in with a changed password.

## Hosted Android and PC verification

2026-12-14 after 9d6d1fa. The owner corrected a mistyped password and signed into both the isolated Edge desktop test window and the Android 15 PaceTest35 emulator. Both reported Synced and Realtime connected against the hosted project. A unique PC task appeared on Android in about 4.2 seconds including navigation. Android renamed it and Edge received WebSocket events and displayed the change. PC soft deletion propagated to Android without a manual refresh. A read-only database check found one renamed tombstone and no active test row. Both clients retained login after a reload. The temporary PC test profile closed afterward. No hosted password or access policy was changed by the agent. Physical phone testing on separate networks is still pending.

## Android checkpoints

A. Capacitor 8 uses the same dist and backend. npm run cap:sync rebuilds and syncs Android. JDK 21 and SDK 36 are required. The owner approved com.personal.pace, SDK installation, an emulator and SDK license acceptance. Local tools reside under ignored .android-tools.

B. The web service worker is registered only outside the native bridge. The Android Back listener dismisses a dialog, returns from a jar to Goals, then to Home, and exits at Home. Test gesture navigation, cutouts and system light/dark launch colors.

C. Native sessions and cached offline identity read Preferences. Network and foreground events wake the existing queue. The browser retains localStorage. Test login, force-stop, reopen offline, add a coin, reconnect and confirm one entry on both devices.

D. assets/logo.svg is the blue jar mark source for npm run android:assets. Native haptics default on, with one impact per deposit batch, prioritizing completion over milestone over normal drop. Verify the Settings switch and actual vibration on hardware.

E. Android build and release instructions are in README.md under Mobile app. In this workspace, dot-source `. .\.android-tools\activate.ps1` in PowerShell for the local JDK and SDK. Use `npm run android:debug` to build, then install android/app/build/outputs/apk/debug/app-debug.apk. The AVD is PaceTest35. The debug APK, local tools and signing material must stay ignored.

2026-12-14 verification included the strict web/PWA build, production Edge test with two isolated profiles, local PGlite and simulated Realtime, cleanly repeated Android debug packaging, apksigner verification and launch on an Android 15 Pixel emulator. The native WebView reported Android, zero service workers, no horizontal overflow, and a successful independent Supabase Realtime channel subscription. Physical vibration and Play release signing need separate verification.

## Coin jar checkpoints

1. Data and sync reuse the existing six-table store and atomic pace_apply. No new migrations. Progress sums decimal amounts before converting back to a number. newDeposits compares visible snapshots by live UUID and goal so replay does not repeat a drop. Run npm test for decimal thresholds, tombstones, remote deposits and IndexedDB replay.
2. Shelf and detail use the same gold coin symbol in Jar.tsx. src/lib/coins.ts bounds the stack at 52 plus three overflow coins and four in flight. DepositEffects tracks live changes across shelf sections. Run npm test -- tests/coins.test.ts and compare 1 and 500 deposits with and without reduced motion.
3. Check-ins and milestones share achievement detection across glint, toast and confetti. Currency symbols and ISO codes work in the detail view. Check a ₹1,000 goal with a halfway preset by adding ₹500 twice, undoing and deleting. Replayed timestamps alone should never trigger another celebration.
4. Task rows show the linked goal and history names the source task. The projected tombstone uses the same task edit time and task_id guard as pace_apply. Test by switching a done task between two goals, undoing and redoing. Only one automatic row should exist.
5. Today.tsx includes TodayGoals below the task list and before wrap-up. The card shows a balance and percentage beside each active jar. It keeps a just-completed jar visible briefly for its final coin. The opt-in coin sound uses Web Audio and a local device preference in coinSound.ts. README covers smoke tests, motion preferences and currency. No schema or Supabase config changes for this upgrade.

Coin jar verification on 2026-12-13 passed 28 automated tests, strict TypeScript and the production PWA build. Two isolated headless Edge sessions with local PGlite and simulated Realtime covered a second jar receiving a drop, reduced motion, offline reload and replay, link reversal, ₹500 bursts, glint, overflow, Undo, dark mobile layout, sound preference persistence and Web Audio oscillator starts, and JSON backup restore. Physical devices, audible output and hosted cross-device sync were not checked in this pass.

## Product and architecture

Pace is a single-user personal task manager and daily planner for laptop and phone, with hosted sync across networks, offline use, and PWA installation. The user owns the Supabase free-tier project and wants a static Vercel deployment.

The agreed stack is Vite, React, strict TypeScript, Tailwind CSS, Supabase Auth/Postgres/Realtime, TanStack Query, IndexedDB via idb, zod validation and vite-plugin-pwa. Application data access uses supabase-js with owner-scoped RLS. Ask before a major product or architecture decision outside the agreed specification.

## Repository and checkpoint workflow

- Workspace is D:\PROJECT\PROJECT\Personal-analytic.
- Origin is https://github.com/bhaikar/Personal_Pace.git and the branch is main.
- Historical Version-1 references are `7f8609e Version-1`, which committed the private-file ignore rule, and `0421169 Vesrion-1`, which was an empty release marker. See **Current checkpoint** for the Everyday Tools V3 baseline.
- After every checkpoint, run relevant tests and npm run build, fix failures, update documentation as needed, commit, push to origin/main, and verify the remote commit. Tell the user what changed, how to test it, and whether the push succeeded.
- Inspect the diff and stage explicit paths. Preserve unrelated user edits.
- Keep pace-private.txt local. The tracked .gitignore now excludes it. Preserve that rule and keep the file’s contents out of documentation, commits, tool output and messages.
- .env.local and other .env files are ignored. .env.example is tracked and must have empty placeholder values. Keep keys out of commits and tool output.
- Git commands in the sandbox may report dubious ownership. A command-scoped safe.directory for this workspace has worked. Git writes and network operations have required approved escalation in this environment.

## Goals & Milestones

The live catalog on 2026-12-10 showed the three goal tables and tasks.goal_id were missing. With the owner delegating the setup decision, migrations 003 and 004 installed the specified objects and extended pace_apply. Owner RLS and Realtime membership were verified on all three tables. tests/goals-rpc.sql passed under the authenticated role locally and on hosted Postgres, rolling back its test rows. Goal client records use paginated full reads and tombstones because these tables have no change_seq.

## Resume here

In Codex CLI, start in the workspace above, read this handoff, and check `git status -sb` and `git log -1 --oneline`. Use the owner's next prompt to choose the task. For physical-device QA, follow the README checkpoint tests for live V3 sync with the PC, including an offline edit and reconnect. Also verify exact alarm timing, locked-screen sound, haptics, and optional GPS on the phone.

The hosted database has migrations 001 through 004 plus the supplied V3 SQL described above. The goal schema and atomic goal RPC have passed the authenticated rollback test. Use a follow-up migration for future schema changes. The initial migration requires an empty schema.

Vercel deployment is pending authorization. Follow the [deployment instructions](README.md#deploy-to-vercel), set both Vite environment variables, and use the assigned production origin for the Supabase Site URL and redirect allowlist. Verify the development redirect settings in the dashboard as well. After deployment, test the production URL on a laptop and phone with separate browser storage, including a reconnect while the app stays open.

## Hosted verification checkpoints

| Commit | Verified outcome |
| --- | --- |
| `d54aef1` | Installed the schema and narrowed client grants. Hosted migration history records `20261208214914 pace` and `20261208214959 pace_client_grants`. |
| `31c4e09` | Verified the confirmed owner account, email/password sign-in, disabled public signups and session persistence. Task edits, soft deletion and Undo propagated across two tabs sharing browser storage. Category edits and focus-session changes reached the UI. |
| `e44e5fe` | Checked the production build against hosted Postgres. A browser edit reached the database, a database edit appeared without refresh, and Pace returned to Synced after reload. The active task lists matched after cleanup. |
| `8055115` | Verified offline persistence, reconnect replay and last-write-wins conflict handling through the production app against hosted Postgres. |

For the offline check, a temporary test route served the cached production shell and blocked outbound connections for one signed-in document. A new task and a rename survived reload while Postgres still held the baseline. A separate database session renamed the same task later. Reopening the normal planner restored connectivity, uploaded the queued task exactly once and preserved the newer hosted rename in both the UI and Postgres. The two test tasks were soft-deleted and the production build was regenerated to remove the test route. Physical two-device testing and an in-place network reconnect remain separate checks.

## Supabase connection and environment

- Project reference is lbmddwfgkpyasseczzoc and URL is https://lbmddwfgkpyasseczzoc.supabase.co.
- Global Codex MCP server name is supabase, using streamable HTTP at https://mcp.supabase.com/mcp. Its query parameters select this project and features docs,account,database,debugging,development,functions,branching,feedback,notebooks.
- Live MCP project URL, catalog reads and migrations succeeded during the hosted database checkpoint.
- Optional supabase/agent-skills installation has not been performed.
- The public client key in ignored .env.local was accepted by the project's Auth settings endpoint. Keep .env.example values empty.
- The development server was replaced with production preview on port 5173 for the hosted PWA tests. Check the listener before starting another instance. To resume development, stop only that preview process and run npm run dev -- --host 0.0.0.0.
- The hosted catalog verified all three owner RLS policies, authenticated read/insert/update grants, sync indexes, stamp triggers, Realtime memberships and the security-invoker RPC with if_absent support. Migration 002 removes broader hosted default privileges on the sequence and trigger function.
- The 2026-12-09 security advisor check reported Auth leaked-password protection disabled. No Pace table or RPC finding was returned. See https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection.
- A rolled-back hosted SQL check under the authenticated database role verified RPC writes, direct-update timestamp and sequence assignment, stale-write rejection, if_absent preservation and a soft delete. This preceded owner account creation. See Hosted verification checkpoints for the authenticated UI results.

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
- tests/tasks.test.ts, tests/queue.test.ts, tests/goals.test.ts and tests/coins.test.ts cover tasks, sync, goals, backups and bounded coin rendering.
- vite.config.ts configures React, Tailwind, chunks and PWA generation. vercel.json configures static output and service-worker cache headers.

## Data and sync behavior

Read model.ts and the SQL for the full fields. Primary tables are tasks, categories and focus_sessions. Records have a client UUID and user_id. Tasks and categories use tombstones. Focus sessions also have updated_at and deleted_at for the shared sync and backup path.

The migration adds owner policies using auth.uid(), restricts anonymous access, grants authenticated select/insert/update, and uses composite foreign keys to prevent cross-owner relationships. Normal client operations use soft deletion.

pace_apply is a security-invoker RPC. Each queued batch is transactional, retains RLS, compares updated_at for last-write-wins conflicts, and enforces the three-priority limit after concurrent offline pins. The stamp trigger assigns change_seq and updates updated_at for direct updates that leave its value unchanged. The RPC preserves original client edit timestamps for conflict resolution.

Incremental pulls use per-table change_seq cursors so accepted offline writes with older wall-clock timestamps remain discoverable. Preserve this distinction when maintaining sync. Owner advisory locks serialize server writes. Replay sends queued batches, fetches paginated deltas and acknowledges batches only after successful catch-up. Failure leaves persisted edits available for retry.

Realtime events on all twelve tables wake the pull loop. Catch-up also runs on foreground, subscription recovery, reconnect and a 30-second interval. BroadcastChannel and Web Locks coordinate tabs where supported. Replay requires an open app. Device clock accuracy affects conflict ordering.

Offline use requires opening and signing into each installation online once. Test service-worker behavior with a production build under preview or HTTPS hosting. Clearing browser storage removes pending edits.

## Commands and verification history

Use Node 22.12 or newer. Run npm ci when dependencies need installation, npm run dev for development, npm test for automated checks, npm run build for strict TypeScript and production output, and npm run preview -- --port 4173 for production PWA testing.

Local verification at the Version-1 handoff

- All 12 tests passed, as did strict TypeScript and the production PWA build.
- A temporary isolated PGlite harness tested migration execution, RPC behavior, stale-write rejection, priority cap and owner isolation. Hosted Supabase was not part of that check.
- A temporary headless Edge harness against a local test endpoint tested sign-in, priorities, time blocks, focus logging, categories, backup round trip, dark mode, mobile overflow, offline reload and reconnect replay. Hosted Auth and online sync were subsequently checked through the current browser as recorded above.
- The local PGlite and Edge harnesses were outside the repository. The committed tests and README manual checks are available to the next chat.

Report hosted verification separately from local results. Update this file when completing Supabase setup or deployment so later chats can resume accurately.

Goal shelf checkpoint: Goals is present in desktop and mobile navigation. Goals.tsx manages creation and editing, and Jar.tsx draws capped coins and labeled targets. Smoke test by creating a goal with a unit, color and deadline and reopening the jar after refresh.

Check-in checkpoint: GoalDetail supports manual entries, Undo, grouped history, milestone presets, archive and reopen. queue.visible projects threshold changes offline. Only the initiating records enter the mutation queue; the RPC computes final threshold states under its owner lock.

Task-link checkpoint: the optional task goal picker and offline projection use the same task UUID for the automatic check-in as hosted pace_apply. Only an accepted task transition creates or revives it. Editing the title of a completed task preserves a manually deleted check-in.

Today and backups: TodayGoals shows active jars with quick check-in. JSON import validates goal references, respects restored automatic-check-in tombstones, and accepts older backups. A production Edge test used two independent browser stores, isolated Postgres running all four migrations, and a simulated Realtime transport. It verified the second jar received the check-in, offline creation survived reload/replay, the task link reversed correctly, and Today worked at mobile width. Hosted RPC, RLS and publication membership were verified separately. A physical phone/laptop hosted test and Vercel deployment are still pending.
