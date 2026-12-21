# Pace

A personal task manager and daily planner built for a static Vercel site and a hosted Supabase project.

## Integrations

### Now Playing on Android

1. Install the [signed APK](download.md) for Pace 1.3.0 (versionCode 5) or newer over your signed release. Choose **Update**. An OTA bundle alone cannot add the Android media bridge. Keep the installed app if an upgrade fails.
2. Open **More → Settings → Integrations → Now Playing → Connect**. Review Android’s notification access warning for **Pace music** and allow it only if comfortable. If the device opens a list, select Pace. Return to Pace and check for **Connected**.
3. Start playback in Spotify, YouTube Music or another player on **this phone**. Return to Home, scroll to **Now Playing** and tap its heading. You can also open **More → Now Playing** or search for `:music`. Check the song, cover and position. Try pause, resume, next, previous and opening the source app. Switch players to check that the active session wins. Stop all sessions to see **Nothing playing**.
4. In Settings, **Disconnect** hides the Home card and stops using media sessions for this Pace account on this device. Use **Manage access** to revoke Android’s separate, device-wide grant. To test denial, return to Pace with the grant off. Reconnecting should offer the permission screen again.
5. On PC, run `npm.cmd run dev`, open the local address and check Home, More or the command palette, and Settings. Calendar stays available. Now Playing is Android-only. No desktop setup is required.

