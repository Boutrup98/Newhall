package com.newhall.game;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;

/** Full-screen host for the game, which lives in assets/ and runs offline. */
public class MainActivity extends Activity {
    private static final String POST = "android.permission.POST_NOTIFICATIONS";
    private WebView web;
    private volatile String chat = ""; // whose notification was tapped

    /** What the game can ask of the phone, as window.Phone. The page is always the one in assets/. */
    private class Phone {
        @JavascriptInterface public void plan(String json) { Notes.set(MainActivity.this, json); }
        @JavascriptInterface public void clear() { Notes.clear(MainActivity.this); }
        @JavascriptInterface public boolean allowed() { return getSystemService(NotificationManager.class).areNotificationsEnabled(); }
        @JavascriptInterface public String tapped() { String c = chat; chat = ""; return c; }
        @JavascriptInterface public void ask() { runOnUiThread(MainActivity.this::askNotes); }
    }

    /** Asks for permission; when the phone does not ask any more, its settings page for the game opens instead. */
    private void askNotes() {
        boolean can = Build.VERSION.SDK_INT >= 33 && checkSelfPermission(POST) != PackageManager.PERMISSION_GRANTED
                && (shouldShowRequestPermissionRationale(POST) || !getPreferences(MODE_PRIVATE).getBoolean("asked", false));
        if (can) {
            getPreferences(MODE_PRIVATE).edit().putBoolean("asked", true).apply();
            requestPermissions(new String[]{POST}, 1);
        } else if (!getSystemService(NotificationManager.class).areNotificationsEnabled()) {
            startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
        }
    }

    private void take(Intent in) {
        String c = in == null ? null : in.getStringExtra(Notes.CHAT);
        if (c != null) { chat = c; in.removeExtra(Notes.CHAT); }
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        web = new WebView(this);
        web.setBackgroundColor(0xFF0A0A0C);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Phone(), "Phone");
        if (state == null) take(getIntent());
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.nhBack && nhBack() || (window.nhLeave && nhLeave(), false)", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }

    @Override
    protected void onNewIntent(Intent in) {
        super.onNewIntent(in);
        take(in);
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.evaluateJavascript("window.nhLeave && nhLeave()", null);
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("window.nhReturn && nhReturn()", null);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
