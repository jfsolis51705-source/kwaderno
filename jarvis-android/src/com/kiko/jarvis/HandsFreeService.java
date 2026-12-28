package com.kiko.jarvis;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import java.util.ArrayList;
import java.util.Locale;

/**
 * "Hey JARVIS" hands-free. A foreground service (it shows a small "JARVIS is listening" notification), so it keeps
 * listening when the screen is off or another app is open, unlike the web console. Stops with the Stop button.
 */
public class HandsFreeService extends Service {
    static final String CH = "jarvis_listen"; static final int ID = 4243; static final String STOP = "com.kiko.jarvis.STOP";
    static volatile boolean running;

    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer rec; private boolean armed; private long armedUntil; private boolean busy;

    static void start(Context c) { Prefs.put(c, "handsFree", true); c.startForegroundService(new Intent(c, HandsFreeService.class)); }
    static void stop(Context c) { Prefs.put(c, "handsFree", false); c.stopService(new Intent(c, HandsFreeService.class)); }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        if (i != null && STOP.equals(i.getAction())) { stop(this); return START_NOT_STICKY; }
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CH) == null) nm.createNotificationChannel(new NotificationChannel(CH, "Hands-free listening", NotificationManager.IMPORTANCE_LOW));
        PendingIntent stopPi = PendingIntent.getService(this, 5, new Intent(this, HandsFreeService.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent open = PendingIntent.getActivity(this, 6, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, CH).setSmallIcon(R.drawable.ic_jarvis)
            .setContentTitle("J.A.R.V.I.S. is listening").setContentText("Say \"Hey JARVIS\". Tap Stop to end.")
            .setContentIntent(open).setOngoing(true)
            .addAction(new Notification.Action.Builder(null, "Stop", stopPi).build()).build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE); else startForeground(ID, n);
        if (!running) { running = true; main.post(this::listen); Brain.notifyUi("Hands-free on. Say \"Hey JARVIS\"."); }
        return START_STICKY;
    }

    @Override public void onDestroy() {
        running = false; main.removeCallbacksAndMessages(null);
        if (rec != null) { rec.destroy(); rec = null; }
        Brain.notifyUi("Hands-free off.");
        super.onDestroy();
    }

    private void listen() {
        if (!running || busy) return;
        if (Speaker.get(this).speaking()) { main.postDelayed(this::listen, 400); return; } // never listen to himself
        if (rec == null) {
            if (!SpeechRecognizer.isRecognitionAvailable(this)) { Brain.notifyUi("This phone has no speech recogniser. Install the Google app."); stopSelf(); return; }
            rec = SpeechRecognizer.createSpeechRecognizer(this);
            rec.setRecognitionListener(new Listener());
        }
        Intent it = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-PH")
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1500L);
        try { rec.startListening(it); } catch (Exception e) { again(1000); }
    }
    private void again(long ms) { if (running) main.postDelayed(this::listen, ms); }

    /** Was "Jarvis" said? Speech engines often hear it as "jervis", "service" or "travis". */
    static int wakeAt(String t) {
        String[] forms = { "jarvis", "jervis", "jarvi", "javis", "travis", "jarbis", "garvis" };
        for (String f : forms) { int i = t.indexOf(f); if (i >= 0) return i + f.length(); }
        return -1;
    }

    private void heard(ArrayList<String> results) {
        String command = null;
        if (results != null) for (String r : results) {
            String t = r.toLowerCase(Locale.ROOT);
            int at = wakeAt(t);
            if (at >= 0) { command = t.substring(at).replaceAll("^[,.!?\\s]+", ""); break; }
            if (armed && System.currentTimeMillis() < armedUntil) { command = t; break; }
        }
        armed = false;
        if (command == null) { again(150); return; }
        if (command.isEmpty()) { // just "Hey JARVIS": answer, then take the next sentence as the command
            Speaker.get(this).say(Lines.pick(Lines.WAKE), () -> { armed = true; armedUntil = System.currentTimeMillis() + 9000; again(100); });
            return;
        }
        busy = true; final String cmd = command;
        Brain.notifyUi("KIKO: " + cmd);
        final Context app = getApplicationContext();
        new Thread(() -> Brain.handle(app, cmd, Brain.Where.HANDS_FREE, answer ->
            main.post(() -> Speaker.get(app).say(answer, () -> { busy = false; again(250); })))).start();
    }

    private final class Listener implements RecognitionListener {
        @Override public void onResults(Bundle b) { heard(b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)); }
        @Override public void onError(int e) { again(e == SpeechRecognizer.ERROR_RECOGNIZER_BUSY || e == SpeechRecognizer.ERROR_CLIENT ? 1200 : 200); }
        @Override public void onReadyForSpeech(Bundle b) {}
        @Override public void onBeginningOfSpeech() {}
        @Override public void onRmsChanged(float v) {}
        @Override public void onBufferReceived(byte[] b) {}
        @Override public void onEndOfSpeech() {}
        @Override public void onPartialResults(Bundle b) {}
        @Override public void onEvent(int t, Bundle b) {}
    }
}
