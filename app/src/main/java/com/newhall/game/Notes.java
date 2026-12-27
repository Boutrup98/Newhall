package com.newhall.game;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Messages from Henry and Kit while the game is closed. The game writes a plan when you leave it (what, who and when),
 * the phone shows each message at its time, and the plan is thrown away when you are back. Nothing is sent over the internet.
 */
public class Notes extends BroadcastReceiver {
    static final String CHAT = "chat";
    private static final String CHANNEL = "messages", PLAN = "plan", INDEX = "index";
    private static final int MOST = 8;

    @Override
    public void onReceive(Context c, Intent in) {
        int i = in.getIntExtra(INDEX, -1);
        if (i >= 0) show(c, i); else schedule(c); // no number: the phone has restarted or the game was updated, and the alarms are gone
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("notes", Context.MODE_PRIVATE);
    }

    private static JSONArray plan(Context c) {
        try {
            return new JSONArray(prefs(c).getString(PLAN, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static PendingIntent alarm(Context c, int i) {
        return PendingIntent.getBroadcast(c, i, new Intent(c, Notes.class).putExtra(INDEX, i),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void set(Context c, String json) {
        clear(c);
        prefs(c).edit().putString(PLAN, json).apply();
        schedule(c);
    }

    static void clear(Context c) {
        AlarmManager a = c.getSystemService(AlarmManager.class);
        for (int i = 0; i < MOST; i++) a.cancel(alarm(c, i));
        prefs(c).edit().remove(PLAN).apply();
        c.getSystemService(NotificationManager.class).cancelAll();
    }

    private static void schedule(Context c) {
        AlarmManager a = c.getSystemService(AlarmManager.class);
        JSONArray p = plan(c);
        for (int i = 0; i < Math.min(MOST, p.length()); i++) {
            JSONObject o = p.optJSONObject(i);
            long at = o == null ? 0 : o.optLong("at");
            if (at > System.currentTimeMillis()) a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm(c, i));
        }
    }

    private static void show(Context c, int i) {
        JSONObject o = plan(c).optJSONObject(i);
        if (o == null) return;
        String who = o.optString("who"), text = o.optString("text");
        NotificationManager m = c.getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel(CHANNEL, c.getString(R.string.messages), NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(c, MainActivity.class).putExtra(CHAT, who)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        m.notify(who.hashCode(), new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_note).setColor(0xFFFF6A2B)
                .setContentTitle(o.optString("name")).setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setCategory(Notification.CATEGORY_MESSAGE).setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(c, who.hashCode(), open,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
                .build());
    }
}
