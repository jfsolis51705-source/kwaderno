package com.kelson.store;

import android.content.Context;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** Live talk's fast engine on this phone: the page reaches it as window.KelsonTalk (scripts/offline-edition/ai-bridge.js).
 *  It is an extra, optional one-time download (one pinned file, ~2.5 GB, checked by SHA-256). Without it Live talk uses the KELSON AI
 *  files the phone already has (KelsonAI, slower). The voice and the words stay on the phone: a recording is only held in memory for
 *  one turn, never written to a file.
 *  The graphics chip is tried first; if the app closed while starting it ("gpu" marker left), the processor is used from then on. */
public class KelsonTalk {
    static final String REV = "c6a1202a829ddd234650c1adaebfa7215c935c8b"; // litert-community/gemma-4-E2B-it-litert-lm, pinned
    static final String FILE = "gemma-4-E2B-it.litertlm", SHA = "3bbd6af6e175fec302cf1a0ebbbf13a0dd15a446215e20abec980042d9f27415";
    static final long SIZE = 2481831936L;
    static final String[] LIBS = { "libLiteRt.so", "libLiteRtClGlAccelerator.so", "liblitertlm_jni.so" };

    final Context ctx; final WebView web; final KelsonAI ai; final File dir;
    final ExecutorService work = Executors.newSingleThreadExecutor();
    volatile String state, err = ""; volatile long got; volatile boolean cancelDl, libsOk; volatile TalkEngine engine; volatile String on = "", stopId = "", nowId = "";

    KelsonTalk(Context c, WebView w, KelsonAI a) { ctx = c; web = w; ai = a; dir = new File(c.getFilesDir(), "kelson-talk"); dir.mkdirs();
        state = !have() ? "none" : new File(dir, "busy").exists() ? "crashed" : "ready"; }

    boolean inApk() { try { return java.util.Arrays.asList(ctx.getAssets().list("talk")).contains(LIBS[2]); } catch (Exception e) { return false; } }
    boolean capable() { return KelsonAI.arm64() && inApk() && ai.ram() >= KelsonAI.MIN_TRY; }
    boolean have() { return new File(dir, FILE).length() == SIZE && new File(dir, "ok").exists(); }

    @JavascriptInterface public String status() {
        try { JSONObject o = new JSONObject(); o.put("capable", capable()); o.put("state", state); o.put("got", got); o.put("size", SIZE); o.put("err", err); o.put("on", on); o.put("free", dir.getUsableSpace()); return o.toString(); }
        catch (Exception e) { return "{}"; } }

    // ---- one-time download (goes on where it stopped, checked before use) ----
    @JavascriptInterface public String download(boolean allowData) {
        if (!capable()) return "not-capable"; if ("downloading".equals(state) || have()) return state;
        if (ai.metered() && !allowData) return "metered";
        if (dir.getUsableSpace() < SIZE - new File(dir, FILE + ".part").length() + (300L << 20)) return "no-space";
        cancelDl = false; err = ""; state = "downloading";
        new Thread(new Runnable() { public void run() {
            try { fetch(); new FileOutputStream(new File(dir, "ok")).close(); state = "ready"; ev("ready", "", ""); }
            catch (Exception e) { state = "none"; err = cancelDl ? "cancelled" : String.valueOf(e.getMessage()); ev("dlerror", "", err); } } }).start();
        return "started"; }
    void fetch() throws Exception {
        File out = new File(dir, FILE), part = new File(dir, FILE + ".part");
        for (int tries = 0; ; tries++) { long from = part.length();
            try { if (from < SIZE) { HttpURLConnection c = (HttpURLConnection) new URL("https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/" + REV + "/" + FILE).openConnection();
                    c.setConnectTimeout(20000); c.setReadTimeout(30000); if (from > 0) c.setRequestProperty("Range", "bytes=" + from + "-");
                    int code = c.getResponseCode(); if (code == 200) from = 0; else if (code != 206) throw new Exception("download " + code);
                    try (InputStream in = c.getInputStream(); RandomAccessFile w = new RandomAccessFile(part, "rw")) { w.setLength(from); w.seek(from); byte[] b = new byte[1 << 16]; int n; long last = 0;
                        while ((n = in.read(b)) > 0) { if (cancelDl) throw new Exception("cancelled"); w.write(b, 0, n); from += n; got = from;
                            long now = System.currentTimeMillis(); if (now - last > 700) { last = now; ev("progress", "", from + "/" + SIZE); } } } }
                break; } catch (Exception e) { if (cancelDl || tries >= 5) throw e; Thread.sleep(3000L * (tries + 1)); } }
        if (part.length() != SIZE || !SHA.equals(KelsonAI.sha256(part))) { part.delete(); throw new Exception("file check failed, please try again"); }
        if (!part.renameTo(out)) throw new Exception("could not save"); }
    @JavascriptInterface public void cancel() { cancelDl = true; }
    @JavascriptInterface public void remove() { cancelDl = true; stop(nowId); work.execute(new Runnable() { public void run() { shut(); File[] fs = dir.listFiles(); if (fs != null) for (File f : fs) f.delete(); state = "none"; got = 0; ev("removed", "", ""); } }); }
    /** after "crashed": the owner closed other apps and wants to try again */
    @JavascriptInterface public void retry() { new File(dir, "busy").delete(); if (have()) state = "ready"; }

