package com.kelson.store;

import android.app.ActivityManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.ConnectivityManager;
import android.os.Build;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FileReader;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** KELSON AI on this phone: an open model (Gemma 4 E2B, Apache-2.0) that runs only on the phone's own processor.
 *  Nothing is sent anywhere: the photo and the question stay on the phone. The model is a one-time, optional download
 *  (~3.4 GB) of two pinned files, each checked against its SHA-256 before it is used.
 *  The reader code ships inside the APK as an asset (so the APK still installs on 32-bit phones) and is only loaded on
 *  64-bit ARM phones with the dot-product instructions and enough memory. */
public class KelsonAI {
    static final String REV = "2a8538c2e2d4687953a86c422c7c623cfd022880"; // ggml-org/gemma-4-E2B-it-GGUF, pinned
    static final String BASE = "https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF/resolve/" + REV + "/";
    static final String[][] FILES = {
        { "gemma-4-E2B-it-Q4_0.gguf", "2841481184", "8e30dff3ac4c8434c49a7036fa15564bdbb6044e42bf04550bf1a096ad7e6a52" },
        { "mmproj-gemma-4-E2B-it-Q8_0.gguf", "557368096", "042cc2561806cd3b5cb5efb25cab76911e3100c43cc09d854904f921924b1429" } };
    static final long MIN_RAM = 5L << 30; // phones sold as "6 GB" report a little under 6
    static final long MIN_TRY = 3400L << 20; // "4 GB" phones (report ~3.6): it can run, slower; a crash guard stops it if memory runs out

    final Context ctx; final WebView web; final File dir;
    final ExecutorService work = Executors.newSingleThreadExecutor(); // one model, one job at a time
    volatile String state = "none", err = ""; volatile long got, total; volatile boolean cancelDl;
    volatile String stopId = ""; volatile boolean libOk; boolean loaded;

    KelsonAI(Context c, WebView w) { ctx = c; web = w; dir = new File(c.getFilesDir(), "kelson-ai"); dir.mkdirs();
        state = haveFiles() ? (new File(dir, "busy").exists() ? "crashed" : "ready") : "none"; } // "busy" left over: the phone closed the app while it read

