package com.kelson.store;

import android.app.Activity;
import android.content.DialogInterface;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONObject;

/** Fingerprint (or face) check for "Log in with fingerprint". Android's own prompt; the app never sees the fingerprint.
 *  The page asks check(id); the answer comes back as window.__kwBio(id, ok, why). Android 9+ only. */
public class KelsonBio {
    final Activity act; final WebView web;
    KelsonBio(Activity a, WebView w) { act = a; web = w; }

    @SuppressWarnings("deprecation")
    @JavascriptInterface public boolean available() {
        try {
            if (Build.VERSION.SDK_INT >= 30) { BiometricManager m = act.getSystemService(BiometricManager.class);
                return m != null && m.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS; }
            if (Build.VERSION.SDK_INT >= 29) { BiometricManager m = act.getSystemService(BiometricManager.class); return m != null && m.canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS; }
            if (Build.VERSION.SDK_INT >= 28) { android.hardware.fingerprint.FingerprintManager f = act.getSystemService(android.hardware.fingerprint.FingerprintManager.class);
                return f != null && f.isHardwareDetected() && f.hasEnrolledFingerprints(); }
        } catch (Throwable t) { /* no sensor */ }
        return false;
    }

    @JavascriptInterface public void check(final String id, final String title, final String cancel) {
        if (Build.VERSION.SDK_INT < 28) { done(id, false, "old"); return; }
        act.runOnUiThread(new Runnable() { public void run() {
            try {
                BiometricPrompt p = new BiometricPrompt.Builder(act).setTitle(title == null || title.isEmpty() ? "KELSON" : title)
                    .setNegativeButton(cancel == null || cancel.isEmpty() ? "Cancel" : cancel, act.getMainExecutor(), new DialogInterface.OnClickListener() {
                        public void onClick(DialogInterface d, int w) { done(id, false, "cancel"); } }).build();
                p.authenticate(new CancellationSignal(), act.getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                    @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) { done(id, true, ""); }
                    @Override public void onAuthenticationError(int code, CharSequence msg) { done(id, false, "error"); }
                });
            } catch (Throwable t) { done(id, false, "error"); }
        } });
    }

    void done(String id, boolean ok, String why) {
        final String js = "window.__kwBio&&window.__kwBio(" + JSONObject.quote(id == null ? "" : id) + "," + ok + "," + JSONObject.quote(why) + ")";
        web.post(new Runnable() { public void run() { web.evaluateJavascript(js, null); } });
    }
}
