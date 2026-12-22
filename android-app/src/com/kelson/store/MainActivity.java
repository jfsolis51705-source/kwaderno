package com.kelson.store;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;
import android.webkit.MimeTypeMap;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.File;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** KELSON on Android: the app's own files are inside the APK and served from a private https address,
 *  so it opens and works with no internet. Records stay in this phone's app storage.
 *  It updates itself: when online it fetches the KELSON site's update.json, downloads only the changed files,
 *  checks each file's SHA-256, and switches to the new version on the next start (or when the owner taps Update now). */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String START = "https://" + HOST + "/app/index.html";
    static String SITE = "https://jfsolis51705-source.github.io/kwaderno/app/"; // from res/values/strings.xml (the Super Admin app has its own)
    WebView web;
    Updater updater; ApkUpdate apk;
    static volatile boolean visible; volatile long lastCheck, awayAt; volatile String webReady; boolean installAfterAllow;
    final android.os.Handler loop = new android.os.Handler(android.os.Looper.getMainLooper());
    ValueCallback<Uri[]> pending; Uri shot; PermissionRequest permReq;
    TextToSpeech tts; volatile boolean ttsReady;
    KelsonAI ai;

    /** The phone's own voice engine for the app's helper (Android web views have no working browser voice).
     *  Only speaks text the app gives it; nothing is recorded or sent anywhere. */
    class Speech {
        @JavascriptInterface public boolean ready() { return ttsReady; }
        @JavascriptInterface public String voices() {
            JSONArray out = new JSONArray(); if (!ttsReady) return "[]";
            try { for (Voice v : tts.getVoices()) { String l = v.getLocale().toLanguageTag();
                if (!(l.startsWith("en") || l.startsWith("fil") || l.startsWith("tl") || l.startsWith("id") || l.startsWith("in") || l.startsWith("ur"))) continue;
                if (v.getFeatures() != null && v.getFeatures().contains("notInstalled")) continue;
                JSONObject o = new JSONObject(); o.put("name", v.getName()); o.put("lang", l.startsWith("in") ? "id" + l.substring(2) : l.startsWith("tl") ? "fil" + l.substring(2) : l); o.put("net", v.isNetworkConnectionRequired()); out.put(o); }
            } catch (Exception e) { /* engine busy: no list this time */ }
            return out.toString(); }
        @JavascriptInterface public void speak(final String id, final String text, final String lang, final float rate, final float pitch, final String voiceName) {
            if (text == null) { ev("error", id); return; }
            // the voice engine is still starting (app just opened, or came back after a voice download): keep the line and say it when ready
            if (!ttsReady) { synchronized (ttsWait) { if (ttsWait.size() < 20) ttsWait.add(new Object[] { id, text, lang, rate, pitch, voiceName }); } return; }
            say(id, text, lang, rate, pitch, voiceName, true); }
        @JavascriptInterface public void stop() { synchronized (ttsWait) { ttsWait.clear(); } if (tts != null) tts.stop(); }
        @JavascriptInterface public boolean speaking() { return tts != null && tts.isSpeaking(); }
        /** "fil" / "id" / "en": does this phone have that voice ready to speak (downloaded, no internet needed)? */
        @JavascriptInterface public boolean hasVoice(String lang) {
            if (!ttsReady || lang == null) return false;
            try { String want = lang.startsWith("fil") || lang.startsWith("tl") ? "fil" : lang.startsWith("id") || lang.startsWith("in") ? "id" : lang.substring(0, 2);
                for (Voice v : tts.getVoices()) { String l = v.getLocale().getLanguage(); if (l.equals("tl")) l = "fil"; if (l.equals("in")) l = "id";
                    if (l.equals(want) && !(v.getFeatures() != null && v.getFeatures().contains("notInstalled")) && !v.isNetworkConnectionRequired()) return true; }
            } catch (Exception e) { }
            return false; }
        /** open the phone's voice download screen (Android's text-to-speech settings); the voice is free and works offline once downloaded */
        @JavascriptInterface public boolean installVoice(String lang) {
            final Intent[] tries = { new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA), new Intent("com.android.settings.TTS_SETTINGS") };
            for (Intent i : tries) { try { i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(i); voiceAsked = true; return true; } catch (Exception e) { } }
            return false; }
    }
    volatile boolean voiceAsked; // the owner went to get a voice: on return, restart the engine so the new voice shows up
    final List<Object[]> ttsWait = new ArrayList<>();
    /** Says one line with the chosen voice; if that voice can't be set, the language's own voice; if the engine has died, restart it and say it then. */
    void say(String id, String text, String lang, float rate, float pitch, String voiceName, boolean firstTry) {
        try { Voice pick = null; boolean set = false;
            if (voiceName != null && !voiceName.isEmpty()) for (Voice v : tts.getVoices()) if (voiceName.equals(v.getName())) { pick = v; break; }
            if (pick != null) set = tts.setVoice(pick) == TextToSpeech.SUCCESS;
            if (!set && lang != null && !lang.isEmpty()) tts.setLanguage(Locale.forLanguageTag(lang.startsWith("fil") ? "fil-PH" : lang));
            tts.setSpeechRate(rate > 0 ? rate : 1f); tts.setPitch(pitch > 0 ? pitch : 1f);
            if (tts.speak(text.length() > 3900 ? text.substring(0, 3900) : text, TextToSpeech.QUEUE_ADD, null, id) == TextToSpeech.SUCCESS) return;
        } catch (Exception e) { }
        if (firstTry) { synchronized (ttsWait) { ttsWait.add(new Object[] { id, text, lang, rate, pitch, voiceName }); } runOnUiThread(new Runnable() { public void run() { initTts(); } }); } else ev("error", id);
    }
    void initTts() {
        ttsReady = false; if (tts != null) { try { tts.shutdown(); } catch (Exception e) { } }
        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() { public void onInit(int st) {
            ttsReady = st == TextToSpeech.SUCCESS;
            if (!ttsReady) { List<Object[]> w; synchronized (ttsWait) { w = new ArrayList<>(ttsWait); ttsWait.clear(); } for (Object[] o : w) ev("error", (String) o[0]); return; } // no engine: the page falls back
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { ev("start", id); }
                @Override public void onDone(String id) { ev("done", id); }
                @Override public void onError(String id) { ev("error", id); }
                @Override public void onStop(String id, boolean interrupted) { ev("error", id); } });
            ev("ready", "");
            List<Object[]> w; synchronized (ttsWait) { w = new ArrayList<>(ttsWait); ttsWait.clear(); }
            for (Object[] o : w) say((String) o[0], (String) o[1], (String) o[2], (Float) o[3], (Float) o[4], (String) o[5], false); } });
    }
    /** The helper on the phone screen (over other apps): the page turns it on, asks for the permission, and sends it the list. */
    class Bubble {
        @JavascriptInterface public boolean canDraw() { return BubbleService.canDraw(MainActivity.this); }
        @JavascriptInterface public boolean enabled() { return BubbleService.enabled(MainActivity.this); }
        @JavascriptInterface public void setEnabled(boolean on) { BubbleService.prefs(MainActivity.this).edit().putBoolean("on", on).apply();
            if (on) { askNotify(); BubbleService.start(MainActivity.this); BubbleService.setAppVisible(true); } else BubbleService.stop(MainActivity.this); }
        @JavascriptInterface public void askPermission() { askNotify();
            try { startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()))); }
            catch (Exception e) { try { startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); } catch (Exception x) { /* no settings app */ } } }
        @JavascriptInterface public void update(String json, boolean fresh) { if (json != null && json.length() < 20000) BubbleService.update(MainActivity.this, json, fresh); }
    }
    void askNotify() { if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, 11); }
    /** Only the app's own screens: #home, #products-checklist … */
    static String route(Intent i) { String r = i == null ? null : i.getStringExtra("route"); return r != null && r.matches("[a-z0-9-]{1,40}") ? r : null; }

    void ev(final String type, final String id) { if (web == null) return; final String js = "window.__kwTTSev&&window.__kwTTSev(" + JSONObject.quote(type) + "," + JSONObject.quote(id == null ? "" : id) + ")";
        web.post(new Runnable() { public void run() { web.evaluateJavascript(js, null); } }); }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        SITE = getString(R.string.kw_site); ApkUpdate.BASE = getString(R.string.kw_apk); ApkUpdate.FILE = getString(R.string.kw_apkfile);
        updater = new Updater(getFilesDir(), SITE, new Updater.Apk() { public InputStream open(String p) throws Exception { return getAssets().open("www" + p); } });
        updater.useNewest(); apk = new ApkUpdate(this);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        initTts();
        web.addJavascriptInterface(new Speech(), "KelsonTTS"); // the page only ever comes from this app's own files (see serve)
        ai = new KelsonAI(this, web); web.addJavascriptInterface(ai, "KelsonAI"); // on-phone reader and helper (optional download)
        web.addJavascriptInterface(new Bubble(), "KelsonBubble"); // the helper on the phone screen
        web.addJavascriptInterface(new KelsonBio(this, web), "KelsonBio");
        stt = new KelsonSTT(this, web); web.addJavascriptInterface(stt, "KelsonSTT"); // Android's own speech to text for the chat mic and voice assistant, APK 48+
        web.addJavascriptInterface(new KelsonFile(this), "KelsonFile"); // save to Downloads and print (QR cards), APK 47+
        web.addJavascriptInterface(new AppInfo(), "KelsonApp"); // which app this is: "demo" for KELSON Demo (com.kelson.demo), else "store" // fingerprint check for "Log in with fingerprint" (Android 9+)
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return serve(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) { if ("/__update".equals(u.getPath())) { applyWeb(); return true; }
                    if ("/__apkinstall".equals(u.getPath())) { installApk(); return true; } return false; }
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { /* no browser */ }
                return true; // other sites open in the phone's browser
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest req) { // camera for barcodes, microphone for voice
                permReq = req; List<String> need = new ArrayList<>();
                for (String r : req.getResources()) {
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.CAMERA);
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.RECORD_AUDIO);
                }
                if (need.isEmpty()) grant(); else requestPermissions(need.toArray(new String[0]), 7);
            }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pending != null) pending.onReceiveValue(null);
                pending = cb;
                Intent pick = p.createIntent(); pick.addCategory(Intent.CATEGORY_OPENABLE);
                Intent chooser = Intent.createChooser(pick, "KELSON");
                boolean wantsImage = false; for (String t : p.getAcceptTypes()) if (t == null || t.isEmpty() || t.startsWith("image")) wantsImage = true;
                if (wantsImage && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) { // full-size camera photo, e.g. a receipt
                    File f = new File(PhotoProvider.dir(MainActivity.this), "shot-" + System.currentTimeMillis() + ".jpg");
                    shot = Uri.parse("content://" + getPackageName() + ".photos/" + f.getName());
                    Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, shot)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    if (p.isCaptureEnabled()) chooser = cam; else chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { cam });
                } else shot = null;
                try { startActivityForResult(chooser, 9); } catch (ActivityNotFoundException e) { pending = null; return false; }
                return true;
            }
        });
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[] { Manifest.permission.CAMERA }, 8);
        String r0 = route(getIntent());
        if (b != null) web.restoreState(b); else web.loadUrl(START + (r0 != null ? "#" + r0 : ""));
        loop.postDelayed(new Runnable() { public void run() { checkSoon(); loop.postDelayed(this, 3 * 3600 * 1000L); } }, 8000); // at start, then every 3 hours while open
    }

    /** Looks for new app screens and a new APK, at most every 20 minutes (start, coming back to the app, every 3 hours). */
    void checkSoon() { if (System.currentTimeMillis() - lastCheck < 20 * 60 * 1000L) return; lastCheck = System.currentTimeMillis();
        new Thread(new Runnable() { public void run() {
            try { String v = updater.check(); if (v != null) { webReady = v; if (visible) banner("kwUpd", "May bagong KELSON / New KELSON version ready", "Update", "/__update"); } } catch (Throwable e) { /* offline: next time */ }
            try { if (apk.check()) { if (!visible && apk.selfInstalled()) apk.install(); else if (visible) apkBanner(); } } catch (Throwable e) { /* offline or not on Wi-Fi: next time */ }
        } }).start(); }
    /** switch to the new app screens, staying on the same screen */
    void applyWeb() { updater.useNewest(); webReady = null; String u = web.getUrl(); int h = u == null ? -1 : u.indexOf('#');
        String r = h < 0 ? "" : u.substring(h + 1); web.loadUrl(START + (r.matches("[A-Za-z0-9_-]{1,60}") ? "#" + r : "")); }
    void apkBanner() { banner("kwApk", "Bagong KELSON app " + apk.name + " / New KELSON app " + apk.name, "Install", "/__apkinstall"); }
    void installApk() {
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) { // one time: allow KELSON to install its own updates
            installAfterAllow = true;
            try { startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()))); return; } catch (Exception e) { installAfterAllow = false; } }
        new Thread(new Runnable() { public void run() { try { apk.install(); } catch (Throwable e) { /* try again next time */ } } }).start(); }
    void banner(final String id, final String text, final String btn, final String href) {
        runOnUiThread(new Runnable() { public void run() { web.evaluateJavascript(
            "(function(){if(document.getElementById(" + JSONObject.quote(id) + "))return;var d=document.createElement('div');d.id=" + JSONObject.quote(id) + ";"
            + "d.style.cssText='position:fixed;left:12px;right:12px;bottom:84px;z-index:99999;background:#0e7c86;color:#fff;padding:12px 14px;border-radius:12px;font:15px system-ui;display:flex;gap:10px;align-items:center;box-shadow:0 4px 18px rgba(0,0,0,.35)';"
            + "var t=document.createElement('span');t.style.flex='1';t.textContent=" + JSONObject.quote(text) + ";"
            + "var b=document.createElement('button');b.textContent=" + JSONObject.quote(btn) + ";b.style.cssText='background:#fff;color:#0e7c86;border:0;border-radius:8px;padding:8px 12px;font-weight:700';b.onclick=function(){d.remove();location.href=" + JSONObject.quote(href) + ";};"
            + "var x=document.createElement('button');x.textContent='Later';x.style.cssText='background:transparent;color:#fff;border:1px solid #fff;border-radius:8px;padding:8px 10px';x.onclick=function(){d.remove();};"
            + "d.append(t,b,x);document.body.appendChild(d);})()", null); } });
    }

    void grant() { if (permReq == null) return; List<String> ok = new ArrayList<>();
        for (String r : permReq.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) ok.add(r);
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) ok.add(r);
        }
        if (ok.isEmpty()) permReq.deny(); else permReq.grant(ok.toArray(new String[0])); permReq = null; }
    @Override public void onRequestPermissionsResult(int code, String[] p, int[] g) { if (code == 7) grant(); }
    private KelsonSTT stt;
    @Override protected void onActivityResult(int code, int res, Intent data) {
        if (code == KelsonSTT.DIALOG) { if (stt != null) stt.onDialog(res, data); return; }
        if (code != 9 || pending == null) { super.onActivityResult(code, res, data); return; }
        Uri[] out = null;
        if (res == RESULT_OK) {
            if (data != null && (data.getData() != null || data.getClipData() != null)) out = WebChromeClient.FileChooserParams.parseResult(res, data);
            else if (shot != null) out = new Uri[] { shot };
        }
        pending.onReceiveValue(out); pending = null;
    }
    @Override protected void onStop() { super.onStop(); if (tts != null) tts.stop(); // no talking from the pocket
        visible = false; awayAt = System.currentTimeMillis();
        if (apk != null && apk.ready() && apk.selfInstalled()) new Thread(new Runnable() { public void run() { try { apk.install(); } catch (Throwable e) { /* next time */ } } }).start(); } // closed: the new APK installs by itself
    @Override protected void onResume() { super.onResume(); if (voiceAsked) { voiceAsked = false; initTts(); } // a new voice may be there now BubbleService.setAppVisible(true); BubbleService.start(this);
        visible = true; long away = awayAt > 0 ? System.currentTimeMillis() - awayAt : 0; awayAt = 0;
        if (webReady != null && away > 3 * 60 * 1000L) applyWeb(); // back after a while: new screens are used straight away
        Intent w = ApkUpdate.Result.waiting; if (w != null) { ApkUpdate.Result.waiting = null; try { startActivity(w); } catch (Exception e) { /* next time */ } }
        if (installAfterAllow) { installAfterAllow = false; if (Build.VERSION.SDK_INT < 26 || getPackageManager().canRequestPackageInstalls()) installApk(); }
        else if (apk != null && apk.ready()) apkBanner();
        if (loop != null && lastCheck > 0) checkSoon();
        if (web != null) web.evaluateJavascript("window.__kwBubbleBack&&window.__kwBubbleBack()", null); }
    @Override protected void onPause() { BubbleService.setAppVisible(false); super.onPause(); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); final String r = route(i);
        if (r != null && web != null) web.evaluateJavascript("location.hash=" + JSONObject.quote("#" + r), null); }
    @Override protected void onDestroy() { if (tts != null) tts.shutdown(); if (ai != null) ai.release(); super.onDestroy(); }
    @Override public void onTrimMemory(int level) { super.onTrimMemory(level); if (ai != null && (level >= TRIM_MEMORY_COMPLETE || level == TRIM_MEMORY_RUNNING_CRITICAL)) ai.release(); }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }

    static final Map<String, String> TYPES = new HashMap<>();
    static { TYPES.put("html", "text/html"); TYPES.put("js", "text/javascript"); TYPES.put("json", "application/json"); TYPES.put("webmanifest", "application/manifest+json");
        TYPES.put("wasm", "application/wasm"); TYPES.put("gz", "application/gzip"); TYPES.put("png", "image/png"); TYPES.put("css", "text/css"); TYPES.put("svg", "image/svg+xml"); }
    /** The app's own files, from inside the APK. Anything else on this address doesn't exist. */
    WebResourceResponse serve(Uri u) {
        if (!HOST.equals(u.getHost())) return null; // other sites: the normal internet
        String path = u.getPath(); if (path == null || path.contains("..")) return notFound();
        if (path.endsWith("/")) path += "index.html";
        if (path.endsWith("/sw.js")) return notFound(); // the APK is the offline copy: no web cache in front of it
        String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase();
        String type = TYPES.containsKey(ext) ? TYPES.get(ext) : MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        try { InputStream in = updater.open(path);
            Map<String, String> h = new HashMap<>(); h.put("Access-Control-Allow-Origin", "https://" + HOST); h.put("Cache-Control", "no-cache");
            return new WebResourceResponse(type == null ? "application/octet-stream" : type, type != null && type.startsWith("text") ? "utf-8" : null, 200, "OK", h, in);
        } catch (Exception e) { return notFound(); }
    }
    WebResourceResponse notFound() { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new java.io.ByteArrayInputStream(new byte[0])); }
    /** Tells the page which app it runs in: the KELSON Demo app fills itself with the demo store. */
    class AppInfo { @JavascriptInterface public String edition() { return getPackageName().endsWith(".demo") ? "demo" : "store"; } }
}
