package com.kelson.store;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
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
 *  so it opens and works with no internet. Records stay in this phone's app storage. */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String START = "https://" + HOST + "/app/index.html";
    WebView web;
    ValueCallback<Uri[]> pending; Uri shot; PermissionRequest permReq;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return serve(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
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
                if (wantsImage && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) { // full-size camera photo, e.g. a logbook page
                    File f = new File(PhotoProvider.dir(MainActivity.this), "shot-" + System.currentTimeMillis() + ".jpg");
                    shot = Uri.parse("content://com.kelson.store.photos/" + f.getName());
                    Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, shot)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    if (p.isCaptureEnabled()) chooser = cam; else chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { cam });
                } else shot = null;
                try { startActivityForResult(chooser, 9); } catch (ActivityNotFoundException e) { pending = null; return false; }
                return true;
            }
        });
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[] { Manifest.permission.CAMERA }, 8);
        if (b != null) web.restoreState(b); else web.loadUrl(START);
    }
    void grant() { if (permReq == null) return; List<String> ok = new ArrayList<>();
        for (String r : permReq.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) ok.add(r);
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) ok.add(r);
        }
        if (ok.isEmpty()) permReq.deny(); else permReq.grant(ok.toArray(new String[0])); permReq = null; }
    @Override public void onRequestPermissionsResult(int code, String[] p, int[] g) { if (code == 7) grant(); }
    @Override protected void onActivityResult(int code, int res, Intent data) {
        if (code != 9 || pending == null) { super.onActivityResult(code, res, data); return; }
        Uri[] out = null;
        if (res == RESULT_OK) {
            if (data != null && (data.getData() != null || data.getClipData() != null)) out = WebChromeClient.FileChooserParams.parseResult(res, data);
            else if (shot != null) out = new Uri[] { shot };
        }
        pending.onReceiveValue(out); pending = null;
    }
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
        try { InputStream in = getAssets().open("www" + path);
            Map<String, String> h = new HashMap<>(); h.put("Access-Control-Allow-Origin", "https://" + HOST); h.put("Cache-Control", "no-cache");
            return new WebResourceResponse(type == null ? "application/octet-stream" : type, type != null && type.startsWith("text") ? "utf-8" : null, 200, "OK", h, in);
        } catch (Exception e) { return notFound(); }
    }
    WebResourceResponse notFound() { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new java.io.ByteArrayInputStream(new byte[0])); }
}