Pace uses [Android media sessions](https://developer.android.com/reference/android/media/session/MediaSessionManager) and requires no Spotify developer account, Premium subscription, OAuth, Edge Function, SQL or additional network access. It controls an existing session. Each player decides whether it can play in the background, whether it exposes a session, artwork and duration, and which commands are available. Account restrictions still apply. Android ranks sessions and Pace prioritizes playing, then buffering, then paused. A player may keep a paused session available after you leave it.

**Privacy** · Notification access is a broad Android permission. Pace ignores notification contents. Only the opt-in flag is stored locally. Song information and bounded embedded artwork stay in memory, outside JSON backups, sync and widgets. No remote artwork URLs are fetched. While the card or screen is visible, session events update it and Pace rechecks every five seconds while playing or fifteen seconds otherwise. Leaving the screen or backgrounding Pace stops monitoring. Android may keep the permission service bound until you revoke access.

### Calendar setup for the owner

**Pace is already provisioned.** The owner installed the SQL and all three Calendar functions are active. To connect a calendar, skip to [Test on PC and Android](#test-on-pc-and-android). Do not generate another encryption key. The encrypted backup on the deployment PC is tied to the Windows user profile.

For future function updates from a PC signed in to another Supabase account, open a fresh PowerShell window. Create a short-lived [scoped token](https://supabase.com/dashboard/account/tokens) for Pace only with **Edge Functions → Read and write**. For a code-only deployment leave secret permissions off. Run the following from the repository root. This overrides the login only in this process. Afterward revoke the token in the dashboard. See [Supabase token scopes](https://supabase.com/docs/guides/platform/personal-access-tokens).

```powershell
$token = Read-Host 'Temporary Pace token' -AsSecureString
try {
  $env:SUPABASE_ACCESS_TOKEN = [System.Net.NetworkCredential]::new('', $token).Password
  foreach ($name in 'calendar-add','calendar-sync','calendar-remove') {
    npx.cmd --yes supabase@3.7.0 functions deploy $name --remote=lbmddwfgkpyasseczzoc --use-api
    if ($LASTEXITCODE) { throw "Deployment failed for $name" }
  }
  npx.cmd --yes supabase@3.7.0 functions list --remote=lbmddwfgkpyasseczzoc
} finally {
  $env:SUPABASE_ACCESS_TOKEN = $null
  $token.Dispose()
}
```

### First-time Calendar setup only

Calendar runs on the existing Android app, the PC development site and Supabase. Vercel is optional. The Android app can refresh with the PC turned off. An internet connection is needed to connect, refresh, change or disconnect feeds. The rest of Pace works before Calendar is configured.

1. Sign in to [Supabase](https://supabase.com/dashboard), choose **Pace** and confirm the project reference is `lbmddwfgkpyasseczzoc`. Click **SQL Editor → New query**. Open [integrations-calendar.sql](supabase/integrations-calendar.sql), click **Raw** if viewing it on GitHub, copy the entire file, paste it into the empty editor and click **Run** once. The script creates the four tables, indexes, triggers, rate limiter and transactional sync function. It does not run any previous migrations. Do not run `db push`.
2. Open **Table Editor → public**. Check RLS is enabled for all four new tables. Only `calendar_sources` and `calendar_events` should have owner SELECT policies. Under **Database → Publications → supabase_realtime**, confirm these two tables are enabled. Leave `calendar_source_secrets` and `integration_rate_limits` out of Realtime. The SQL configures this automatically.
3. On Windows, open the project folder in File Explorer, right-click the folder background and choose **Open in Terminal**. Choose PowerShell. Run the commands below one at a time. The first npx command downloads the pinned [Supabase CLI](https://supabase.com/docs/reference/cli/introduction) into npm's cache. No global install or Docker is required. At login, approve the CLI in your browser and complete any verification prompt in the terminal. If linking prompts for the database password, enter it only in the terminal.

```powershell
Set-Location 'D:\PROJECT\PROJECT\Personal-analytic'
node --version
npx.cmd --yes supabase@3.7.0 --version
npx.cmd --yes supabase@3.7.0 login
npx.cmd --yes supabase@3.7.0 link --project-ref lbmddwfgkpyasseczzoc
```

4. In **Edge Functions → Secrets**, first check whether `PACE_INTEGRATIONS_KEY` exists. **Skip generation and upload if it exists.** Replacing this key makes existing links unreadable. On first setup, generate a 32-byte key using the following commands. This writes a new file in your Windows profile outside the repository. Back it up in your password manager or encrypted storage, then remove the unencrypted file after confirming upload. Keep the key out of chat, shell history, screenshots and all Vite variables.

```powershell
node -e "const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'); fs.writeFileSync(path.join(os.homedir(),'pace-integrations.env'),'PACE_INTEGRATIONS_KEY='+crypto.randomBytes(32).toString('base64')+'\n',{flag:'wx',mode:0o600})"
npx.cmd --yes supabase@3.7.0 secrets set --env-file "$HOME\pace-integrations.env"
```

5. Check that the secret **name** appears in the dashboard. Supabase supplies the project URL and service role to the functions. Leave `PACE_WEB_ORIGIN` unset for now. The exact origin list in [security.ts](supabase/functions/_shared/security.ts) contains `http://localhost:5173`, `http://127.0.0.1:5173` and Android's `https://localhost`. If you later deploy the PC site, run `npx.cmd --yes supabase@3.7.0 secrets set PACE_WEB_ORIGIN=https://your-project.vercel.app` with the actual stable HTTPS origin and no trailing slash. No wildcard origins or external feed hosts are needed in the browser.
6. From the same folder, deploy each function. Leave JWT verification enabled. The gateway check is followed by an Auth user lookup inside the handler. See [Supabase authorization](https://supabase.com/docs/guides/functions/auth-headers), [secrets](https://supabase.com/docs/guides/functions/secrets) and [deployment](https://supabase.com/docs/guides/functions/deploy).

```powershell
npx.cmd --yes supabase@3.7.0 functions deploy calendar-add --use-api
npx.cmd --yes supabase@3.7.0 functions deploy calendar-sync --use-api
npx.cmd --yes supabase@3.7.0 functions deploy calendar-remove --use-api
npx.cmd --yes supabase@3.7.0 functions list
```

7. Open **Edge Functions → Functions** and check all three names are active. GitHub OTA updates the client independently. Repeat the appropriate deploy command after changing server code. A client update alone cannot install tables or deploy these functions.

### Test on PC and Android

1. Run `npm.cmd run dev -- --port 5173 --strictPort`. Open [Pace locally](http://localhost:5173), sign in and select **Settings → Integrations → Calendar → Connect**. Name the source, select a color and paste a subscription URL in the masked field. Test with a non-sensitive calendar first. Use an ICS subscription address that can be fetched without signing in or cookies. A normal calendar webpage will fail. Do not make a private calendar public for this test.
2. Confirm the masked hostname and last update. Try **Refresh**, **Edit** and the **Enabled** checkbox. Add a second source in a different color. Open **Calendar** in the sidebar or press Ctrl+K, enter `:calendar` and press Enter. Compare a recurring event, exception and all-day date with the original. Select an event, choose **Create task from event**, confirm the due time, then save. Open the task and choose **Open calendar event**. Keep the Pace event reference in the notes. The link requires the occurrence to remain available. All-day tasks use local midnight.
3. On Android, check **More → Settings → Updates**. Use a signed [APK with versionCode 5 or newer](download.md), select **production**, tap **Check now**, finish edits and timers, then restart to update if offered. Open **More → Calendar** with the same account. Confirm the source added on PC appears. Check Home's **Up next** and **More → Today → Day timeline** against the agenda. Tap a calendar block to see details. Drag a task onto another hour and confirm only the task changes.
4. After one successful refresh, switch to airplane mode and reopen Pace. Check cached events and **Offline · Last updated**. Create a task, reconnect and check it reaches the PC once. Edit a source color on the PC with the phone open. Disconnect the test calendar and confirm it disappears from Calendar, Home and Today on both devices. User-created tasks stay intact. If a device is offline it clears the cached data on its next successful sync.
5. For automated checks use `npm.cmd test`, `npm.cmd run guard` and `npm.cmd run cap:sync` before Gradle. From `supabase/functions` with Deno 2 installed run `deno check **/index.ts` and `deno test --allow-env --allow-read --allow-sys`. The Edge tests use synthetic data and do not need a production key.

### Calendar limits and privacy

- Private ICS links act like passwords. Only the Connect request carries the link from the app. AES-GCM binds the encrypted value to its source and owner. No URL is saved in the offline queue or returned by the function. Only the hostname followed by `/…` is displayed. The server reads calendars, never edits them. Disconnect removes the stored secret and cached events. Revoke the original link at the provider if it was exposed.
- Event titles, times, locations and up to 300 characters of notes are readable by the owner through RLS and cached on signed-in devices. Protect the device. Calendar backup metadata contains source ID, name, color, enabled state and last sync only. Restoring a backup does not reconnect calendars. User-created tasks remain ordinary task data.
- Sync runs on open, foreground, reconnect, manual refresh and every 15 minutes while visible. The last good calendar stays visible on errors. Google and other ICS publishers can lag for hours. The server accepts HTTPS on port 443, converts webcal to HTTPS, checks every DNS result, pins the connection to a validated address and permits up to three checked redirects within 10 seconds and 5 MiB. No credentials in the authority, local addresses, literal IP hosts or login pages. Hosted runtimes must support the DNS and TLS APIs. Failures do not bypass these controls.
- The rolling window is seven days back through 60 days ahead. Over 2,000 occurrences or excessive recurrence work triggers an error instead of a partial replacement. UTC instants display locally. All-day dates stay on their original calendar day. Floating times use the feed timezone when supplied and UTC otherwise. Home shows the next three starts and a free-until line when the next start is over an hour away and no timed event is running. The limiter allows six adds and 30 each of sync and remove per account per minute. Sync requests are per source.

## Appearance

Pace opens with **Slate** and follows the system color mode. Under **Settings → Appearance** select dark, light or system. Slate uses rounded charcoal or light cards with blue highlights. **Terminal** uses compact corners, tinted surfaces and green highlights. Accent **Default** follows the preset. Explicit blue, green, amber and cyan overrides apply to both presets. Preset, mode and accent sync independently.

**Daily focus target (minutes)** defaults to 120. Press Enter or leave the field to save a whole number. Clear it or enter zero to show just the logged minutes. The preference syncs independently of appearance. Home totals today's logged task focus sessions, compares this week's study time to the sum of active subject targets, and counts active dated goals that are on track or ahead. The hero starts focus for the next scheduled task, falling back to a priority or another task on today's plan.

JetBrains Mono is included offline at weights 300, 400, 500 and 700. Font choice and the optional Terminal-only CRT effect stay on this device. Reduced motion disables animated effects.

Use **:_**, `:` outside a field or Ctrl+K to jump to any screen or run a quick action. Use arrows, Enter and Escape in the palette. N creates a task and / focuses search. More opens the additional tools on phones. On desktop use the palette for tools outside the sidebar. Choose a goal tile to feature it, then open its title for history and editing. Task group and priority filters remain available alongside the main tabs.

[Compare Home, Goals, Tasks and Timers in both modes and widths](docs/slate/README.md). To test sync, change the preset on one device and the focus target on another, reconnect both and verify both values persist. Check Android launch graphics, system bars and gesture clearance on hardware.

## Everyday Tools

Pace opens on **Home**. The [Home header](docs/home-strip/README.md) always shows local time and weather. Tap either card to open its tool. Set a city in Weather to see forecasts. Cached readings show their age offline or after 15 minutes. Use the sliders to show, hide and reorder the lower widgets. Clocks in this list controls only pinned world clocks. Tap a widget heading to open the full tool. The phone tabs are Home, Tasks, Goals, Notes and More. More opens Today, Checklists, Timers, Study, Clocks, Weather, Stats and Settings. Desktop has direct sidebar links. Use **Add** on Home, **New task** on Tasks or N on desktop.

### Data and setup

The configured Supabase project already has the six V3 tables. For a different project, also run the supplied Everyday Tools SQL in SQL Editor after migrations 001–004. On a Pace project without `public.set_updated_at()`, use `public.pace_goal_stamp()` in those six triggers. It preserves explicit client timestamps. Enable the supplied owner policies and Realtime publication entries, revoke anonymous access and limit authenticated grants to SELECT, INSERT and UPDATE. No additional migration or service key is used.

All twelve collections are included in Settings backups. The six original collections use the transactional `pace_apply` function. Notes, checklists, checklist items, study subjects and study sessions replay in order through Supabase's table API with client UUIDs, timestamp conditions and soft deletes. A retry can resume after partial delivery. Settings use one row per user with independent field timestamps and conditional retries to preserve unrelated edits. Collections without a sequence use paginated reads including tombstones. Offline work requires one online sign-in on each installation. Reopen Pace to replay queued changes.

Timers, active study runs, sound and vibration preferences and cached forecasts stay on the device. World clocks, clock format, city, temperature units, timer presets, Pomodoro configuration and Home layout sync. Keep device clocks accurate. Settings backups cover synced records, excluding running timers, unsaved drafts and device-only preferences.

### Checkpoint tests

Run `npm test` and `npm run build`. Use `npm run preview` for browser offline tests. On Android with USB debugging, run `npm run cap:sync` followed by `npm run android:run` and select your device. Allow each build to finish before the next sync.

1. **Data.** Export Settings JSON and check that notes, checklists, checklist_items, study_subjects, study_sessions and user_settings accompany the planner and goal collections. Restore only a trusted backup for the same account. Older backups remain readable.
2. **Notes and lists.** Type a note and preview headings, bold, list items, checkboxes and HTTP(S) links. Raw HTML stays text. Wait half a second for autosave. Edit the same note from another device and try Reload or Keep mine. Enter three list items, drag the handle or use the item arrows, check one and try Uncheck all, Duplicate and Archive. Pin a note and a list for Home.
3. **Timers.** Save a preset. Start two countdowns and pause one. Test the stopwatch and configure one-minute Pomodoro intervals. Start task Focus on Today and check Stats. New intervals apply to the next run. When both auto-start options are on, elapsed phases continue until you stop the run. Stop before leaving for a long period.
4. **Study.** Add a subject, weekly target and exam date. Start a stopwatch, reopen Pace and save once. Complete a subject Pomodoro and verify one entry per work phase. Add, edit and delete a manual session. Check Monday-based totals and the local-day streak in Stats.
5. **Clocks and weather.** Add two IANA zones, switch clock format and reorder. Search for a city, switch units, go offline and reopen. The last forecast stays visible with its fetch time. Automatic refresh uses a 15-minute cache. Refresh or pull down on the forecast to request an update. Optional location access saves rounded coordinates. City queries and forecast coordinates go to [Open-Meteo](https://open-meteo.com/en/docs), which provides forecast data. City results use its [geocoding API](https://open-meteo.com/en/docs/geocoding-api).
6. **Home.** Hide and move widgets on the phone, change another setting on PC, reconnect and check both. Test Android Back from a dialog, a tool under More and Home. Verify both themes and that navigation clears the gesture bar.

### Timer alerts

On Android, open Timers and grant notification permission on Android 13+ and **Alarms & reminders** access on Android 12+ for timely alarms. If declined, delivery can be late or unavailable. Check system notification channels, battery restrictions and Do Not Disturb if alerts are silent. Test with a locked screen, then pause a timer and confirm the original alert was cancelled. Android pre-schedules the next 32 automatic phases and replenishes them when Pace runs. Force-stop can prevent alarms. See [Capacitor Local Notifications](https://capacitorjs.com/docs/apis/local-notifications).

Browser alerts need an open app. Sound and notifications depend on browser permissions and user interaction. A suspended tab catches up on return. Screen wake locks are best effort. Settings controls timer sound and Android haptics separately.

## Widgets

### Notes for Android

1. [Update to Pace 1.2.0 or newer](download.md). In **Notes → Widget order**, drag the handles up or down or use the arrows. Changes save as you move. The first three unpinned notes appear on both Pace Home and your Android widget. Until you choose an order, the newest notes appear first. Once you arrange them, new notes follow the ordered list. Editing a note does not promote it.
2. Choose **Notes → Add widget** or long-press the phone home screen and choose **Widgets → Pace → Notes**. Resize the widget as needed. Tap a row to edit its note or **Reorder** to open the list in Pace.
3. Pin a visible note and check that the next unpinned note takes its place. If you pin all notes, the widget shows an empty message. Pinning hides previews from widgets only. Notes remain available in Pace and its backups. Anyone who can see your home screen can read the displayed previews.
4. Try changing the order offline, then reconnect. The order syncs as a single preference. If you pin or move a note on another device, open Pace on your phone and allow it to sync before checking the launcher.

### Today’s Focus for Android

1. Install a build from Step C or later with a compatible signer. Open **More → Today → Add widget** and approve placement. Alternatively, long-press the home screen and choose **Widgets → Pace → Today’s Focus**. The card starts at 4×2 and supports resizing.
2. Pin a task for today with a time and category. Return to the launcher. Check the task title, local due time, category and remaining count against Today. The count includes planned work even if it has no due time or pin.
3. Tap the title to edit the task. Tap **Start** to start its Pomodoro with the duration saved in Timers. Pause it, return to the launcher and tap **Open timer**. The same session should still be paused. Use **Discard** to avoid logging a test session.
4. Repeat with Pace swiped out of Recents. Complete the task in Pace and check the next priority or earliest outstanding deadline. With no eligible task, the card opens Today. After midnight, the next Android refresh prompts you to open Pace for the new day.

### Coin Jar for Android

Install the Step B APK or later, sign in, then open **Goals → Add widget** and confirm placement. You can also long-press an empty space on your Android home screen and choose **Widgets → Pace → Coin Jar**. Start at 2×2 and long-press to resize. The Step A test APK predates the launcher widget.

Tap the jar to open its goal. When several goals are available, use **⇄** to cycle through them. Each widget remembers its own choice. An empty jar opens Goals. Check in from Pace, return to the launcher and check the percentage and coin pile. Completion turns the jar gold for 24 hours. At the next update after expiry, the widget falls back to the first active goal. Android schedules refreshes roughly every 30 minutes and may delay them to save power. Archiving or deleting a goal switches jars when Pace publishes the change.

To test navigation, tap the widget while Pace is in the background. Repeat after swiping Pace out of Recents. Check the goal title in both cases. Sign out to clear the widget contents.

### Local data bridge

The Android app saves a private, offline snapshot of up to three unpinned notes (ID, color, title and excerpt limited to 72 characters each for text), the selected task, planner count, goal progress, focus length, whether a Pomodoro exists, theme and update time. Signing out clears it. Widgets read this snapshot without connecting to Supabase. Open Pace to pick up remote changes while the app is closed. The widget prioritizes today's first pinned task, then the earliest incomplete task due today or overdue. Home still prefers the next scheduled task.

To check the bridge on a debug installation, sign in, pin a task for today, then return to the Android home screen. Run `adb shell run-as com.personal.pace ls -l shared_prefs/pace_widgets.xml` to check the file timestamp without printing private data. Edit the pinned title and repeat. The timestamp should advance.

## Live updates

Android only. The current release is `com.personal.pace` version **1.3.0**, Android **versionCode 5**, minimum **5**. `package.json` owns these values. GitHub adds the workflow run number to identify each immutable bundle, for example `1.3.0+42`. Open **More → Settings → Updates** for the active bundle and channel, Android code, build date, selected channel and last check. Vercel continues serving the PC site and its service worker separately.

| Change | Delivery |
| --- | --- |
| Compatible HTML, React, CSS, images, planner and other web logic | Encrypted OTA ZIP |
| Kotlin or Java, launcher widgets, permissions, plugins, native resources, configuration or public keys | New signed APK |
| Database schema or RLS | Separate reviewed database operation |

### Provision once

1. On a trusted PC, use Node 22.12+, JDK 21, GitHub CLI and a clean checkout of the reviewed main branch. Run `npm ci` and `gh auth login --web`. Confirm `gh auth status` and verify the two public client variables in ignored `.env.local`. Restrict write access to the private repository. Writers who can edit workflows can access Actions secrets. Never run unreviewed branches with those secrets.
2. In this workspace open PowerShell, run `. .\.android-tools\activate.ps1` and `npm.cmd run setup:release`. Elsewhere put JDK 21 on PATH first. The interactive command generates two independent OTA key pairs, a PKCS12 Android keystore and a dedicated publisher password. It writes and tests an encrypted backup in `$HOME/Pace-release-v1.enc`. Keep the long, unique passphrase in a password manager and copy the encrypted file to two offline locations. The backup uses scrypt and AES-256-GCM. Loss of the Android signing key prevents in-place upgrades. A rerun decrypts the same backup and refuses conflicting key pins.
3. At the hidden local prompt use a temporary [Supabase personal access token](https://supabase.com/dashboard/account/tokens). Select only Pace and grant **Database → Read and write**. Under **Application services**, grant **Read only** separately to **API keys** and **API key secrets**. A read-only token can pass the account query but cannot apply the Storage policies. Setup checks the transaction before publisher creation. It distinguishes a 403 listing keys from a 403 reading one key secret and prints only recognized [missing permission names](https://supabase.com/blog/scope-your-personal-access-tokens). Check the two Application services permissions and your project role before retrying. Paste the entire generated value beginning with `sbp_`. If the terminal reports empty input, try right-click to paste. On HTTP 401 or 403 the prompt stays open. Revoke the rejected token, check the project and permissions, then enter a replacement or press Ctrl+C to quit. It authorizes project management, including local use of the project's administrative API key for publisher creation. Setup prefers a modern secret key and requests it by UUID. If only legacy admin keys exist, it uses the [key list endpoint](https://supabase.com/docs/reference/api/v1-get-project-api-keys) to read the legacy service role and checks its project and role. Neither credential goes to GitHub, the backup or the app. The script adds one confirmed machine identity with a publisher claim and applies [Storage policies](supabase/ota-storage.sql). It expects exactly one non-publisher account and keeps public signups off. Revoke the temporary token after use, including on failure. Never paste any credential into chat.
4. Verify **Supabase → Storage → pace-updates** is private. RLS binds the owner and publisher by UUID. The owner reads. Only the publisher inserts ZIPs and replaces channel pointers. There is no client delete policy. Review other Storage policies before adding permissive grants. Existing personal data stays protected by its owner RLS. Prune old ZIPs administratively, preserving all live channel targets and recent recovery releases.
5. The command uploads the following GitHub Actions secrets through stdin. Inspect names only in **GitHub → Settings → Secrets and variables → Actions**.

| Purpose | Secret names |
| --- | --- |
| Vite public settings | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |
| OTA signing | `OTA_SIGNING_PRIVATE_KEY`, `OTA_MANIFEST_PRIVATE_KEY` |
| Restricted publisher | `OTA_PUBLISH_EMAIL`, `OTA_PUBLISH_PASSWORD` |
| APK signing | `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` |

Public Actions variables are `OTA_BUNDLE_PUBLIC`, `OTA_MANIFEST_PUBLIC` and `ANDROID_CERT_SHA256`. Leave `PACE_OTA_ENABLED` unset until the first release is installed. The APK exposes these public verification materials, Supabase project URL and public client key, app ID, bucket name, version and channel names. Downloads use the signed-in owner's existing session and short-lived bearer URLs. Keep URLs private. Pace has no existing CSP to amend. No new update host is added. The only OTA origin is `https://lbmddwfgkpyasseczzoc.supabase.co`. The external [APK instructions](download.md) open on GitHub. Capgo Cloud automatic updates, stats and preview are disabled.

### Install and release

1. Select **Actions → Signed Pace APK → Run workflow → main**. The build tests, syncs Capacitor, embeds the verification keys and minifies with R8. An isolated job signs the APK, verifies its certificate fingerprint and creates a stable GitHub Release with `Pace.apk` and `Pace.apk.sha256`. Check the fingerprint independently against the backup before trusting the first installer. Only the APK release job has repository write permission.
2. The existing debug APK uses a different signer. First finish timers and drafts, check Synced on the phone and PC, verify the data on the PC and save a JSON backup outside app storage. Confirm the new APK and sign-in access before removing the debug app. Uninstalling wipes pending changes, local timer data, session and launcher widgets. Install the release, sign in and add the widgets again. Future releases must retain the same certificate.
3. Install [Obtainium](https://obtainium.imranr.dev/) and configure its GitHub source with an expiring fine-grained token restricted to `bhaikar/Personal_Pace` with Contents read and required Metadata read. This can read repo source as well as releases. Keep the token only in Obtainium, exclude secrets from exports and avoid API proxies. Add `https://github.com/bhaikar/Personal_Pace`, filter assets with `^Pace\.apk$`, skip prereleases, and use notifications with manual installation. Only allow unknown-app installation for your trusted installer. Android may defer background checks.
4. Set repository Actions **variable** `PACE_OTA_ENABLED` to `true`. Pushes to main target production. Pushes to beta target beta. The first push needs an existing branch or a new branch from reviewed main. The workflow runs pinned actions, clean installation, compatibility checks, typecheck, tests and build before signing. A fresh run publishes the immutable encrypted ZIP before the signed pointer. Re-running an old attempt does not publish. Use a new push or dispatch. No production key is needed for a local check.
5. Native changes require increasing `nativeVersionCode`, updating `minNativeVersionCode` and the version in package.json, refreshing package-lock.json, capturing a new reviewed API snapshot in `native/<code>.json` and running the manual APK workflow. Never edit an old snapshot. `npm run guard` checks imports and direct bridge calls against the declared floor. Use named registerPlugin imports, literal identifiers and direct bridge methods. The guard cannot infer arbitrary native behavior. Review native changes and browser compatibility separately. A phone below the minimum sees an APK link and skips the ZIP.

### Safe activation and recovery

- Pace checks after startup and foregrounding, limited to once per 15 minutes per selected channel. Select **Check now** to override the interval. Offline failures are silent for automatic checks. Download requires a signed-in session. A staged bundle can activate offline. A normal check never calls the plugin's background auto-install path.
- Capgo V2 checks the RSA-wrapped SHA-256 of the decrypted ZIP. A second signed manifest binds the package, channel, native minimum, version, sequence, hash and encryption parameters. Only a verified installed candidate may activate. Default activation occurs on a safe cold launch. **Apply updates immediately** offers a tap-to-restart toast. Complete or discard timers, including paused sessions, and finish edits first. An Android process can survive a Recents swipe. For a cold test, close Pace from Android app settings and reopen it.
- A committed login or workspace screen calls `notifyAppReady()`. Capgo has an eight-second watchdog. A process-death marker protects the next start. Recovery uses the previous successful bundle and falls back to the APK. Pace remembers rejected hashes. **Reset to the built-in version** restarts the APK assets. To withdraw a faulty release, turn off publishing, revert the offending web change, test it, re-enable publishing and publish a fresh higher sequence. Repointing a channel at an older sequence can trigger replay protection. Removing a remote pointer cannot revoke an already downloaded offline bundle.
- For OTA key rotation, pause publishing, keep the Android certificate, generate new independent RSA-2048 signing pairs under owner control, back up the new private material encrypted, replace the two matching private secrets and SPKI public variables, increment the native version and minimum, then distribute a signed APK before resuming OTA. An old client cannot trust a new key. After suspected compromise revoke affected credentials, audit workflow access and replace the APK from a trusted channel. Never use the setup command to replace the Android keystore.

### Verified Android rollout

On 2026-12-19 the OnePlus received production 1.1.0+15 and beta +16 on signed APK 1.1.0 (versionCode 3). A repeat-publication bug stopped +17 before upload. After the fix, production +18 reached the phone. The signed beta +19 recovery test returned to the previous working +18 bundle and the next beta check showed **Release blocked**. A normal beta push restored the channel with +20. These are historical test versions. Check the latest successful [workflow](https://github.com/bhaikar/Personal_Pace/actions/workflows/ota.yml) for current versions.

The top line of **Settings → Updates** identifies the running bundle. The selected channel controls the next check. They can differ temporarily when you switch channels or after a rollback. Leave **production** selected for daily use.

### Test the release path

1. Run `npm run guard`, `npm test`, `npm run cap:sync`, then from android run `.\gradlew.bat :app:testDebugUnitTest :app:assembleRelease`. From the repository root run `npm run ota:rehearse`. This tests a disposable signing certificate, encrypted backup round trip, both channels and tamper rejection. Never distribute the rehearsal APK.
2. On the release phone choose **beta**. Push a temporary change to the Updates caption on beta. Check the Actions summary, select **Check now**, verify the current screen stays usable and restart. Confirm the new caption, sequence and channel. Repeat with a paused Pomodoro and an open task editor. Verify that both prevent switching.
3. Only after a good beta has run, use **Actions → Pace web updates → Run workflow → beta** and enable **rollback_drill**. This deliberately replaces only the beta ZIP's entry page with a signed page that never signals readiness. Select Check now and restart. Wait for recovery, check the prior caption and version and verify a second check skips the failed hash. The drill cannot run on main. Restore the beta pointer immediately with a normal dispatch on beta, then switch the phone back to production. Avoid testing with unsaved work.

## Mobile app

Pace for Android uses Capacitor 8, package `com.personal.pace`, and the same Vite output, database, Auth and Realtime as the Vercel site. Keep Vercel on `npm run build` and output directory `dist`. The browser registers the PWA service worker. The Android WebView serves packaged files locally and skips registration. Redeploying Vercel does not update installed APKs.

### Build and run on Windows

For the local workstation with a provisioned `.android-tools` directory, run `. .\.android-tools\activate.ps1` from PowerShell in the repository root to use its SDK and JDK. The tools are ignored by Git. For a fresh checkout, use the steps below.

1. Install Node 22.12+ and [Android Studio](https://developer.android.com/studio). In the setup wizard select Standard and finish the SDK downloads. In **More Actions → SDK Manager** (or **Tools → SDK Manager**) install Android SDK Platform 36, Platform Tools, Build Tools 35.0.0 and 36.0.0 and Android SDK Command-line Tools. Enable **Show Package Details** to select versions. For a virtual device install Android Emulator too.
2. Set `ANDROID_HOME` to the SDK location displayed there, typically `%LOCALAPPDATA%\Android\Sdk`. Use JDK 21 for Gradle. Set `JAVA_HOME` to its directory and choose that same JDK under **Settings → Build, Execution, Deployment → Build Tools → Gradle**. Add `%ANDROID_HOME%\platform-tools` and `%JAVA_HOME%\bin` to Path. Reopen PowerShell and check `java -version` and `adb version`.
3. From the repository root run `npm ci`. Configure `.env.local` as described in the Supabase section with the same two public Supabase variables used on Vercel. Never put a service-role key in this app. Run `npm run cap:sync` after every web or plugin change. It builds the web app and copies it to Android. Use `npm run android:open` to open the project in Studio and let Gradle sync.
4. On your phone go to **Settings → About phone** (on Samsung, **Software information**). Tap **Build number** seven times and enter the PIN. In **Developer options** enable **USB debugging**. Connect with a data cable, unlock the phone and approve this computer. Run `adb devices -l` and confirm the state is `device`. For an emulator, open **Tools → Device Manager → Create Virtual Device**, select a Pixel and API 35 or 36 image, finish and click Play.
5. Run `npm run android:run` and select the target, or select the app and device in Studio and press **Run**. To build a standalone debug APK, run `npm run android:debug` from Windows. Install it with `adb install -r android\app\build\outputs\apk\debug\app-debug.apk`. On other operating systems use `npm run cap:sync` then `cd android` and `./gradlew assembleDebug`.
6. For manual installation, copy that APK to Downloads and open it in Files. If blocked, open **Settings → Apps → Special app access → Install unknown apps**, select the file manager and turn on **Allow from this source**. Tap the APK, install, then turn the permission off. USB installation through adb does not need that file-manager permission. Avoid uninstalling while there are unsynced edits.

### Phone checks

- Sign in online with email and password. Force-stop Pace and reopen it. Android uses Preferences for session storage. The PC keeps its browser session. Preferences uses app-private storage without additional encryption. Android backup is disabled.
- Open Goals, a jar and the custom deposit dialog. Back closes the dialog, returns to the shelf, goes to Home, then exits. Check both themes and the navigation in landscape. Cold launch uses the system theme before the saved app appearance loads.
- Use the same account on your PC. Confirm Realtime connected, then rename a task and add a coin in each direction without refreshing. Switch the phone to airplane mode, add another coin, reopen offline, reconnect and check the other device receives exactly one entry. Background the phone, edit from the PC and resume. The queue replays while the app is open.
- In Settings toggle **Coin haptics**. Check one deposit, a milestone and completion for increasing feedback on supported phones. Regenerate the launcher and light/dark splash assets from `assets/logo.svg` with `npm run android:assets` before syncing.

### Signed release and Google Play

1. Verify the production Supabase settings and run `npm test` and `npm run cap:sync`. Update `nativeVersionCode` and `version` in package.json. Gradle reads both values. Follow [Live updates](#live-updates) to embed public verification keys before release. Verify the current [Play target API requirement](https://developer.android.com/google/play/requirements/target-sdk).
2. Open Studio with `npm run android:open`. Select **Build → Generate Signed Bundle / APK → Android App Bundle → Next**. Select module **app**. Choose **Create new** for the first upload or use your existing upload keystore. Save it outside Git, set strong passwords, choose an alias and validity of at least 25 years, fill in certificate details and back up the key and passwords securely.
3. Choose the destination folder, select **release**, and click **Create**. Use **Locate** to find the signed `.aab`. For direct distribution repeat with **APK**. A different signing key cannot update a debug installation. Sync and export a backup before replacing it.
4. In [Play Console](https://play.google.com/console), create the app, complete its listing and required policy declarations, including app access for sign-in, privacy and Data safety. Under **Testing → Internal testing** create a release, enroll in [Play App Signing](https://developer.android.com/studio/publish/app-signing), upload the signed bundle, add release notes, review and roll out to selected testers. Use the opt-in link to verify a Play installation before requesting production access. Complete any required closed testing shown for your account. Keep public Supabase signups disabled.

### Recover a Pace password

On the PC, open the web app and choose **Forgot password?** Enter the existing owner email, select **Email reset link**, and open the latest link on the same computer. Choose **Set a new password**, enter it twice, select **Update password**, then **Continue to Pace**. Sign in again on Android with the new password. This uses Supabase Auth's [password reset flow](https://supabase.com/docs/guides/auth/passwords#resetting-a-password). The Android app uses email and password, so open recovery links on the PC.

If the link opens the wrong site, check **Authentication → URL Configuration** in the project. The exact PC origin including the trailing slash must be allowed. For local testing, run the app at `http://localhost:5173/` and use that URL for local redirects. Request a fresh link after correcting the configuration. Opening a recovery link alone does not update your password. Keep signup disabled and retain your original user account so your owner-scoped records remain available.

## 1. Set up Supabase

1. Sign in to [Supabase](https://supabase.com/dashboard), click **New project**, choose your free organization, enter **Pace**, generate and save a database password, pick a nearby region, then click **Create new project**. Wait for provisioning.
2. On a fresh project, run [001_pace.sql](supabase/migrations/001_pace.sql) once in **SQL Editor → New query**, then run [002_pace_client_grants.sql](supabase/migrations/002_pace_client_grants.sql). The first creates the tables, owner policies, sync function, update triggers and Realtime memberships. The second limits client access to the sync sequence and trigger function. Both migrations have already been applied to the hosted Pace project.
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

## Goals & Milestones

For fresh installations, run the numbered SQL migrations in order. Migration 003 adds the goal tables and nullable task goal link. An installation that already has the specified goal tables, RLS policies, timestamp triggers, Realtime memberships and task column can go directly from 002 to 004. Migration 004 extends the existing sync function. The configured Pace project has all four installed.

### Coin jars

The coin jar update needs no database changes. Run `npm test` for calculation, task-link and replay checks. Start the app with `npm run dev` and sign in. For offline checks, use `npm run build` followed by `npm run preview` on localhost or use your HTTPS deployment.

In Goals, choose New goal, enter a title, target, unit and optional deadline, then save. Select the jar to edit it. Confirm the goal stays on its shelf after refreshing.

The pile shows the total of live check-ins divided by the target. It draws up to 52 stacked coins, three overflow coins and four falling coins. A small deposit may leave the visible stack unchanged on a large target. The exact balance is always shown in the detail view. The streak counts consecutive local calendar days with a deposit, starting today or yesterday.

Try a target of 1,000 with unit `₹` or `$`. Add a 50% milestone, then use **+** to deposit 500 with a note. Look for four falling coins, a glint, confetti, and a history entry such as **+₹500**. Repeat to see the completed jar overflow. Turn on reduced motion on your device to skip the animations. **Settings → Coin drop sound** is off by default and saved on this device. Browsers may require a tap or keypress after opening Pace to allow audio.

Open a jar and add a milestone with a percentage preset. Choose Check in for one unit, or + for an amount and note. Cross the target, then delete or undo the entry and check the milestone and goal status. Reopen at full progress to keep the jar active until it crosses its target again. With a deadline, pace compares progress with elapsed calendar days using a five percentage point on-track band.

In a task’s details, choose an active goal. Mark the task done, then reopen and complete it again. Its goal history should show one active task check-in worth one unit. The task and its check-in sync in the same transaction. Changing the goal on a completed task moves its coin. A manually deleted task check-in stays deleted on title edits.

On Today, use Check in beside an active goal. To test sync, open the same account on two devices, add an entry, and watch the second jar fill. Disconnect one device, add another entry, reload offline and reconnect. Check that history contains each entry once. Settings exports and restores goals, check-ins and milestones with the rest of the planner. Older backups remain supported.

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

Pace stores each account's pending batches and records in IndexedDB. A batch is committed locally before it appears in the UI. Each reconnect replays batches with their original edit times, then pulls paginated changes. Postgres assigns a per-write sequence under an owner lock. This sequence is the incremental sync watermark, so an offline edit with an old wall-clock timestamp can still reach every device. `updated_at` chooses the winning row. Keep device clocks set automatically. Realtime wakes the pull loop on all twelve tables, with catch-up on foregrounding, resubscription and a 30-second retry. Supabase outages leave the queue intact. The app must be open to replay it.

Use the deployed HTTPS URL for installation on phones. On iPhone open Safari, tap **Share → Add to Home Screen → Add**. In Chrome or Edge use the address-bar install icon or the browser menu's **Install** option. Open Pace and sign in online once per installation before going offline. Browser storage clearing removes local data including unsent edits.

## 7. Settings and deployment

Run `npm run dev`. Under Settings, add a category, switch between light, dark and device appearance, and export a JSON backup. Import the file, review the record count and click **Restore backup**. Restore merges records by ID into the same account. A matching ID takes the backup value as a new edit. The backup contains your planner data as plain text.

### Deploy to Vercel

1. Sign in to [Vercel](https://vercel.com/dashboard). Click **Add New → Project**.
2. Under **Import Git Repository**, connect your GitHub account if prompted. Grant access to **bhaikar/Personal_Pace**, find **Personal_Pace**, and click **Import**.
3. Set the project name to an available name. Choose **Vite** under **Framework Preset**, leave **Root Directory** at the repository root, and use **main** as the production branch. Under **Build and Output Settings**, use **npm run build** for Build Command and **dist** for Output Directory. The repository includes these defaults.
4. Expand **Environment Variables** and add the following two values from the same Supabase project. Enable the **Production** environment for both. Include **Preview** if you want preview deployments to access that project.

   | Name | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Project URL, e.g. `https://your-project-ref.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | Publishable key or legacy anon public key |

5. Click **Deploy**. After the build finishes, open **Visit**, and copy the stable production origin, e.g. `https://your-project.vercel.app`.
6. Open the Supabase project. Go to **Authentication → URL Configuration**. Set **Site URL** to the production origin, then click **Save changes**. Under **Redirect URLs → Add URL**, add that same URL with a trailing slash, e.g. `https://your-project.vercel.app/`. Keep `http://localhost:5173/` for local development. If using a custom domain, repeat for that origin. Password sign-in itself requires no redirect.
7. Open the production URL on your laptop and phone, sign in with the same account, and create a task on one device. Check it arrives on the other without refreshing. Repeat with a category, a completed focus session, and a deletion. Disconnect the phone, edit a task, reload, reconnect, and verify convergence on both devices.
8. To change keys later, use **Vercel project → Settings → Environment Variables**. Save the values, then open **Deployments → latest deployment → ⋯ → Redeploy** so Vite embeds the new public values.

Provider references: [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite), [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables), [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys).

### Project layout

```text
supabase/migrations/   Schema, RLS, triggers, Realtime and transactional writes
src/app/               Navigation, workspace provider, theme and dialogs
src/data/              Validation, Supabase client, sync engine and IndexedDB
src/features/          Planner, Goals, Everyday Tools, Home, Stats and Settings
src/lib/               Local dates, recurrence, smart groups and backups
tests/                 Domain and durable sync tests
public/                PWA icons
```
