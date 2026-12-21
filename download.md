# Pace for Android

[Download the latest signed Pace.apk](https://github.com/bhaikar/Personal_Pace/releases/latest/download/Pace.apk) · [SHA-256](https://github.com/bhaikar/Personal_Pace/releases/latest/download/Pace.apk.sha256) · [Release history](https://github.com/bhaikar/Personal_Pace/releases)

Sign in to GitHub with access to this private repository. The first signed release is [Pace 1.1.0, Android versionCode 3](https://github.com/bhaikar/Personal_Pace/releases/tag/android-v1.1.0-3). Older `Pace-debug.apk` builds use a different signing certificate.

## Updating an existing signed release

[Now Playing](README.md#now-playing-on-android) requires Pace 1.3.0 (Android versionCode 5) or newer. Install the signed APK to add the Android integration, then use **More → Settings → Integrations → Now Playing → Connect**. Notification access is optional.

The Notes widget requires Pace 1.2.0 (Android versionCode 4) or newer. Finish edits and timers, open the latest signed APK above and tap **Update**. Keep your installed app and data. If Android refuses the update, stop and check the signing certificate instead of uninstalling.

Open **Notes → Widget order**, drag the notes into place, then select **Add widget** in Notes. The first three unpinned notes can show previews on your phone home screen. Pin anything you want to keep off the widget.

## Moving from the debug app

1. Download the signed APK first. Finish timers, save drafts and confirm the latest phone changes are visible on your PC.
2. On the PC, choose **Settings → JSON backup → Export JSON**. Verify that the file was saved. If anything is missing, keep the debug app installed until sync is complete.
3. The debug and release certificates differ. Uninstalling the debug app removes local data and widget placement. After the checks above, uninstall it once and open the downloaded Pace.apk to install.
4. Sign in, check your data and open **Settings → Updates**. The first release shows Android versionCode 3. Add your widgets again. See [Live updates](README.md#live-updates).

For future native releases, use Obtainium with the [Pace repository](https://github.com/bhaikar/Personal_Pace), stable releases only, and the asset filter `^Pace\.apk$`. Approve installation after finishing edits and timers. Allow installs only from your chosen installer.
