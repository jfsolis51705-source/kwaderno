package com.kiko.jarvis;

import android.app.RemoteInput;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;

/** KIKO's voice reply from the car screen (or the notification shade) arrives here. */
public class ReplyReceiver extends BroadcastReceiver {
    static final String ACTION_REPLY = "com.kiko.jarvis.REPLY";
    static final String ACTION_READ = "com.kiko.jarvis.READ";
    static final String KEY_TEXT = "jarvis_text";

    @Override public void onReceive(Context c, Intent i) {
        if (ACTION_READ.equals(i.getAction())) { CarChat.clear(c); return; }
        Bundle r = RemoteInput.getResultsFromIntent(i);
        CharSequence said = r == null ? null : r.getCharSequence(KEY_TEXT);
        if (said == null || said.toString().trim().isEmpty()) return;
        final String text = said.toString().trim();
        final Context app = c.getApplicationContext();
        final PendingResult pending = goAsync();
        CarChat.fromKiko(text);
        Brain.notifyUi("🚗 KIKO: " + text);
        new Thread(() -> {
            try { Brain.handle(app, text, Brain.Where.CAR, answer -> CarChat.post(app, answer)); }
            finally { pending.finish(); }
        }).start();
    }
}
