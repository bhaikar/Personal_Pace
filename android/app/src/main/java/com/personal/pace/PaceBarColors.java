package com.personal.pace;

import android.graphics.Color;
import android.os.Build;
import android.view.Window;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PaceBarColors")
public class PaceBarColors extends Plugin {
    // Android 15+ draws the themed WebView behind the bars.
    @PluginMethod
    @SuppressWarnings("deprecation")
    public void apply(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 35) {
            call.resolve();
            return;
        }
        String background = call.getString("background", "");
        String surface = call.getString("surface", "");
        if (!background.matches("#[0-9a-fA-F]{6}") || !surface.matches("#[0-9a-fA-F]{6}")) {
            call.reject("Expected two RGB colors");
            return;
        }
        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            window.setStatusBarColor(Color.parseColor(background));
            // Older versions only support white navigation icons.
            if (Build.VERSION.SDK_INT >= 26) {
                window.setNavigationBarColor(Color.parseColor(surface));
            }
            call.resolve();
        });
    }
}
