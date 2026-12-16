# Test Pace on Android

**[Download Pace-debug.apk](https://github.com/bhaikar/Personal_Pace/releases/download/android-test-f3b17b9/Pace-debug.apk)** · [Step A release](https://github.com/bhaikar/Personal_Pace/releases/tag/android-test-f3b17b9) · `f3b17b9`

This build saves widget data privately on your phone. **No Pace widgets appear in the Android picker yet.** Coin jar arrives in Step B and Today's focus in Steps C and D.

## Install on your phone

1. Sign in to GitHub in your phone browser with access to this private repository. Open the download link above in that same browser. If you see a 404, check which GitHub account is signed in.
2. Open **Downloads → Pace-debug.apk**. Choose **Update** if Pace is installed, or **Install** for a first installation. If Android rejects the update, keep the existing app installed to protect pending offline edits.
3. Open Pace and sign in if prompted. You can run these checks without your PC or its Wi-Fi network.

## Phone checklist

Use temporary items. Changes sync to your real Pace account.

- [ ] Create a task due today and mark it as a top priority. Home still prefers the next scheduled task.
- [ ] Create a test goal with a target of 10 and add one coin. Check that the jar shows 10%.
- [ ] Return to the Android home screen, reopen Pace and confirm the task and jar progress are still there.
- [ ] After Pace shows **Synced**, turn on airplane mode, rename the test task and return to the Android home screen. Reopen Pace and confirm the new title is visible. Reconnect and wait for **Synced**.
- [ ] Delete the temporary items after testing.

## Optional snapshot check with USB debugging

The phone checks above verify app behavior. To check that the bridge writes its private file, connect the phone to a PC with ADB, authorize the connection and run this after sending Pace to the background.

```powershell
adb shell run-as com.personal.pace stat -c %Y shared_prefs/pace_widgets.xml
```

Wait a few seconds, edit the pinned task title, send Pace to the background and repeat the command. The second timestamp should be larger. This prints only the modification time.

**APK SHA-256** `cbaed62718479500872815895a2c73fba55baca328e0f44dc3ba80afbeafdd83`
