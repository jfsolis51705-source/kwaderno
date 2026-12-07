package com.kiko.jarvis;

import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What JARVIS does with what KIKO says: phone commands first (messages, email, replies, navigation, apps),
 * then anything else goes to Claude. Blocking: call it off the main thread.
 */
final class Brain {
    private Brain() {}
    enum Where { PHONE, HANDS_FREE, CAR }
    interface Answer { void say(String text); }
    interface UiLog { void line(String text); }

    static volatile UiLog ui;
    private static final Handler main = new Handler(Looper.getMainLooper());
    static void notifyUi(String s) { final UiLog u = ui; if (u != null) main.post(() -> u.line(s)); }

    static void handle(Context c, String said, Where where, Answer out) {
        String t = said.toLowerCase(Locale.ROOT).trim().replaceAll("^(hey |ok |okay )?jarvis[,.]?\\s*", "");
        String reply;
        try { reply = route(c, said, t, where); }
        catch (Exception e) { reply = Lines.pick(Lines.OFFLINE); }
        if (reply == null) reply = Lines.pick(Lines.DIDNT_CATCH);
        notifyUi("JARVIS: " + reply);
        out.say(reply);
    }

    private static boolean has(String t, String... words) { for (String w : words) if (t.contains(w)) return true; return false; }

    private static String route(Context c, String original, String t, Where where) throws Exception {
        if (t.isEmpty()) return Lines.pick(Lines.WAKE);
        if (t.matches("(stop|quiet|silence|tahimik|tama na|enough)[.!]?")) { Speaker.get(c).stop(); return ""; }

        // Replies: "reply to Ana saying I'm on my way", "reply ok see you" (to the newest message)
        String orig = original.trim().replaceAll("(?i)^(hey |ok |okay )?jarvis[,.]?\\s*", "");
        Matcher m = Pattern.compile("^(?:reply kay|reply|sagutin)(?: to)? ?(.*)$", Pattern.CASE_INSENSITIVE).matcher(orig);
        if (m.find()) return reply(c, m.group(1));

        boolean wantsRead = has(t, "read", "basa", "any ", "check", "new ", "what", "ano", "meron", "do i have", "unread");
        if (wantsRead && has(t, "email", "mail", "gmail")) return readOut(Inbox.Kind.EMAIL, "emails");
        if (wantsRead && has(t, "message", "mensahe", "text", "sms", "chat", "whatsapp", "messenger")) return readOut(Inbox.Kind.MESSAGE, "messages");
        if (wantsRead && has(t, "notification", "alert", "abiso")) return readOut(null, "notifications");
        if (t.matches("(read it|read them|basahin|read)[.!]?")) return readOut(null, "notifications");

        if (has(t, "what time", "anong oras", "time is it", "oras na")) return "It's " + new SimpleDateFormat("h:mm a", Locale.ENGLISH).format(new Date()) + ", KIKO.";

        m = Pattern.compile("^(?:navigate to|take me to|directions to|drive to|go to|dalhin mo ako sa|punta tayo sa) (.+)$").matcher(t);
        if (m.find()) return navigate(c, m.group(1), !has(t, "google map"));

        if (t.matches(".*\\beta\\b.*") || has(t, "traffic", "trapik", "how long", "how far", "gaano katagal", "next turn")) return Nav.summary();
        if (has(t, "where am i", "nasaan ako", "what barangay", "anong barangay", "what city")) return DriveService.whereAmI();

        m = Pattern.compile("^(?:open|launch|start|buksan) (.+)$").matcher(t);
        if (m.find()) return openApp(c, m.group(1));

        m = Pattern.compile("^(?:call|tawagan) (.+)$").matcher(t);
        if (m.find()) return call(c, m.group(1));

        if (has(t, "car mode on", "i'm driving", "im driving", "start driving")) { Prefs.put(c, "carMode", true); DriveService.start(c); return "Car mode on. I'll bring your alerts to the car screen. Eyes on the road, KIKO."; }
        if (has(t, "car mode off", "i've arrived", "parked")) { Prefs.put(c, "carMode", false); DriveService.stop(c); return "Car mode off. Welcome back, KIKO."; }
        if (has(t, "announce on", "tell me when", "read new messages aloud")) { Prefs.put(c, "announce", true); return "I'll tell you the moment something arrives."; }
        if (has(t, "announce off", "stop announcing", "don't tell me")) { Prefs.put(c, "announce", false); return "Understood. I'll only read messages when you ask."; }
        if (has(t, "forget", "new conversation", "clear chat")) { Claude.forget(); return "Slate cleared, KIKO."; }

        // Everything else: think it through with Claude
        String key = Prefs.apiKey(c);
        if (key.isEmpty()) return Lines.pick(Lines.NO_KEY);
        String context = (DriveService.city != null ? "Location: " + (DriveService.barangay != null ? "Barangay " + DriveService.barangay + ", " : "") + DriveService.city + ". " : "")
            + (Nav.instruction != null ? "Current route: " + Nav.summary() + " " : "")
            + "Unread right now: " + Inbox.count(Inbox.Kind.MESSAGE) + " messages, " + Inbox.count(Inbox.Kind.EMAIL)
            + " emails, " + Inbox.count(Inbox.Kind.OTHER) + " other alerts. "
            + (where == Where.CAR ? "He is driving right now; keep it very short." : "");
        try { return Claude.ask(key, Prefs.model(c), original, context); }
        catch (Claude.ApiError e) { return e.getMessage(); }
    }

