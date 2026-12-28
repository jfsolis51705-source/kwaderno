package com.kiko.jarvis;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;
import java.util.List;
import java.util.Locale;

/**
 * Car mode companion: while driving, JARVIS notices when you enter a new city or barangay and says so
 * (a different random line each time). Uses the phone's GPS and Android's built-in address lookup; nothing is stored.
 */
public class DriveService extends Service implements LocationListener {
    static final String CH = "jarvis_drive"; static final int ID = 4244;
    static volatile boolean running; static volatile String city, barangay;
    private LocationManager lm; private long lastLookup;

    static void start(Context c) {
        if (c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return;
        try { c.startForegroundService(new Intent(c, DriveService.class)); } catch (Exception e) { /* Android blocked a background start; opening the app starts it */ }
    }
    static void stop(Context c) { c.stopService(new Intent(c, DriveService.class)); }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CH) == null) nm.createNotificationChannel(new NotificationChannel(CH, "Car mode", NotificationManager.IMPORTANCE_LOW));
        PendingIntent open = PendingIntent.getActivity(this, 8, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, CH).setSmallIcon(R.drawable.ic_jarvis)
            .setContentTitle("J.A.R.V.I.S. · Car mode").setContentText("Watching the road: city and barangay updates on")
            .setContentIntent(open).setOngoing(true).build();
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); else startForeground(ID, n);
        } catch (Exception e) { stopSelf(); return START_NOT_STICKY; }
        if (!running) {
            running = true; city = null; barangay = null;
            lm = getSystemService(LocationManager.class);
            try {
                if (lm.isProviderEnabled(LocationManager.GPS_PROVIDER)) lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 15000, 80, this, Looper.getMainLooper());
                if (lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 30000, 150, this, Looper.getMainLooper());
            } catch (SecurityException e) { stopSelf(); }
        }
        return START_STICKY;
    }

    @Override public void onDestroy() { running = false; if (lm != null) lm.removeUpdates(this); super.onDestroy(); }

    @Override public void onLocationChanged(Location loc) {
        long now = System.currentTimeMillis();
        if (now - lastLookup < 12000) return;
        lastLookup = now;
        final double lat = loc.getLatitude(), lon = loc.getLongitude();
        new Thread(() -> lookup(lat, lon)).start();
    }

    @SuppressWarnings("deprecation")
    private void lookup(double lat, double lon) {
        if (!Geocoder.isPresent()) return;
        try {
            List<Address> res = new Geocoder(this, new Locale("en", "PH")).getFromLocation(lat, lon, 1);
            if (res == null || res.isEmpty()) return;
            Address a = res.get(0);
            String newCity = a.getLocality() != null ? a.getLocality() : a.getSubAdminArea();
            String newBrgy = cleanBarangay(a.getSubLocality());
            boolean first = city == null;
            boolean cityChanged = newCity != null && !newCity.equals(city);
            boolean brgyChanged = newBrgy != null && !newBrgy.equals(barangay);
            if (newCity != null) city = newCity;
            if (newBrgy != null) barangay = newBrgy;
            if (first || !Prefs.placeVoice(this)) return; // stay quiet on the very first fix; announce only real changes
            String say = null;
            if (cityChanged) say = Lines.pick(Lines.ENTER_CITY, newCity) + (newBrgy != null ? " " + Lines.pick(Lines.ENTER_BARANGAY, newBrgy, newCity) : "");
            else if (brgyChanged) say = Lines.pick(Lines.ENTER_BARANGAY, newBrgy, city == null ? "" : city);
            if (say != null) { Speaker.get(this).say(say); Brain.notifyUi("📍 " + say); }
        } catch (Exception e) { /* no signal or lookup unavailable: try again on the next fix */ }
    }

    static String cleanBarangay(String s) {
        if (s == null) return null;
        String t = s.replaceAll("(?i)^(barangay|brgy\\.?|bgy\\.?)\\s+", "").trim();
        return t.isEmpty() ? null : t;
    }

    static String whereAmI() {
        if (city == null) return "I don't have a fix yet, KIKO. Turn on Car mode and location.";
        return barangay != null ? "Barangay " + barangay + ", " + city + "." : "You're in " + city + ".";
    }

    @Override public void onStatusChanged(String p, int s, Bundle b) {}
    @Override public void onProviderEnabled(String p) {}
    @Override public void onProviderDisabled(String p) {}
}
