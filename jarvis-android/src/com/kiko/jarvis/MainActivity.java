package com.kiko.jarvis;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.speech.tts.Voice;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;

/** JARVIS's main screen on the phone: the orb, the conversation, quick buttons and settings. */
public class MainActivity extends Activity {
    static final int GOLD = 0xfff5a623, DIM = 0xff8a9bb0, PANEL = 0xff0c1520;
    OrbView orb; TextView status, log, setupBanner; ScrollView logScroll; Button handsBtn, carBtn; EditText input;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout root = col(); root.setPadding(dp(14), dp(12), dp(14), dp(10)); root.setBackgroundColor(0xff05080d);

        LinearLayout head = row();
        TextView title = text("J.A.R.V.I.S.", 22, GOLD); title.setTypeface(Typeface.MONOSPACE, Typeface.BOLD); title.setLetterSpacing(0.15f);
        status = text("● ONLINE", 12, 0xff5fd38d); status.setPadding(dp(10), 0, 0, 0);
        head.addView(title); head.addView(status);
        Button gear = button("⚙", v -> settings()); head.addView(spacer()); head.addView(gear);
        root.addView(head);

        setupBanner = text("", 13, Color.WHITE);
        setupBanner.setBackground(box(0xff3a2a08, GOLD)); setupBanner.setPadding(dp(12), dp(10), dp(12), dp(10));
        setupBanner.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));
        root.addView(setupBanner, lp(-1, -2, 0, dp(8)));

        orb = new OrbView(this); orb.setOnClickListener(v -> talk());
        root.addView(orb, new LinearLayout.LayoutParams(-1, dp(190)));
        TextView hint = text("Tap the orb to talk · say \"read my messages\", \"reply to Ana saying on my way\", \"navigate to SM North\"", 11, DIM);
        hint.setGravity(Gravity.CENTER); root.addView(hint);

        log = text("", 15, 0xffe8eef5); log.setLineSpacing(dp(3), 1f);
        logScroll = new ScrollView(this); logScroll.addView(log); logScroll.setBackground(box(PANEL, 0xff1d2d3d));
        logScroll.setPadding(dp(12), dp(10), dp(12), dp(10));
        root.addView(logScroll, lp(-1, 0, 1f, dp(8)));

        LinearLayout chips = row();
        chips.addView(button("📩 Messages", v -> run("read my messages")));
        chips.addView(button("✉ Emails", v -> run("read my emails")));
        chips.addView(button("🔔 Alerts", v -> run("read my notifications")));
        handsBtn = button("", v -> toggleHandsFree()); chips.addView(handsBtn);
        carBtn = button("", v -> toggleCar());
        chips.addView(carBtn);
        chips.addView(button("🚦 Traffic", v -> run("how's traffic")));
        chips.addView(button("📍 Where am I", v -> run("where am i")));
        chips.addView(button("🔇 Stop", v -> Speaker.get(this).stop()));
        HorizontalScrollView hs = new HorizontalScrollView(this); hs.addView(chips); hs.setHorizontalScrollBarEnabled(false);
        root.addView(hs, lp(-1, -2, 0, dp(6)));

        LinearLayout bar = row();
        input = new EditText(this); input.setHint("Command J.A.R.V.I.S."); input.setHintTextColor(DIM); input.setTextColor(Color.WHITE);
        input.setSingleLine(true); input.setImeOptions(EditorInfo.IME_ACTION_SEND); input.setBackground(box(PANEL, 0xff1d2d3d));
        input.setPadding(dp(12), dp(10), dp(12), dp(10));
        input.setOnEditorActionListener((v, a, e) -> { send(); return true; });
        bar.addView(input, new LinearLayout.LayoutParams(0, -2, 1f));
        bar.addView(button("🎙", v -> talk())); bar.addView(button("➤", v -> send()));
        root.addView(bar, lp(-1, -2, 0, dp(6)));
        setContentView(root);

        Speaker.get(this).listener = on -> { orb.active = on; status.setText(on ? "● SPEAKING" : "● ONLINE"); };
        Brain.ui = this::line;
        CarChat.ensureChannel(this);
        askPermissions();
        if (b == null) { String g = Lines.greeting(); line("JARVIS: " + g); Speaker.get(this).say(g); }
        if (Prefs.handsFree(this) && !HandsFreeService.running && has(Manifest.permission.RECORD_AUDIO)) HandsFreeService.start(this);
        if (Prefs.carMode(this) && !DriveService.running) DriveService.start(this);
        if (Intent.ACTION_ASSIST.equals(getIntent().getAction())) talk();
    }

    void toggleCar() {
        boolean on = !Prefs.carMode(this);
        Prefs.put(this, "carMode", on);
        if (on) {
            if (!has(Manifest.permission.ACCESS_FINE_LOCATION)) requestPermissions(new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, 2);
            else DriveService.start(this);
            Speaker.get(this).say("Car mode on. Alerts go to the car screen, and I'll call out each city and barangay. Eyes on the road, KIKO.");
        } else { DriveService.stop(this); Speaker.get(this).say("Car mode off."); }
        refresh();
    }

    @Override public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        super.onRequestPermissionsResult(req, perms, res);
        if (req == 2 && has(Manifest.permission.ACCESS_FINE_LOCATION) && Prefs.carMode(this)) DriveService.start(this);
    }

    @Override protected void onResume() { super.onResume(); refresh(); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (Intent.ACTION_ASSIST.equals(i.getAction())) talk(); }
    @Override protected void onDestroy() { if (Brain.ui != null) Brain.ui = null; Speaker.get(this).listener = null; super.onDestroy(); }

    void refresh() {
        boolean access = notificationAccess();
        setupBanner.setVisibility(access ? View.GONE : View.VISIBLE);
        setupBanner.setText("⚠ Tap here and turn on Notification access for J.A.R.V.I.S. so I can read your messages, emails and alerts.");
        handsBtn.setText(Prefs.handsFree(this) ? "👂 Hands-free ON" : "👂 Hands-free");
        carBtn.setText(Prefs.carMode(this) ? "🚗 Car mode ON" : "🚗 Car mode");
    }

    boolean notificationAccess() {
        String flat = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
        return flat != null && flat.contains(new ComponentName(this, JarvisListener.class).flattenToString());
    }

    void askPermissions() {
        List<String> need = new ArrayList<>();
        if (!has(Manifest.permission.RECORD_AUDIO)) need.add(Manifest.permission.RECORD_AUDIO);
        if (Build.VERSION.SDK_INT >= 33 && !has("android.permission.POST_NOTIFICATIONS")) need.add("android.permission.POST_NOTIFICATIONS");
        if (!need.isEmpty()) requestPermissions(need.toArray(new String[0]), 1);
    }
    boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    void toggleHandsFree() {
        if (HandsFreeService.running || Prefs.handsFree(this)) { HandsFreeService.stop(this); }
        else if (!has(Manifest.permission.RECORD_AUDIO)) { askPermissions(); return; }
        else { HandsFreeService.start(this); Speaker.get(this).say("Hands-free on. Just say, Hey Jarvis."); }
        refresh();
    }

    void talk() {
        if (HandsFreeService.running) { line("(Hands-free is on: just say \"Hey JARVIS\".)"); return; }
        Speaker.get(this).stop();
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-PH").putExtra(RecognizerIntent.EXTRA_PROMPT, "Yes, KIKO?");
        try { startActivityForResult(i, 7); orb.active = true; } catch (Exception e) { line("JARVIS: This phone has no voice typing. Install the Google app, KIKO."); }
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data); orb.active = false;
        if (req != 7 || res != RESULT_OK || data == null) return;
        ArrayList<String> r = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if (r != null && !r.isEmpty()) run(r.get(0));
    }

    void send() { String t = input.getText().toString().trim(); if (t.isEmpty()) return; input.setText(""); run(t); }

    void run(String said) {
        line("KIKO: " + said); status.setText("● THINKING"); orb.active = true;
        new Thread(() -> Brain.handle(getApplicationContext(), said, Brain.Where.PHONE, answer -> runOnUiThread(() -> {
            orb.active = false; status.setText("● ONLINE"); Speaker.get(this).say(answer);
        }))).start();
    }

    void line(String s) {
        if (s == null || s.trim().isEmpty() || s.equals("JARVIS: ")) return;
        log.append((log.length() > 0 ? "\n\n" : "") + s);
        logScroll.post(() -> logScroll.fullScroll(View.FOCUS_DOWN));
    }

    void settings() {
        LinearLayout f = col(); f.setPadding(dp(20), dp(10), dp(20), 0);
        f.addView(text("Claude API key (stays on this phone only)", 13, DIM));
        EditText key = new EditText(this); key.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        key.setText(Prefs.apiKey(this)); key.setHint("sk-ant-…"); f.addView(key);
        f.addView(text("Model", 13, DIM));
        EditText model = new EditText(this); model.setText(Prefs.model(this)); model.setSingleLine(true); f.addView(model);
        CheckBox ann = new CheckBox(this); ann.setText("Tell me out loud when a message or email arrives"); ann.setChecked(Prefs.announce(this)); f.addView(ann);
        CheckBox nav = new CheckBox(this); nav.setText("Read Waze / Google Maps turns in JARVIS's voice (mute the Waze voice)"); nav.setChecked(Prefs.navVoice(this)); f.addView(nav);
        CheckBox place = new CheckBox(this); place.setText("Car mode: announce each new city and barangay"); place.setChecked(Prefs.placeVoice(this)); f.addView(place);
        Button voice = new Button(this); voice.setText("Voice: " + shortName(Speaker.get(this).currentVoice()) + " (tap to try the next)");
        voice.setOnClickListener(v -> {
            List<Voice> vs = Speaker.get(this).britishVoices(); if (vs.isEmpty()) return;
            String cur = Speaker.get(this).currentVoice(); int idx = 0;
            for (int i = 0; i < vs.size(); i++) if (vs.get(i).getName().equals(cur)) idx = (i + 1) % vs.size();
            String next = vs.get(idx).getName(); Prefs.put(this, "voiceName", next); Speaker.get(this).applyVoice(next);
            voice.setText("Voice: " + shortName(next) + " (tap to try the next)");
            Speaker.get(this).stop(); Speaker.get(this).say(Lines.pick(Lines.WAKE));
        });
        f.addView(voice);
        Button access = new Button(this); access.setText("Notification access settings");
        access.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))); f.addView(access);
        ScrollView sv = new ScrollView(this); sv.addView(f);
        new AlertDialog.Builder(this).setTitle("J.A.R.V.I.S. settings").setView(sv)
            .setPositiveButton("Save", (d, w) -> {
                Prefs.put(this, "apiKey", key.getText().toString().trim());
                Prefs.put(this, "model", model.getText().toString().trim());
                Prefs.put(this, "announce", ann.isChecked());
                Prefs.put(this, "navVoice", nav.isChecked());
                Prefs.put(this, "placeVoice", place.isChecked());
                Speaker.get(this).say(Lines.pick(Lines.ACK));
            }).setNegativeButton("Cancel", null).show();
    }
    static String shortName(String n) { return n == null || n.isEmpty() ? "default" : n.replace("-x-", " ").replace("-local", "").replace("-network", " (online)"); }

    // --- small view helpers ---
    int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    LinearLayout col() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l; }
    LinearLayout row() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.HORIZONTAL); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    View spacer() { View v = new View(this); v.setLayoutParams(new LinearLayout.LayoutParams(0, 1, 1f)); return v; }
    TextView text(String s, int sp, int color) { TextView t = new TextView(this); t.setText(s); t.setTextSize(sp); t.setTextColor(color); return t; }
    GradientDrawable box(int fill, int stroke) { GradientDrawable g = new GradientDrawable(); g.setColor(fill); g.setStroke(dp(1), stroke); g.setCornerRadius(dp(14)); return g; }
    Button button(String s, View.OnClickListener l) {
        Button b = new Button(this); b.setText(s); b.setAllCaps(false); b.setTextColor(GOLD); b.setTextSize(13);
        b.setBackground(box(PANEL, 0xff3a4a5a)); b.setPadding(dp(12), 0, dp(12), 0); b.setOnClickListener(l);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-2, dp(42)); p.setMargins(dp(3), 0, dp(3), 0); b.setLayoutParams(p);
        return b;
    }
    LinearLayout.LayoutParams lp(int w, int h, float weight, int top) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w, h, weight); p.topMargin = top; return p; }
}
