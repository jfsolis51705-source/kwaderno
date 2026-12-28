package com.kiko.jarvis;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** The last 80 phone alerts, kept in memory only (gone when the phone restarts; nothing is saved or uploaded). */
final class Inbox {
    private Inbox() {}
    enum Kind { MESSAGE, EMAIL, OTHER }

    static final class Item {
        String key, pkg, app, title, text; long at; Kind kind; boolean read;
        Notification.Action reply; // the app's own reply button, when it has one
        String spoken() {
            String who = title == null || title.isEmpty() ? app : title;
            String body = text == null ? "" : text;
            if (body.length() > 280) body = body.substring(0, 280) + ", and so on";
            switch (kind) {
                case EMAIL: return "Email from " + who + ". " + body;
                case MESSAGE: return who + " on " + app + ": " + body;
                default: return app + ": " + (title == null ? "" : title + ". ") + body;
            }
        }
    }

    private static final List<Item> items = new ArrayList<>();

    /** Apps Android Auto already reads by itself; JARVIS doesn't copy these to the car (no double alerts). */
    static boolean autoNative(String pkg) {
        return pkg.equals("com.whatsapp") || pkg.equals("com.whatsapp.w4b") || pkg.equals("com.facebook.orca")
            || pkg.equals("com.google.android.apps.messaging") || pkg.equals("com.samsung.android.messaging")
            || pkg.equals("org.telegram.messenger") || pkg.equals("com.viber.voip");
    }

    static Kind kindOf(String pkg, String category) {
        String p = pkg.toLowerCase(Locale.ROOT);
        if (Notification.CATEGORY_EMAIL.equals(category) || p.equals("com.google.android.gm") || p.contains("mail") || p.contains("outlook")) return Kind.EMAIL;
        if (Notification.CATEGORY_MESSAGE.equals(category) || autoNative(pkg) || p.contains("messag") || p.contains("sms")
            || p.contains("telegram") || p.contains("viber") || p.contains("messenger")) return Kind.MESSAGE;
        return Kind.OTHER;
    }

    static synchronized boolean add(Item it) {
        for (Item o : items) if (o.key.equals(it.key) && eq(o.text, it.text)) return false; // same alert updated, nothing new
        items.add(0, it);
        while (items.size() > 80) items.remove(items.size() - 1);
        return true;
    }
    private static boolean eq(String a, String b) { return a == null ? b == null : a.equals(b); }

    /** Unread alerts of a kind (null = everything), newest first. */
    static synchronized List<Item> unread(Kind kind) {
        List<Item> out = new ArrayList<>();
        for (Item i : items) if (!i.read && (kind == null || i.kind == kind)) out.add(i);
        return out;
    }
    static synchronized void markRead(List<Item> list) { for (Item i : list) i.read = true; }
    static synchronized int count(Kind kind) { return unread(kind).size(); }

    /** Newest alert from someone whose name contains {@code who} that has a reply button. */
    static synchronized Item findReplyable(String who) {
        String w = who == null ? "" : who.toLowerCase(Locale.ROOT).trim();
        for (Item i : items) if (i.reply != null && (w.isEmpty() || (i.title != null && i.title.toLowerCase(Locale.ROOT).contains(w)))) return i;
        return null;
    }

    /** Press the app's own reply button with {@code text}, the same as replying from the notification shade. */
    static boolean sendReply(Context c, Item it, String text) {
        try {
            RemoteInput[] ins = it.reply.getRemoteInputs();
            Intent fill = new Intent(); Bundle b = new Bundle();
            for (RemoteInput r : ins) b.putCharSequence(r.getResultKey(), text);
            RemoteInput.addResultsToIntent(ins, fill, b);
            it.reply.actionIntent.send(c, 0, fill);
            it.read = true;
            return true;
        } catch (PendingIntent.CanceledException e) { return false; }
    }
}
