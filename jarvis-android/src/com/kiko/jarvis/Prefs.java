package com.kiko.jarvis;

import android.content.Context;
import android.content.SharedPreferences;

/** JARVIS settings, kept only in this phone's private app storage (never synced, never logged). */
final class Prefs {
    private Prefs() {}
    static SharedPreferences p(Context c) { return c.getApplicationContext().getSharedPreferences("jarvis", Context.MODE_PRIVATE); }

    static String apiKey(Context c) { return p(c).getString("apiKey", "").trim(); }
    static String model(Context c) { String m = p(c).getString("model", "").trim(); return m.isEmpty() ? "claude-sonnet-5-5" : m; }
    static String voiceName(Context c) { return p(c).getString("voiceName", ""); }
    /** Speak "message from X" the moment something arrives (off = only when KIKO asks). */
    static boolean announce(Context c) { return p(c).getBoolean("announce", false); }
    /** Car mode: copy email and other app alerts into the JARVIS chat on the Android Auto screen. */
    static boolean carMode(Context c) { return p(c).getBoolean("carMode", false); }
    /** JARVIS reads the Waze / Google Maps turn instructions in his own voice (mute the Waze voice to avoid doubles). */
    static boolean navVoice(Context c) { return p(c).getBoolean("navVoice", true); }
    /** JARVIS announces each new city and barangay while Car mode is on. */
    static boolean placeVoice(Context c) { return p(c).getBoolean("placeVoice", true); }
    static boolean handsFree(Context c) { return p(c).getBoolean("handsFree", false); }

    static void put(Context c, String k, String v) { p(c).edit().putString(k, v).apply(); }
    static void put(Context c, String k, boolean v) { p(c).edit().putBoolean(k, v).apply(); }
}
