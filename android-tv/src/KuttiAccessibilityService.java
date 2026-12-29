package dk.kidsgames.tv.preview;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.os.SystemClock;
import android.view.accessibility.AccessibilityEvent;

public final class KuttiAccessibilityService extends AccessibilityService {
    private long lastLaunch = -5000;
    @Override public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;
        CharSequence pkg = event.getPackageName();
        if (pkg == null) return;
        String name = pkg.toString();
        if (!name.equals("com.google.android.apps.tv.launcherx") &&
            !name.equals("com.google.android.tvlauncher")) return;
        if (!getSharedPreferences("console", MODE_PRIVATE).getBoolean("enabled", false)) return;
        long now = SystemClock.elapsedRealtime();
        if (now - lastLaunch < 1500) return;
        lastLaunch = now;
        Intent intent = new Intent(this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra("consoleHome", true);
        try { startActivity(intent); }
        catch (RuntimeException e) { android.util.Log.w("KuttiPlay", "Console launch failed", e); }
    }
    @Override public void onInterrupt() {}
}
