package com.kiko.jarvis;

import android.content.Context;
import java.util.Locale;

/**
 * Turn-by-turn from Waze or Google Maps. Both apps show the next instruction and the ETA in their navigation
 * notification; JARVIS reads that text aloud in his own voice when the instruction changes (not every distance tick),
 * and answers "how's traffic" / "ETA" from it. Lane arrows are pictures in those apps, so they can't be read out.
 */
final class Nav {
    private Nav() {}
    static volatile String app, instruction, eta, lastSpokenKey; static volatile long updated;

    static boolean isNavApp(String pkg) { return pkg.equals("com.waze") || pkg.equals("com.google.android.apps.maps"); }

    static void update(Context c, String pkg, String title, String text, String sub) {
        String line = join(title, text);
        if (line.isEmpty()) return;
        app = pkg.equals("com.waze") ? "Waze" : "Google Maps"; updated = System.currentTimeMillis();
        String lower = line.toLowerCase(Locale.ROOT);
        if (sub != null && !sub.isEmpty()) eta = sub;
        else if (lower.contains("eta") || lower.contains(" min")) eta = line;
        instruction = line;
        String key = lower.replaceAll("[0-9.,]+\\s*(m|km|ft|mi|min|mins|minutes|metres|meters)\\b", "").replaceAll("[^a-z ]", "").replaceAll("\\s+", " ").trim();
        if (key.equals(lastSpokenKey) || !Prefs.navVoice(c)) return;
        lastSpokenKey = key;
        if (lower.contains("arriv") || lower.contains("dumating")) { Speaker.get(c).say(Lines.pick(Lines.ARRIVED)); return; }
        if (lower.contains("rerout") || lower.contains("searching for gps") || lower.contains("navigating")) return;
        Speaker.get(c).say(Lines.pick(Lines.NAV_LEAD) + line);
    }

    /** "How's traffic?" / "ETA?" */
    static String summary() {
        if (instruction == null || System.currentTimeMillis() - updated > 10 * 60_000L)
            return "No route running, KIKO. Say navigate to, then a place, and I'll open Waze. Waze shows traffic on the map once you're moving.";
        StringBuilder sb = new StringBuilder("According to ").append(app).append(". ");
        if (eta != null) sb.append(eta).append(". ");
        sb.append("Next: ").append(instruction).append(".");
        return sb.toString();
    }

    private static String join(String a, String b) {
        a = a == null ? "" : a.trim(); b = b == null ? "" : b.trim();
        if (a.isEmpty()) return b; if (b.isEmpty() || a.contains(b)) return a;
        return a + ", " + b;
    }
}
