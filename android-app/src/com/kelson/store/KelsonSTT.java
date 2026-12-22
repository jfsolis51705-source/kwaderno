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
    // APK 50 (owner, 2026-12-22: "it's not talking, cannot hear me"): a phone without the offline pack for en-PH / fil-PH answered
    // nothing. Now each start walks a short list: the language offline → online → English (US) → the phone's own default, and a busy or
    // broken recognizer is made again. dialog() opens Android's own voice popup as the last way.
    private String lang = "en-PH"; private int step = 0; private boolean heard = false;
    static final int DIALOG = 31;
    KelsonSTT(Activity a, WebView w) { act = a; web = w; }

    private void send(String kind, String text) {
        final String js = "window.__kwSTT&&window.__kwSTT(" + JSONObject.quote(kind) + "," + JSONObject.quote(text == null ? "" : text) + ")";
        web.post(() -> web.evaluateJavascript(js, null));
    }

    @JavascriptInterface public boolean available() { return SpeechRecognizer.isRecognitionAvailable(act); }
    @JavascriptInterface public boolean listening() { return on; }

    /** lang: a BCP-47 tag such as en-PH, fil-PH, id-ID. Returns false when there is no recognizer or no mic permission yet. */
    @JavascriptInterface public boolean start(final String l) {
        if (!SpeechRecognizer.isRecognitionAvailable(act)) return false;
        if (act.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            act.runOnUiThread(() -> act.requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, 9)); return false; }
        lang = l == null || l.isEmpty() ? "en-PH" : l; step = 0; heard = false;
        act.runOnUiThread(this::go);
        return true;
    }
    private void go() {
        try {
            if (rec == null) { rec = SpeechRecognizer.createSpeechRecognizer(act); rec.setRecognitionListener(listener); }
            else rec.cancel();
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            String use = step <= 1 ? lang : step == 2 ? (lang.startsWith("id") ? "id-ID" : "en-US") : null;
            if (use != null) { i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, use); i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, use); }
            i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            if (step == 0) i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
            i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, act.getPackageName());
            on = true; rec.startListening(i);
        } catch (Exception e) { retry(-1); }
    }
    /** a start that failed before any word: try the next way, else tell the page */
    private void retry(int code) {
        if (!heard && step < 3) { step++; if (code == SpeechRecognizer.ERROR_RECOGNIZER_BUSY || code == SpeechRecognizer.ERROR_CLIENT || code == -1 || code == 11) {
                try { if (rec != null) rec.destroy(); } catch (Exception e) { /* fine */ } rec = null; }
            web.postDelayed(this::go, 250); return; }
        on = false; send("error", code == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed" : "fail:" + code); send("end", "");
    }
    /** Android's own voice popup (Google's mic screen): the last way when the recognizer stays silent. Result comes back as final + end. */
    @JavascriptInterface public boolean dialog(final String l) {
        final Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        if (l != null && !l.isEmpty()) i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, l);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        if (i.resolveActivity(act.getPackageManager()) == null) return false;
        act.runOnUiThread(() -> { try { if (rec != null) rec.cancel(); on = false; act.startActivityForResult(i, DIALOG); } catch (Exception e) { send("error", "fail:dialog"); send("end", ""); } });
        return true;
    }
    void onDialog(int res, Intent data) {
        ArrayList<String> r = res == Activity.RESULT_OK && data != null ? data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
        send("final", r == null || r.isEmpty() ? "" : r.get(0)); send("end", "");
    }
    @JavascriptInterface public void stop() { act.runOnUiThread(() -> { if (rec != null) rec.stopListening(); }); }
    @JavascriptInterface public void cancel() { act.runOnUiThread(() -> { if (rec != null) rec.cancel(); if (on) { on = false; send("end", ""); } }); }

    private static String first(Bundle b) { ArrayList<String> r = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); return r == null || r.isEmpty() ? "" : r.get(0); }
    private final RecognitionListener listener = new RecognitionListener() {
        @Override public void onReadyForSpeech(Bundle p) { send("ready", ""); }
        @Override public void onBeginningOfSpeech() { heard = true; send("begin", ""); }
        @Override public void onRmsChanged(float v) {}
        @Override public void onBufferReceived(byte[] b) {}
        @Override public void onEndOfSpeech() {}
        @Override public void onError(int code) {
            if (code == SpeechRecognizer.ERROR_NO_MATCH || code == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) { on = false; send("error", "nomatch"); send("end", ""); return; }
            if (code == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) { on = false; send("error", "not-allowed"); send("end", ""); return; }
            retry(code); } // 12/13 language not there, 2/1 network, 4/11 server, 5 client, 8 busy, 3 audio: the next way
        @Override public void onResults(Bundle b) { on = false; send("final", first(b)); send("end", ""); }
        @Override public void onPartialResults(Bundle b) { String t = first(b); if (!t.isEmpty()) send("partial", t); }
        @Override public void onEvent(int t, Bundle b) {}
    };
}
