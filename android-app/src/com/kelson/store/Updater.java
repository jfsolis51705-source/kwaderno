package com.kelson.store;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Iterator;
import org.json.JSONObject;

/** Keeps the app's web files up to date without a new APK.
 *  The KELSON site publishes update.json (version, build time, SHA-256 of every file). When it is newer than what the
 *  phone has, only the changed files are downloaded, each one is checked against its SHA-256, and the complete set is
 *  saved as www-<version>/ beside the old one. It is used from the next start (or when the owner taps Update).
 *  Records are untouched: they live in the app's own storage, not in these files. Plain Java, so it is tested off the phone. */
final class Updater {
    interface Apk { InputStream open(String path) throws Exception; } // a file inside the APK, path like "/app/index.html"
    final File base; final String site; final Apk apk;
    volatile File cur; // the downloaded version in use, or null for the copy inside the APK

    Updater(File base, String site, Apk apk) { this.base = base; this.site = site; this.apk = apk; }

    String note(String name) { try { return new String(readAll(new FileInputStream(new File(base, name))), "UTF-8").trim(); } catch (Exception e) { return null; } }
    void note(String name, String v) throws Exception { File f = new File(base, name); if (v == null) { f.delete(); return; } write(f, v.getBytes("UTF-8")); }
    JSONObject manifestOf(File dir) {
        try { return new JSONObject(new String(readAll(dir == null ? apk.open("/app/update.json") : new FileInputStream(new File(dir, "app/update.json"))), "UTF-8")); }
        catch (Exception e) { return null; }
    }
    /** Switch to the newest complete version: a finished download, unless the APK itself carries something newer. */
    synchronized void useNewest() {
        try {
            String next = note("next.txt");
            if (next != null && new File(base, "www-" + next + "/ok").exists()) { note("cur.txt", next); note("next.txt", null); }
            String c = note("cur.txt"); File pick = null;
            if (c != null && new File(base, "www-" + c + "/ok").exists()) {
                JSONObject a = manifestOf(null), d = manifestOf(new File(base, "www-" + c));
                if (d != null && (a == null || d.optLong("built") > a.optLong("built"))) pick = new File(base, "www-" + c);
            }
            cur = pick;
            String keep = pick == null ? "" : pick.getName(), pend = note("next.txt");
            File[] all = base.listFiles();
            if (all != null) for (File f : all) if (f.getName().startsWith("www-") && !f.getName().equals(keep) && !f.getName().equals("www-" + pend)) wipe(f);
        } catch (Exception e) { cur = null; }
    }
    /** A file of the app: the downloaded version first, else the copy inside the APK. */
    InputStream open(String path) throws Exception {
        File d = cur;
        if (d != null) { File f = new File(d, path.substring(1)); if (f.isFile()) return new FileInputStream(f); }
        return apk.open(path);
    }
    /** Download a newer version if there is one. Returns its version when it is ready to use, else null. */
    synchronized String check() throws Exception {
        JSONObject have = manifestOf(cur); if (have == null) return null;
        JSONObject remote = new JSONObject(new String(get(site + "update.json?t=" + System.currentTimeMillis(), 2 << 20), "UTF-8"));
        String ver = remote.getString("version");
        if (!ver.matches("[0-9a-f]{6,64}") || ver.equals(have.optString("version")) || remote.optLong("built") <= have.optLong("built")) return null;
        if (ver.equals(note("next.txt")) && new File(base, "www-" + ver + "/ok").exists()) return ver; // already downloaded
        File part = new File(base, "www-" + ver + ".part"); wipe(part);
        try {
            JSONObject files = remote.getJSONObject("files"), old = have.getJSONObject("files");
            for (Iterator<String> it = files.keys(); it.hasNext(); ) {
                String k = it.next(), sha = files.getString(k);
                if (!k.matches("[A-Za-z0-9@._/-]+") || k.contains("..") || k.startsWith("/") || !sha.matches("[0-9a-f]{64}")) throw new Exception("bad entry " + k);
                byte[] data = null;
                if (sha.equals(old.optString(k))) { try { data = readAll(open("/app/" + k)); } catch (Exception e) { data = null; } } // unchanged: reuse the phone's copy
                // ?v=<version>: the site's web cache keeps a file up to ~10 minutes, so ask for this version's copy, not a cached older one
                if (data == null || !sha.equals(sha256(data))) data = get(site + k + "?v=" + ver, 60 << 20);
                if (!sha.equals(sha256(data))) throw new Exception("checksum " + k); // never use a file that doesn't match
                File out = new File(part, "app/" + k); out.getParentFile().mkdirs(); write(out, data);
            }
            write(new File(part, "app/update.json"), remote.toString().getBytes("UTF-8"));
            new File(part, "ok").createNewFile();
            File done = new File(base, "www-" + ver); wipe(done);
            if (!part.renameTo(done)) throw new Exception("rename");
            note("next.txt", ver);
            return ver;
        } catch (Exception e) { wipe(part); throw e; }
    }

    static byte[] get(String url, int max) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection(); c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setUseCaches(false);
        try {
            if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
            InputStream in = c.getInputStream(); ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] buf = new byte[65536]; int n;
            while ((n = in.read(buf)) > 0) { b.write(buf, 0, n); if (b.size() > max) throw new Exception("too big"); }
            return b.toByteArray();
        } finally { c.disconnect(); }
    }
    static byte[] readAll(InputStream in) throws Exception {
        try { ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] buf = new byte[65536]; int n; while ((n = in.read(buf)) > 0) b.write(buf, 0, n); return b.toByteArray(); }
        finally { in.close(); }
    }
    static void write(File f, byte[] d) throws Exception { OutputStream o = new FileOutputStream(f); try { o.write(d); } finally { o.close(); } }
    static String sha256(byte[] d) throws Exception { StringBuilder s = new StringBuilder(); for (byte x : MessageDigest.getInstance("SHA-256").digest(d)) s.append(String.format("%02x", x)); return s.toString(); }
    static void wipe(File f) { File[] k = f.listFiles(); if (k != null) for (File c : k) wipe(c); f.delete(); }
}
