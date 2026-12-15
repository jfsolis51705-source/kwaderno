package com.kelson.store;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.net.ConnectivityManager;
import android.os.Build;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import org.json.JSONObject;

/** Keeps the APK itself up to date (the web files have their own Updater).
 *  The KELSON site publishes apk/latest.json {code, name, sha256, size} beside apk/KELSON.apk.
 *  When it is newer than this app: downloaded on Wi-Fi (an unmetered network) only, SHA-256 checked, checked to be this
 *  app at that version, then handed to Android's own installer. Android only accepts it when it is signed with the same
 *  key as the app already on the phone. The first time, Android asks the owner (allow installs from KELSON, then Install);
 *  once KELSON has installed itself, Android 12 and newer let later updates install by themselves while the app is closed. */
class ApkUpdate {
    static volatile String BASE = "https://jfsolis51705-source.github.io/kwaderno/apk/", FILE = "KELSON.apk"; // set from res/values/strings.xml
    final Context ctx; volatile File file; volatile String name = ""; volatile int code;
    ApkUpdate(Context c) { ctx = c.getApplicationContext(); }

    @SuppressWarnings("deprecation")
    int myCode() { try { return ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).versionCode; } catch (Exception e) { return Integer.MAX_VALUE; } }
    boolean metered() { try { ConnectivityManager cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE); return cm == null || cm.isActiveNetworkMetered(); } catch (Exception e) { return true; } }
    /** KELSON installed itself before (it is the installer of record), so Android can update it without asking. */
    boolean selfInstalled() {
        if (Build.VERSION.SDK_INT < 31) return false;
        try { return ctx.getPackageName().equals(ctx.getPackageManager().getInstallSourceInfo(ctx.getPackageName()).getInstallingPackageName()); } catch (Exception e) { return false; }
    }
    boolean ready() { return file != null && file.exists() && code > myCode(); }

    /** Looks for a newer APK and downloads it (Wi-Fi only). True when one is ready to install. */
    @SuppressWarnings("deprecation")
    synchronized boolean check() throws Exception {
        JSONObject j = new JSONObject(new String(Updater.get(BASE + "latest.json?t=" + System.currentTimeMillis(), 1 << 16), "UTF-8"));
        int c = j.getInt("code"); String sha = j.getString("sha256"); long size = j.getLong("size");
        String n = j.optString("name", ""); if (!n.matches("[0-9A-Za-z. -]{0,20}")) n = "";
        for (File old : ctx.getFilesDir().listFiles()) if (old.getName().startsWith("apk-") && !old.getName().equals("apk-" + c + ".apk")) old.delete(); // older downloads
        if (c <= myCode() || !sha.matches("[0-9a-f]{64}") || size <= 0 || size > (300L << 20)) return false;
        File f = new File(ctx.getFilesDir(), "apk-" + c + ".apk");
        if (!(f.exists() && f.length() == size && sha.equals(sha256(f)))) {
            if (metered()) return false; // phone data: wait for Wi-Fi
            File part = new File(ctx.getFilesDir(), "apk-" + c + ".part"); part.delete();
            HttpURLConnection h = (HttpURLConnection) new URL(BASE + FILE + "?v=" + c).openConnection(); h.setConnectTimeout(15000); h.setReadTimeout(30000); h.setUseCaches(false);
            try { if (h.getResponseCode() != 200) throw new Exception("HTTP " + h.getResponseCode());
                InputStream in = h.getInputStream(); OutputStream o = new FileOutputStream(part); byte[] buf = new byte[65536]; long got = 0; int k;
                try { while ((k = in.read(buf)) > 0) { got += k; if (got > size) throw new Exception("too big"); o.write(buf, 0, k); } } finally { o.close(); in.close(); }
            } finally { h.disconnect(); }
            if (part.length() != size || !sha.equals(sha256(part))) { part.delete(); throw new Exception("checksum"); } // never install a file that doesn't match
            if (!part.renameTo(f)) { part.delete(); throw new Exception("rename"); }
        }
        PackageInfo pi = ctx.getPackageManager().getPackageArchiveInfo(f.getPath(), 0); // must be KELSON itself, at that version
        if (pi == null || !ctx.getPackageName().equals(pi.packageName) || pi.versionCode != c) { f.delete(); return false; }
        file = f; code = c; name = n; return true;
    }

    /** Hand the APK to Android's installer. Android shows its own Install screen unless it may update KELSON by itself. */
    void install() throws Exception {
        if (!ready()) return;
        PackageInstaller pin = ctx.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        sp.setAppPackageName(ctx.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) sp.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = pin.createSession(sp); PackageInstaller.Session s = pin.openSession(id);
        try { OutputStream o = s.openWrite("kelson.apk", 0, file.length()); InputStream in = new FileInputStream(file); byte[] buf = new byte[65536]; int k;
            try { while ((k = in.read(buf)) > 0) o.write(buf, 0, k); s.fsync(o); } finally { in.close(); o.close(); }
            PendingIntent p = PendingIntent.getBroadcast(ctx, id, new Intent(ctx, Result.class).setPackage(ctx.getPackageName()),
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
            s.commit(p.getIntentSender());
        } catch (Exception e) { s.abandon(); throw e; } finally { s.close(); }
    }

    static String sha256(File f) throws Exception { MessageDigest md = MessageDigest.getInstance("SHA-256"); InputStream in = new FileInputStream(f); byte[] buf = new byte[65536]; int k;
        try { while ((k = in.read(buf)) > 0) md.update(buf, 0, k); } finally { in.close(); }
        StringBuilder s = new StringBuilder(); for (byte x : md.digest()) s.append(String.format("%02x", x)); return s.toString(); }

    /** Android's answer: when it needs the owner, its Install screen is opened (only while KELSON is on screen). */
    public static class Result extends BroadcastReceiver {
        static volatile Intent waiting;
        @Override public void onReceive(Context c, Intent i) {
            int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -999);
            if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) { Intent confirm = i.getParcelableExtra(Intent.EXTRA_INTENT); if (confirm == null) return;
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); waiting = confirm;
                if (MainActivity.visible) { try { c.startActivity(confirm); waiting = null; } catch (Exception e) { /* shown next time the app opens */ } } }
        }
    }
}
