package com.kiko.jarvis;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Person;
import android.app.RemoteInput;
import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.os.Build;
import java.util.ArrayList;
import java.util.List;

/**
 * The "J.A.R.V.I.S." conversation on the Android Auto car screen. Android Auto reads each new JARVIS message aloud;
 * KIKO taps reply (or says "reply") and dictates, and the answer comes back as the next message.
 */
final class CarChat {
    private CarChat() {}
    static final String CHANNEL = "jarvis_chat";
    static final int ID = 4242;
    private static final List<Object[]> thread = new ArrayList<>(); // {text, time, fromJarvis}

    static void ensureChannel(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "JARVIS conversation", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("JARVIS's messages, shown and read aloud on Android Auto");
        nm.createNotificationChannel(ch);
    }

    /** JARVIS says something in the car chat. */
    static synchronized void post(Context c, String text) { add(text, true); show(c); }
    /** What KIKO said (shown in the thread, no new alert). */
    static synchronized void fromKiko(String text) { add(text, false); }

    /** Copy a phone alert (email, Grab, bank…) into the car chat so Android Auto reads it out. */
    static void relay(Context c, Inbox.Item it) { post(c, it.spoken() + (it.reply != null ? " Say reply, then your answer." : "")); }

    static synchronized void clear(Context c) { thread.clear(); c.getSystemService(NotificationManager.class).cancel(ID); }

    private static void add(String text, boolean jarvis) {
        thread.add(new Object[] { text, System.currentTimeMillis(), jarvis });
        while (thread.size() > 10) thread.remove(0);
    }

    private static void show(Context c) {
        ensureChannel(c);
        Icon icon = Icon.createWithResource(c, R.drawable.ic_jarvis);
        Person kiko = new Person.Builder().setName("KIKO").setKey("kiko").build();
        Person jarvis = new Person.Builder().setName("J.A.R.V.I.S.").setKey("jarvis").setIcon(icon).build();
        Notification.MessagingStyle style = new Notification.MessagingStyle(kiko).setConversationTitle("J.A.R.V.I.S.");
        for (Object[] m : thread) style.addMessage(new Notification.MessagingStyle.Message((String) m[0], (Long) m[1], (Boolean) m[2] ? jarvis : null));

        int mut = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
        RemoteInput ri = new RemoteInput.Builder(ReplyReceiver.KEY_TEXT).setLabel("Talk to JARVIS").build();
        PendingIntent replyPi = PendingIntent.getBroadcast(c, 1,
            new Intent(c, ReplyReceiver.class).setAction(ReplyReceiver.ACTION_REPLY), PendingIntent.FLAG_UPDATE_CURRENT | mut);
        Notification.Action.Builder reply = new Notification.Action.Builder(icon, "Reply", replyPi)
            .addRemoteInput(ri).setSemanticAction(Notification.Action.SEMANTIC_ACTION_REPLY).setAllowGeneratedReplies(false);
        PendingIntent readPi = PendingIntent.getBroadcast(c, 2,
            new Intent(c, ReplyReceiver.class).setAction(ReplyReceiver.ACTION_READ), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Action.Builder read = new Notification.Action.Builder(icon, "Mark as read", readPi)
            .setSemanticAction(Notification.Action.SEMANTIC_ACTION_MARK_AS_READ);
        if (Build.VERSION.SDK_INT >= 29) { reply.setShowsUserInterface(false); read.setShowsUserInterface(false); }

        PendingIntent open = PendingIntent.getActivity(c, 3, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(c, CHANNEL)
            .setSmallIcon(icon).setStyle(style).setCategory(Notification.CATEGORY_MESSAGE)
            .addAction(reply.build()).addAction(read.build()).setContentIntent(open).setAutoCancel(true).build();
        c.getSystemService(NotificationManager.class).notify(ID, n);
    }
}
