package com.kelson.store;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Save and print for the app's own pages (owner, 2026-12-22: "make sure it's downloadable ready to print").
 *  The in-app web view can't download a file by itself, so the page hands the finished card here:
 *  save() writes it to the phone's Downloads folder; print() opens Android's own print screen
 *  (a printer, or "Save as PDF"), ID-card size for QR cards. Nothing is sent anywhere. */
public class KelsonFile {
    private final Activity act;
    private WebView printing; // kept until the print job is handed over
    KelsonFile(Activity a) { act = a; }

    private static String clean(String name) {
        String n = name == null ? "" : name.replaceAll("[^A-Za-z0-9._-]+", "-");
        return n.isEmpty() ? "KELSON-file.html" : (n.length() > 80 ? n.substring(0, 80) : n);
    }

    /** Writes a picture (base64, e.g. the QR card as JPEG) into the Gallery, Pictures/KELSON (APK 49+). Returns the folder, or "" if it failed. */
    @JavascriptInterface public String saveBase64(String name, String mime, String b64) {
        if (b64 == null || b64.length() > 8_000_000) return "";
        String type = mime == null || mime.isEmpty() ? "image/jpeg" : mime;
        if (!type.startsWith("image/")) return "";
        try { return write(clean(name), type, android.util.Base64.decode(b64, android.util.Base64.DEFAULT), Environment.DIRECTORY_PICTURES + "/KELSON"); } catch (Exception e) { return ""; }
    }

    /** Writes text (HTML or plain) into Downloads. Returns the folder it went to, or "" if it failed. */
    @JavascriptInterface public String save(String name, String mime, String text) {
        if (text == null || text.length() > 2_000_000) return "";
        String file = clean(name), type = mime == null || mime.isEmpty() ? "text/html" : mime;
        try { return write(file, type, text.getBytes(StandardCharsets.UTF_8), Environment.DIRECTORY_DOWNLOADS); } catch (Exception e) { return ""; }
    }

    private String write(String file, String type, byte[] data, String folder) throws Exception {
        {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, file);
                v.put(MediaStore.MediaColumns.MIME_TYPE, type);
                boolean pic = type.startsWith("image/");
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, folder);
                Uri u = act.getContentResolver().insert(pic ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (u == null) return "";
                try (OutputStream o = act.getContentResolver().openOutputStream(u)) { if (o == null) return ""; o.write(data); }
                return folder;
            }
            File dir = act.getExternalFilesDir(type.startsWith("image/") ? Environment.DIRECTORY_PICTURES : Environment.DIRECTORY_DOWNLOADS);
            if (dir == null) return "";
            dir.mkdirs();
            try (FileOutputStream o = new FileOutputStream(new File(dir, file))) { o.write(data); }
            return dir.getAbsolutePath();
        }
    }

    /** Opens Android's print screen for a full HTML page. card=true picks ID-card size (85.6 × 54 mm). */
    @JavascriptInterface public boolean print(final String title, final String html, final boolean card) {
        if (html == null || html.length() > 2_000_000) return false;
        act.runOnUiThread(() -> {
            try {
                final WebView w = new WebView(act);
                w.getSettings().setJavaScriptEnabled(false); // a print copy runs no scripts
                printing = w;
                w.setWebViewClient(new WebViewClient() {
                    @Override public void onPageFinished(WebView view, String url) {
                        PrintManager pm = (PrintManager) act.getSystemService(Context.PRINT_SERVICE);
                        String job = title == null || title.isEmpty() ? "KELSON" : title;
                        PrintAttributes.Builder b = new PrintAttributes.Builder();
                        if (card) b.setMediaSize(new PrintAttributes.MediaSize("KELSON_CR80", "ID card 85.6 x 54 mm", 3370, 2126).asLandscape())
                                   .setMinMargins(PrintAttributes.Margins.NO_MARGINS);
                        if (pm != null) pm.print(job, view.createPrintDocumentAdapter(job), b.build());
                    }
                });
                w.loadDataWithBaseURL("https://appassets.androidplatform.net/", html, "text/html", "utf-8", null);
            } catch (Exception e) { /* nothing to print */ }
        });
        return true;
    }
}
