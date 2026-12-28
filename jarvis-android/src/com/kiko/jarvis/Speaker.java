package com.kiko.jarvis;

import android.content.Context;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** JARVIS's voice: the phone's own text-to-speech, set to a calm British male voice when the phone has one. */
final class Speaker implements TextToSpeech.OnInitListener {
    interface Listener { void onSpeaking(boolean on); }
    private static Speaker inst;
    static synchronized Speaker get(Context c) { if (inst == null) inst = new Speaker(c.getApplicationContext()); return inst; }

    private final Context ctx; private final TextToSpeech tts; private final Handler main = new Handler(Looper.getMainLooper());
    private boolean ready; private final List<String> waiting = new ArrayList<>(); private int seq;
    private Runnable afterSpeech; Listener listener;

    private Speaker(Context c) { ctx = c; tts = new TextToSpeech(c, this); }

    @Override public void onInit(int status) {
        if (status != TextToSpeech.SUCCESS) return;
        ready = true; applyVoice(Prefs.voiceName(ctx));
        tts.setPitch(0.88f); tts.setSpeechRate(0.96f);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { main.post(() -> { if (listener != null) listener.onSpeaking(true); }); }
            @Override public void onDone(String id) { finished(id); }
            @Override public void onError(String id) { finished(id); }
        });
        for (String s : waiting) say(s, null); waiting.clear();
    }

    private void finished(String id) {
        main.post(() -> {
            if (tts.isSpeaking()) return;
            if (listener != null) listener.onSpeaking(false);
            Runnable r = afterSpeech; afterSpeech = null; if (r != null) r.run();
        });
    }

    /** English voices on this phone, best JARVIS-like first (British, male, works offline). */
    List<Voice> britishVoices() {
        List<Voice> out = new ArrayList<>();
        if (!ready || tts.getVoices() == null) return out;
        for (Voice v : tts.getVoices()) if ("en".equals(v.getLocale().getLanguage())) out.add(v);
        out.sort((a, b) -> score(b) - score(a));
        return out;
    }
    private static int score(Voice v) {
        int s = 0; String n = v.getName().toLowerCase(Locale.ROOT);
        if ("GB".equals(v.getLocale().getCountry())) s += 10;
        if (n.contains("rjs") || n.contains("gbd") || n.contains("gbb") || (n.contains("male") && !n.contains("female"))) s += 5;
        if (!v.isNetworkConnectionRequired()) s += 2;
        if (v.getFeatures() != null && v.getFeatures().contains("notInstalled")) s -= 20;
        return s + v.getQuality() / 100;
    }
    void applyVoice(String name) {
        if (!ready) return;
        List<Voice> all = britishVoices();
        for (Voice v : all) if (v.getName().equals(name)) { tts.setVoice(v); return; }
        if (!all.isEmpty()) tts.setVoice(all.get(0)); else tts.setLanguage(Locale.UK);
    }
    String currentVoice() { return ready && tts.getVoice() != null ? tts.getVoice().getName() : ""; }

    void say(String text) { say(text, null); }
    /** Speak, then run {@code then} once he has finished talking. */
    void say(String text, Runnable then) {
        if (text == null || text.trim().isEmpty()) { if (then != null) main.post(then); return; }
        if (!ready) { waiting.add(text); if (then != null) main.post(then); return; }
        afterSpeech = then;
        Bundle b = new Bundle();
        tts.speak(clean(text), TextToSpeech.QUEUE_ADD, b, "j" + (++seq));
    }
    void stop() { if (ready) tts.stop(); afterSpeech = null; if (listener != null) listener.onSpeaking(false); }
    boolean speaking() { return ready && tts.isSpeaking(); }

    /** Read symbols the way a person would say them. */
    static String clean(String t) {
        return t.replace("*", "").replace("#", "").replace("%", " percent").replace("₱", " pesos ").replace("&", " and ")
            .replace("J.A.R.V.I.S.", "Jarvis").replaceAll("https?://\\S+", "a link");
    }
}