    private static String readOut(Inbox.Kind kind, String noun) {
        List<Inbox.Item> list = Inbox.unread(kind);
        if (!JarvisListener.connected && list.isEmpty())
            return "I can't see your notifications yet, KIKO. Turn on Notification access for me in the app.";
        if (list.isEmpty()) return Lines.pick(Lines.NOTHING);
        int n = list.size(); List<Inbox.Item> some = list.subList(0, Math.min(5, n));
        StringBuilder sb = new StringBuilder(n == 1 ? "One new " + noun.replaceAll("s$", "") + ". " : n + " new " + noun + ". ");
        for (Inbox.Item i : some) sb.append(i.spoken()).append(". ");
        if (n > 5) sb.append("And ").append(n - 5).append(" more. Say read again for the rest.");
        Inbox.markRead(some);
        return sb.toString();
    }

    private static String reply(Context c, String rest) {
        String who = "", text = rest.trim();
        Matcher m = Pattern.compile("^(.+?)\\s+(?:saying|say|that|na|message)\\s+(.+)$", Pattern.CASE_INSENSITIVE).matcher(text);
        if (m.find()) { who = m.group(1); text = m.group(2); }
        else if (Inbox.findReplyable(text.split(" ")[0]) != null && text.contains(" ")) { who = text.split(" ")[0]; text = text.substring(who.length()).trim(); }
        if (text.isEmpty()) return "What should I say, KIKO? Try: reply to Ana saying on my way.";
        Inbox.Item it = Inbox.findReplyable(who);
        if (it == null) return who.isEmpty() ? "There's no message I can reply to just now." : "I don't see a recent message from " + who + " I can reply to.";
        return Inbox.sendReply(c, it, text) ? "Sent to " + it.title + " on " + it.app + ": " + text : "That app wouldn't take the reply, KIKO. You may need to answer it yourself.";
    }

    private static String navigate(Context c, String place, boolean waze) {
        String q = place.replaceAll("\\b(using|with|on|via|sa) (waze|google maps?)\\b", "").trim();
        Uri u = waze ? Uri.parse("https://waze.com/ul?q=" + Uri.encode(q) + "&navigate=yes") : Uri.parse("google.navigation:q=" + Uri.encode(q));
        return start(c, new Intent(Intent.ACTION_VIEW, u)) ? "Setting a course for " + q + (waze ? " in Waze. I'll read the turns as they come." : " in Google Maps.") : "I couldn't open the maps app, KIKO.";
    }

    private static String openApp(Context c, String name) {
        String want = name.replaceAll("(the |app|application)", "").trim();
        PackageManager pm = c.getPackageManager();
        List<ResolveInfo> apps = pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0);
        for (ResolveInfo r : apps) {
            String label = r.loadLabel(pm).toString().toLowerCase(Locale.ROOT);
            if (label.equals(want) || label.startsWith(want) || label.contains(want)) {
                Intent i = pm.getLaunchIntentForPackage(r.activityInfo.packageName);
                if (i != null && start(c, i)) return "Opening " + r.loadLabel(pm) + ".";
            }
        }
        return "I couldn't find an app called " + want + ".";
    }

    private static String call(Context c, String who) {
        String digits = who.replaceAll("[^0-9+]", "");
        if (digits.length() >= 7) return start(c, new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + digits))) ? "Dialling. Press call when ready." : "I couldn't open the dialler.";
        return "For calls by name, use the car's phone button or say Hey Google, call " + who + ". I can dial a number for you.";
    }

    private static boolean start(Context c, Intent i) {
        try { c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true; } catch (ActivityNotFoundException | SecurityException e) { return false; }
    }
}
