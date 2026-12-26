package com.kiko.jarvis;

import android.app.Notification;
import android.app.RemoteInput;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/** Sees the phone's notifications once KIKO turns on "Notification access" for JARVIS. */
public class JarvisListener extends NotificationListenerService {
    static volatile boolean connected;

    @Override public void onListenerConnected() { connected = true; }
    @Override public void onListenerDisconnected() { connected = false; }

    @Override public void onNotificationPosted(StatusBarNotification sbn) {
        Notification n = sbn.getNotification();
        String pkg = sbn.getPackageName();
        if (pkg.equals(getPackageName()) || pkg.equals("android") || pkg.equals("com.android.systemui")) return;
        if (Nav.isNavApp(pkg)) {
            Bundle nx = n.extras;
            if (nx != null) Nav.update(this, pkg, str(nx.getCharSequence(Notification.EXTRA_TITLE)), str(nx.getCharSequence(Notification.EXTRA_TEXT)), str(nx.getCharSequence(Notification.EXTRA_SUB_TEXT)));
            return;
        }
        if (sbn.isOngoing() || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return; // music players, downloads, bundle headers
        Bundle x = n.extras; if (x == null) return;

        Inbox.Item it = new Inbox.Item();
        it.key = sbn.getKey(); it.pkg = pkg; it.at = sbn.getPostTime(); it.app = label(pkg);
        it.title = str(x.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE));
        if (it.title == null) it.title = str(x.getCharSequence(Notification.EXTRA_TITLE));
        it.text = lastMessage(x);
        if (it.text == null) it.text = str(x.getCharSequence(Notification.EXTRA_BIG_TEXT));
        if (it.text == null) it.text = str(x.getCharSequence(Notification.EXTRA_TEXT));
        if (it.title == null && it.text == null) return;
        it.kind = Inbox.kindOf(pkg, n.category);
        if (n.actions != null) for (Notification.Action a : n.actions) {
            RemoteInput[] ri = a.getRemoteInputs();
            if (ri != null && ri.length > 0) { it.reply = a; break; }
        }
        if (!Inbox.add(it)) return;

        if (Prefs.carMode(this) && !Inbox.autoNative(pkg)) CarChat.relay(this, it);
        else if (Prefs.announce(this) && it.kind != Inbox.Kind.OTHER) {
            String who = it.title == null ? it.app : it.title;
            Speaker.get(this).say((it.kind == Inbox.Kind.EMAIL ? "New email from " : "Message from ") + who + ", KIKO. Say read it, if you'd like.");
        }
        Brain.notifyUi("🔔 " + it.app + (it.title != null ? " · " + it.title : ""));
    }

    /** For chat apps, the newest message line instead of "3 new messages". */
    private static String lastMessage(Bundle x) {
        Parcelable[] msgs = x.getParcelableArray(Notification.EXTRA_MESSAGES);
        if (msgs == null || msgs.length == 0) return null;
        Parcelable last = msgs[msgs.length - 1];
        if (!(last instanceof Bundle)) return null;
        CharSequence t = ((Bundle) last).getCharSequence("text");
        return str(t);
    }
    private static String str(CharSequence c) { if (c == null) return null; String s = c.toString().trim(); return s.isEmpty() ? null : s; }
    private String label(String pkg) {
        try { PackageManager pm = getPackageManager(); ApplicationInfo ai = pm.getApplicationInfo(pkg, 0); return pm.getApplicationLabel(ai).toString(); }
        catch (PackageManager.NameNotFoundException e) { return pkg; }
    }
}