    // ---- talking ----
    void libs() throws Exception { if (libsOk) return; // like KELSON AI's reader: inside the APK as assets, so the APK still installs on 32-bit phones
        for (String l : LIBS) { File so = new File(ctx.getCodeCacheDir(), l); so.delete();
            try (InputStream in = ctx.getAssets().open("talk/" + l); OutputStream o = new FileOutputStream(so)) { byte[] b = new byte[1 << 16]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); }
            so.setReadOnly(); System.load(so.getAbsolutePath()); }
        libsOk = true; }
    void start() throws Exception { if (engine != null) return;
        ai.releaseNow(); // one big model in memory at a time
        libs(); File gpu = new File(dir, "gpu"), cache = new File(ctx.getCacheDir(), "kelson-talk"); cache.mkdirs(); String m = new File(dir, FILE).getPath();
        if (!gpu.exists()) { new FileOutputStream(gpu).close(); // left behind when the graphics chip closes the app: not tried again
            try { engine = new TalkEngine(m, cache.getPath(), true, KelsonAI.threads()); on = "gpu"; gpu.delete(); return; } catch (Throwable e) { /* keep the marker: the processor from now on */ } }
        engine = new TalkEngine(m, cache.getPath(), false, KelsonAI.threads()); on = "cpu"; }
    void shut() { if (engine != null) { try { engine.close(); } catch (Throwable e) { } engine = null; on = ""; } }
    /** starts the engine and reads the fixed instructions ahead of time, so the first answer comes sooner */
    @JavascriptInterface public String warm(final String system, final double temp) { if (!"ready".equals(state)) return "not-ready";
        work.execute(new Runnable() { public void run() { File busy = new File(dir, "busy"); try { new FileOutputStream(busy).close(); start(); engine.warm(system, temp); ev("warm", "", on); } catch (Throwable e) { ev("warmerror", "", String.valueOf(e.getMessage())); } finally { busy.delete(); } } });
        return "queued"; }
    /** one turn: audio = "data:audio/wav;base64,…" or "" */
    @JavascriptInterface public String generate(final String id, final String audio, final String system, final String user, final int max, final double temp) {
        if (!"ready".equals(state)) return "not-ready";
        work.execute(new Runnable() { public void run() {
            if (id.equals(stopId)) { ev("error", id, "stopped"); return; } File busy = new File(dir, "busy"); nowId = id;
            try { new FileOutputStream(busy).close(); if (engine == null) { ev("loading", id, ""); start(); }
                byte[] wav = null; if (audio != null && audio.startsWith("data:audio/")) { wav = Base64.decode(audio.substring(audio.indexOf(',') + 1), Base64.DEFAULT); if (wav.length < 44 || wav.length > (2 << 20)) throw new Exception("the recording could not be read"); }
                String out = engine.run(system == null ? "" : system, user == null ? "" : user, wav, Math.max(8, Math.min(max, 400)), temp, new TalkEngine.Out() { long last;
                    public boolean text(String t) { long now = System.currentTimeMillis(); if (now - last > 60) { last = now; ev("partial", id, t); } return !id.equals(stopId); } });
                ev("done", id, out);
            } catch (Throwable e) { ev("error", id, String.valueOf(e.getMessage())); } finally { nowId = ""; busy.delete(); } } });
        return "queued"; }
    @JavascriptInterface public void stop(String id) { if (id == null || id.isEmpty()) return; stopId = id; TalkEngine e = engine; if (e != null && id.equals(nowId)) e.stop(); }
    /** Live talk was turned off, or the phone needs the memory */
    @JavascriptInterface public void release() { stop(nowId); work.execute(new Runnable() { public void run() { shut(); } }); }

    void ev(String type, String id, String data) { if (web == null) return;
        final String js = "window.__kwTalkEv&&window.__kwTalkEv(" + JSONObject.quote(type) + "," + JSONObject.quote(id) + "," + JSONObject.quote(data == null ? "" : data) + ")";
        web.post(new Runnable() { public void run() { web.evaluateJavascript(js, null); } }); }
}