    // ---- what this phone can do ----
    static boolean arm64() { for (String a : Build.SUPPORTED_ABIS) if ("arm64-v8a".equals(a)) return true; return false; }
    static boolean dotprod() { // the reader is built for ARMv8.2 dot-product; older cores would crash, so check first
        try (BufferedReader r = new BufferedReader(new FileReader("/proc/cpuinfo"))) { String l;
            while ((l = r.readLine()) != null) if (l.startsWith("Features") && l.contains(" asimddp")) return true; } catch (Exception e) { }
        return false; }
    long ram() { ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo(); ((ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(m); return m.totalMem; }
    boolean capable() { return arm64() && dotprod() && ram() >= MIN_RAM; }
    boolean canTry() { return arm64() && dotprod() && ram() >= MIN_TRY; } // runs, but may be slow; low-memory phones
    /** the "with KELSON AI" APK carries the model files inside it (assets/ai-model/<file>-NNN.kai pieces): copied out once, no download */
    boolean bundled() { try { String[] a = ctx.getAssets().list("ai-model"); return a != null && a.length > 0; } catch (Exception e) { return false; } }
    boolean haveFiles() { for (String[] f : FILES) { File x = new File(dir, f[0]); if (!x.exists() || x.length() != Long.parseLong(f[1])) return false; } return new File(dir, "ok").exists(); }
    long need() { long n = 0; for (String[] f : FILES) n += Long.parseLong(f[1]); return n; }

    @JavascriptInterface public String status() {
        try { JSONObject o = new JSONObject();
            o.put("capable", capable()); o.put("canTry", canTry()); o.put("bundled", bundled()); o.put("arm64", arm64()); o.put("dotprod", dotprod()); o.put("ramGB", Math.round(ram() / 1e8) / 10.0);
            o.put("state", state); o.put("got", got); o.put("total", total > 0 ? total : need()); o.put("size", need()); o.put("err", err);
            o.put("free", dir.getUsableSpace()); o.put("metered", metered()); o.put("loaded", loaded);
            return o.toString(); } catch (Exception e) { return "{}"; } }
    boolean metered() { try { return ((ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE)).isActiveNetworkMetered(); } catch (Exception e) { return true; } }

    // ---- one-time download (resumable, checked) ----
    @JavascriptInterface public String download(final boolean allowData) {
        if (!canTry()) return "not-capable";
        if ("downloading".equals(state) || "ready".equals(state)) return state;
        final boolean inApp = bundled();
        if (metered() && !allowData && !inApp) return "metered";
        long have = 0; for (String[] f : FILES) { File p = new File(dir, f[0] + ".part"), x = new File(dir, f[0]); have += x.exists() ? x.length() : p.exists() ? p.length() : 0; }
        if (dir.getUsableSpace() < need() - have + (300L << 20)) return "no-space";
        cancelDl = false; state = "downloading"; err = ""; total = need();
        new Thread(new Runnable() { public void run() {
            try { got = 0;
                for (String[] f : FILES) { if (inApp) unpack(f[0], Long.parseLong(f[1]), f[2]); else fetch(f[0], Long.parseLong(f[1]), f[2]); }
                new FileOutputStream(new File(dir, "ok")).close(); state = "ready"; ev("ready", "", "");
            } catch (Exception e) { state = "none"; err = cancelDl ? "cancelled" : String.valueOf(e.getMessage()); ev("dlerror", "", err); }
        } }).start();
        return "started";
    }
    void fetch(String name, long size, String sha) throws Exception {
        File out = new File(dir, name), part = new File(dir, name + ".part");
        if (out.exists() && out.length() == size) { got += size; return; }
        for (int tries = 0; ; tries++) {
            long from = part.exists() ? part.length() : 0;
            try { HttpURLConnection c = (HttpURLConnection) new URL(BASE + name).openConnection(); // follows the redirect to the file store
                c.setConnectTimeout(20000); c.setReadTimeout(30000); c.setInstanceFollowRedirects(true);
                if (from > 0) c.setRequestProperty("Range", "bytes=" + from + "-");
                int code = c.getResponseCode();
                if (code == 200) from = 0; else if (code != 206) throw new Exception("download " + code);
                try (InputStream in = c.getInputStream(); RandomAccessFile w = new RandomAccessFile(part, "rw")) {
                    w.setLength(from); w.seek(from); byte[] b = new byte[1 << 16]; int n; long last = 0;
                    while ((n = in.read(b)) > 0) { if (cancelDl) throw new Exception("cancelled"); w.write(b, 0, n); from += n;
                        long now = System.currentTimeMillis(); if (now - last > 700) { last = now; ev("progress", "", (got + from) + "/" + total); } }
                }
                break;
            } catch (Exception e) { if (cancelDl || tries >= 5) throw e; Thread.sleep(3000L * (tries + 1)); }
        }
        if (part.length() != size || !sha.equals(sha256(part))) { part.delete(); throw new Exception("file check failed, please try again"); }
        if (!part.renameTo(out)) throw new Exception("could not save");
        got += size;
    }
    /** copy one model file out of the APK's pieces, checking its SHA-256 on the way */
    void unpack(String name, long size, String sha) throws Exception {
        File out = new File(dir, name), part = new File(dir, name + ".part");
        if (out.exists() && out.length() == size) { got += size; return; }
        MessageDigest d = MessageDigest.getInstance("SHA-256"); long n0 = 0, last = 0; byte[] b = new byte[1 << 16];
        try (OutputStream w = new FileOutputStream(part)) {
            for (int i = 0; ; i++) { InputStream in;
                try { in = ctx.getAssets().open(String.format("ai-model/%s-%03d.kai", name, i)); } catch (java.io.FileNotFoundException e) { break; }
                try { int n; while ((n = in.read(b)) > 0) { if (cancelDl) throw new Exception("cancelled"); w.write(b, 0, n); d.update(b, 0, n); n0 += n;
                    long now = System.currentTimeMillis(); if (now - last > 700) { last = now; ev("progress", "", (got + n0) + "/" + total); } } } finally { in.close(); } } }
        StringBuilder h = new StringBuilder(); for (byte x : d.digest()) h.append(String.format("%02x", x));
        if (n0 != size || !sha.equals(h.toString())) { part.delete(); throw new Exception("file check failed, please reinstall"); }
        if (!part.renameTo(out)) throw new Exception("could not save");
        got += size;
    }
    static String sha256(File f) throws Exception { MessageDigest d = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) { byte[] b = new byte[1 << 16]; int n; while ((n = in.read(b)) > 0) d.update(b, 0, n); }
        StringBuilder s = new StringBuilder(); for (byte x : d.digest()) s.append(String.format("%02x", x)); return s.toString(); }
    @JavascriptInterface public void cancel() { cancelDl = true; }
    @JavascriptInterface public void remove() { cancelDl = true; work.execute(new Runnable() { public void run() {
        if (loaded) { nUnload(); loaded = false; }
        File[] fs = dir.listFiles(); if (fs != null) for (File f : fs) f.delete(); state = "none"; got = 0; ev("removed", "", ""); } }); }

    // ---- reading and answering ----
    boolean loadLib() {
        if (libOk) return true; if (!canTry()) return false;
        try { File so = new File(ctx.getCodeCacheDir(), "libkelsonai.so"); // copied fresh from the APK each start, then read-only (Android 14+)
            so.delete();
            try (InputStream in = ctx.getAssets().open("ai/libkelsonai.so"); OutputStream o = new FileOutputStream(so)) { byte[] b = new byte[1 << 16]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); }
            so.setReadOnly(); System.load(so.getAbsolutePath()); libOk = true; } catch (Throwable e) { err = "reader: " + e.getMessage(); }
        return libOk; }
    static int threads() { int n = Runtime.getRuntime().availableProcessors(); return n >= 8 ? 4 : Math.max(2, n / 2); }

