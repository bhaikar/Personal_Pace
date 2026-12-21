package com.personal.pace;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        PaceUpdates.Companion.recover(this, getIntent().getComponent() != null &&
            "com.personal.pace.WidgetEntry".equals(getIntent().getComponent().getClassName()));
        registerPlugin(PaceUpdates.class);
        registerPlugin(PaceBarColors.class);
        registerPlugin(WidgetBridge.class);
        registerPlugin(MusicBridge.class);
        super.onCreate(state);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        // Channel sound and vibration are immutable after creation on Android.
        NotificationManager manager = getSystemService(NotificationManager.class);
        for (int i = 0; i < 4; i++) {
            boolean sound = (i & 1) != 0;
            boolean vibrate = (i & 2) != 0;
            String mode = sound ? "sound" : "silent";
            NotificationChannel channel = new NotificationChannel("pace-timer-" + i,
                "Timers • " + mode + (vibrate ? " + vibration" : ""),
                NotificationManager.IMPORTANCE_HIGH);
            if (!sound) channel.setSound(null, null);
            channel.enableVibration(vibrate);
            manager.createNotificationChannel(channel);
        }
    }
}
