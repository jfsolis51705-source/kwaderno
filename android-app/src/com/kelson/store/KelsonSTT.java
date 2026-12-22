package com.kelson.store;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.util.ArrayList;
import org.json.JSONObject;

/** Speech to text with Android's own recognizer (owner, 2026-12-22: "hold 5 second not working", "I cannot hear me"):
 *  the app view has no speech-to-text of its own, and KELSON AI hearing a recording was slow and needed the big download.
 *  Words come back live to the page through window.__kwSTT(kind, text): "partial", "final", "error", "end".
 *  Offline is preferred (it works in airplane mode when the phone has the language pack); KELSON keeps no recording. */
public class KelsonSTT {
    private final Activity act; private final WebView web; private SpeechRecognizer rec; private boolean on;
    KelsonSTT(Activity a, WebView w) { act = a; web = w; }

    private void send(String kind, String text) {
        final String js = "window.__kwSTT&&window.__kwSTT(" + JSONObject.quote(kind) + "," + JSONObject.quote(text == null ? "" : text) + ")";
        web.post(() -> web.evaluateJavascript(js, null));
    }

    @JavascriptInterface public boolean available() { return SpeechRecognizer.isRecognitionAvailable(act); }
    @JavascriptInterface public boolean listening() { return on; }

    /** lang: a BCP-47 tag such as en-PH, fil-PH, id-ID. Returns false when there is no recognizer or no mic permission yet. */
    @JavascriptInterface public boolean start(final String lang) {
        if (!SpeechRecognizer.isRecognitionAvailable(act)) return false;
        if (act.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            act.runOnUiThread(() -> act.requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, 9)); return false; }
        act.runOnUiThread(() -> {
            try {
                if (rec == null) { rec = SpeechRecognizer.createSpeechRecognizer(act); rec.setRecognitionListener(listener); }
                else rec.cancel();
                Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang == null || lang.isEmpty() ? "en-PH" : lang);
                i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
                i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, act.getPackageName());
                on = true; rec.startListening(i);
            } catch (Exception e) { on = false; send("error", "start"); send("end", ""); }
        });
        return true;
    }
    @JavascriptInterface public void stop() { act.runOnUiThread(() -> { if (rec != null) rec.stopListening(); }); }
    @JavascriptInterface public void cancel() { act.runOnUiThread(() -> { if (rec != null) rec.cancel(); if (on) { on = false; send("end", ""); } }); }

    private static String first(Bundle b) { ArrayList<String> r = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); return r == null || r.isEmpty() ? "" : r.get(0); }
    private final RecognitionListener listener = new RecognitionListener() {
        @Override public void onReadyForSpeech(Bundle p) { send("ready", ""); }
        @Override public void onBeginningOfSpeech() {}
        @Override public void onRmsChanged(float v) {}
        @Override public void onBufferReceived(byte[] b) {}
        @Override public void onEndOfSpeech() {}
        @Override public void onError(int code) { on = false; send("error", code == SpeechRecognizer.ERROR_NO_MATCH || code == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "nomatch"
            : code == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed" : code == SpeechRecognizer.ERROR_NETWORK || code == SpeechRecognizer.ERROR_NETWORK_TIMEOUT ? "network" : "other:" + code); send("end", ""); }
        @Override public void onResults(Bundle b) { on = false; send("final", first(b)); send("end", ""); }
        @Override public void onPartialResults(Bundle b) { String t = first(b); if (!t.isEmpty()) send("partial", t); }
        @Override public void onEvent(int t, Bundle b) {}
    };
}
