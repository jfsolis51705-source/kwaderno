package com.kiko.jarvis;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/** JARVIS's own original lines, picked at random so he never sounds like a recording. */
final class Lines {
    private Lines() {}
    private static final Random R = new Random();
    private static final Map<String[], List<Integer>> bags = new IdentityHashMap<>();
    /** Random line that never repeats until every line in the set has been used (shuffle bag). */
    static synchronized String pick(String[] a) {
        List<Integer> bag = bags.get(a);
        if (bag == null || bag.isEmpty()) {
            int last = bag == null ? -1 : lastOf.getOrDefault(a, -1);
            bag = new ArrayList<>(); for (int i = 0; i < a.length; i++) bag.add(i);
            Collections.shuffle(bag, R);
            if (a.length > 1 && bag.get(0) == last) { bag.remove(0); bag.add(last); } // no repeat across refills
            bags.put(a, bag);
        }
        int i = bag.remove(0); lastOf.put(a, i);
        return a[i];
    }
    private static final Map<String[], Integer> lastOf = new IdentityHashMap<>();
    /** Fill %1$s, %2$s… in a random template. */
    static String pick(String[] a, Object... args) { return String.format(pick(a), args); }

    static final String[] WAKE = {
        "Yes, KIKO?", "At your service, KIKO.", "Listening, KIKO.", "Go ahead, KIKO.",
        "I'm here. What do you need?", "Standing by, KIKO.", "Ready when you are."
    };
    static final String[] ACK = {
        "Done.", "On it.", "Right away.", "Consider it handled.", "Already done, KIKO.", "Taken care of."
    };
    static final String[] NOTHING = {
        "Nothing new, KIKO. A quiet moment, for once.", "All clear. No new messages.",
        "Your inbox is calm, KIKO.", "Nothing waiting for you."
    };
    static final String[] NO_KEY = {
        "I'll need your Claude key in Settings before I can think that one through, KIKO.",
        "My thinking circuits are offline. Add your Claude key in Settings, KIKO."
    };
    static final String[] OFFLINE = {
        "I can't reach my thinking circuits just now. Check the signal, KIKO.",
        "The connection dropped. Try me again in a moment."
    };
    static final String[] DIDNT_CATCH = {
        "I didn't quite catch that, KIKO.", "Once more, please?", "Say again, KIKO?"
    };

    // %1$s = city or municipality
    static final String[] ENTER_CITY = {
        "Now entering %1$s, KIKO.", "Welcome to %1$s.", "We've crossed into %1$s.", "%1$s, KIKO. Noted on the log.",
        "City limits of %1$s. Drive steady.", "You're in %1$s now.", "%1$s it is. All systems nominal.",
        "Entering %1$s. I'll keep an eye on the road ahead.", "Crossing into %1$s, KIKO.", "Location update: %1$s."
    };
    // %1$s = barangay, %2$s = city
    static final String[] ENTER_BARANGAY = {
        "Barangay %1$s, %2$s.", "Passing through Barangay %1$s.", "Now in Barangay %1$s, KIKO.",
        "Entering Barangay %1$s.", "Barangay %1$s. Steady as she goes.", "You're in Barangay %1$s, %2$s.",
        "Barangay %1$s, KIKO. Nothing unusual to report.", "Barangay %1$s coming through."
    };
    static final String[] NAV_LEAD = { "", "", "KIKO, ", "Ahead: ", "Next: ", "", "Heads up: " };
    static final String[] ARRIVED = {
        "You've arrived, KIKO. Well driven.", "Destination reached.", "We're here, KIKO.", "Arrived. Shall I read your messages?"
    };

    static String greeting() {
        int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        String part = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
        String[] tail = { ", KIKO. All systems online.", ", KIKO. Ready when you are.", ", KIKO. What shall we do today?" };
        return part + pick(tail);
    }
}