    /** image: a data: URL of a photo, or "" for a text-only question. Answer comes back through window.__kwAIev. */
    @JavascriptInterface public String generate(final String id, final String image, final String system, final String user, final int maxTokens) {
        if (!"ready".equals(state)) return "not-ready";
        work.execute(new Runnable() { public void run() {
            File img = null, busy = new File(dir, "busy");
            try { try { new FileOutputStream(busy).close(); } catch (Exception e) { }
                if (!loadLib()) throw new Exception(err.isEmpty() ? "this phone can't run the reader" : err);
                if (!loaded) { ev("loading", id, ""); String e = nLoad(new File(dir, FILES[0][0]).getPath(), new File(dir, FILES[1][0]).getPath(), threads()); if (!e.isEmpty()) throw new Exception(e); loaded = true; }
                if (image != null && image.startsWith("data:audio/")) img = recording(image); // Live talk: the owner's voice
                else if (image != null && image.startsWith("data:")) img = photo(image);
                stopId = "";
                String out = nGenerate(id, img == null ? "" : img.getPath(), system == null ? "" : system, user == null ? "" : user, maxTokens > 0 ? Math.min(maxTokens, 1024) : 512);
                if (out.startsWith("ERROR: ")) ev("error", id, out.substring(7)); else ev("done", id, out);
            } catch (Throwable e) { ev("error", id, String.valueOf(e.getMessage())); }
            finally { if (img != null) img.delete(); busy.delete(); } // the photo or recording is not kept
        } });
        return "queued";
    }
    /** Live talk: this app hands KELSON AI a short voice recording (WAV) to write down. The same pinned files hear as well as see. */
    @JavascriptInterface public boolean hears() { return true; }
    File recording(String dataUrl) throws Exception { // one question, at most ~30 s of 16 kHz mono (≈1 MB); deleted right after the read
        byte[] b = Base64.decode(dataUrl.substring(dataUrl.indexOf(',') + 1), Base64.DEFAULT);
        if (b.length < 44 || b.length > (2 << 20) || b[0] != 'R' || b[1] != 'I' || b[2] != 'F' || b[3] != 'F') throw new Exception("the recording could not be read");
        File f = new File(ctx.getCacheDir(), "talk-" + System.nanoTime() + ".wav");
        try (OutputStream out = new FileOutputStream(f)) { out.write(b); }
        return f; }
    /** after "crashed": try again (the owner closed other apps) */
    @JavascriptInterface public void retry() { new File(dir, "busy").delete(); state = haveFiles() ? "ready" : "none"; ev("ready", "", ""); }
    @JavascriptInterface public void stop(String id) { stopId = id == null ? "" : id; }
    /** called from the reader while it writes; returning false stops it */
    boolean onPartial(String id, String text) { ev("partial", id, text); return !id.equals(stopId); }
    File photo(String dataUrl) throws Exception { // decode, shrink to ≤1600 px (the model sees less anyway), write a temp JPEG
        byte[] b = Base64.decode(dataUrl.substring(dataUrl.indexOf(',') + 1), Base64.DEFAULT);
        BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true; BitmapFactory.decodeByteArray(b, 0, b.length, o);
        int s = 1; while (Math.max(o.outWidth, o.outHeight) / (s * 2) >= 1600) s *= 2;
        o = new BitmapFactory.Options(); o.inSampleSize = s; Bitmap bm = BitmapFactory.decodeByteArray(b, 0, b.length, o);
        if (bm == null) throw new Exception("the photo could not be opened");
        File f = new File(ctx.getCacheDir(), "ai-" + System.nanoTime() + ".jpg");
        try (OutputStream out = new FileOutputStream(f)) { bm.compress(Bitmap.CompressFormat.JPEG, 92, out); } bm.recycle();
        return f; }
    /** free the memory (the app went to the background for long, or the phone is low on memory) */
    /** waits until the memory is free: Live talk's engine is about to load its own model */
    void releaseNow() { try { work.submit(new Runnable() { public void run() { if (loaded) { nUnload(); loaded = false; } } }).get(); } catch (Exception e) { /* nothing was loaded */ } }
    void release() { work.execute(new Runnable() { public void run() { if (loaded) { nUnload(); loaded = false; } } }); }

    void ev(String type, String id, String data) { if (web == null) return;
        final String js = "window.__kwAIev&&window.__kwAIev(" + JSONObject.quote(type) + "," + JSONObject.quote(id) + "," + JSONObject.quote(data == null ? "" : data) + ")";
        web.post(new Runnable() { public void run() { web.evaluateJavascript(js, null); } }); }

    static native String nLoad(String model, String mmproj, int threads);
    static native void nUnload();
    native String nGenerate(String id, String image, String system, String user, int maxTokens);
}
