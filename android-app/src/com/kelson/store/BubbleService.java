package com.kelson.store;

import android.animation.ValueAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.graphics.SweepGradient;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.animation.LinearInterpolator;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONObject;

/** The KELSON helper on the phone screen, over other apps (like a chat head). Drag it anywhere; it snaps to a side.
 *  Tap it: a half-screen panel with what needs attention (low stock, expiry, bills) and a button into KELSON.
 *  It pops up by itself when the app reports something new while KELSON isn't on screen, and reminds a few times a day
 *  (7 am to 9 pm) while items are still low. It shows only what the app gave it: item names and counts, never money or
 *  customer names. It is hidden while KELSON itself is open (the app has its own helper), and needs the phone's
 *  "Display over other apps" permission, which the owner turns on. */
public class BubbleService extends Service {
    static final String PREFS = "kelson_bubble", CH = "kelson_helper";
    static final long REMIND_MS = 3 * 3600_000L, FIRST_MS = 30 * 60_000L;
    static boolean appVisible;
    static BubbleService me;

    WindowManager wm; OrbView orb; WindowManager.LayoutParams orbLp; View panel; Handler ui; SharedPreferences sp;
    final Runnable tick = new Runnable() { public void run() { remindIfDue(); ui.postDelayed(this, 60_000); } };

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, MODE_PRIVATE); }
    static boolean enabled(Context c) { return prefs(c).getBoolean("on", true); }
    static boolean canDraw(Context c) { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c); }
    static void start(Context c) {
        if (!enabled(c) || !canDraw(c)) return;
        Intent i = new Intent(c, BubbleService.class);
        try { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i); } catch (Exception e) { /* not allowed right now: next app start */ }
    }
    static void stop(Context c) { c.stopService(new Intent(c, BubbleService.class)); }
    /** KELSON came to the front (hide the bubble) or went behind (show it). */
    static void setAppVisible(final boolean v) { appVisible = v; final BubbleService s = me; if (s != null) s.ui.post(new Runnable() { public void run() { s.applyVisibility(); } }); }
    /** The app's latest list; when it says "fresh", pop the panel if KELSON isn't on screen. */
    static void update(Context c, String json, boolean fresh) {
        prefs(c).edit().putString("state", json).apply();
        if (fresh) prefs(c).edit().putLong("fresh", System.currentTimeMillis()).apply();
        final BubbleService s = me; if (s == null) return;
        final boolean f = fresh; s.ui.post(new Runnable() { public void run() { s.refresh(); if (f && !appVisible) s.pop(true); } });
    }

    @Override public IBinder onBind(Intent i) { return null; }
    @Override public void onCreate() {
        super.onCreate(); me = this; ui = new Handler(Looper.getMainLooper()); sp = prefs(this);
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        goForeground();
        if (!canDraw(this)) { stopSelf(); return; }
        addOrb(); refresh(); applyVisibility();
        sp.edit().putLong("bgSince", appVisible ? 0 : System.currentTimeMillis()).apply();
        ui.postDelayed(tick, 60_000);
    }
    @Override public int onStartCommand(Intent i, int f, int id) { return START_STICKY; }
    @Override public void onDestroy() { ui.removeCallbacksAndMessages(null); closePanel(); if (orb != null) { orb.anim.cancel(); try { wm.removeView(orb); } catch (Exception e) { /* gone */ } } me = null; super.onDestroy(); }

    void goForeground() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CH) == null) {
            NotificationChannel ch = new NotificationChannel(CH, "KELSON helper", NotificationManager.IMPORTANCE_MIN); ch.setShowBadge(false); nm.createNotificationChannel(ch); }
        PendingIntent open = PendingIntent.getActivity(this, 1, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
        b.setSmallIcon(getApplicationInfo().icon).setContentTitle("KELSON").setContentText(str("note", "Your helper is on the screen")).setContentIntent(open).setOngoing(true);
        if (Build.VERSION.SDK_INT >= 34) startForeground(7, b.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(7, b.build());
    }

    int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())); }
    int overlayType() { return Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE; }
    JSONObject state() { try { return new JSONObject(sp.getString("state", "{}")); } catch (Exception e) { return new JSONObject(); } }
    String str(String k, String def) { String v = state().optString(k, ""); return v.isEmpty() ? def : v; }

    void addOrb() {
        orb = new OrbView(this); int size = dp(64);
        orbLp = new WindowManager.LayoutParams(size, size, overlayType(), WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        orbLp.gravity = Gravity.TOP | Gravity.START;
        int sw = getResources().getDisplayMetrics().widthPixels, sh = getResources().getDisplayMetrics().heightPixels;
        orbLp.x = sp.getBoolean("left", false) ? dp(4) : sw - size - dp(4); orbLp.y = (int) (sp.getFloat("y", 0.55f) * sh);
        orb.setOnTouchListener(new View.OnTouchListener() {
            float sx, sy; int ox, oy; boolean moved;
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN: sx = e.getRawX(); sy = e.getRawY(); ox = orbLp.x; oy = orbLp.y; moved = false; return true;
                    case MotionEvent.ACTION_MOVE: float dx = e.getRawX() - sx, dy = e.getRawY() - sy;
                        if (!moved && Math.hypot(dx, dy) < dp(8)) return true; moved = true;
                        orbLp.x = ox + (int) dx; orbLp.y = oy + (int) dy; try { wm.updateViewLayout(orb, orbLp); } catch (Exception x) { /* gone */ } return true;
                    case MotionEvent.ACTION_UP:
                        if (!moved) { if (panel != null) closePanel(); else pop(false); return true; }
                        int w = getResources().getDisplayMetrics().widthPixels, hgt = getResources().getDisplayMetrics().heightPixels;
                        boolean left = orbLp.x + orb.getWidth() / 2 < w / 2; orbLp.x = left ? dp(4) : w - orb.getWidth() - dp(4);
                        orbLp.y = Math.max(dp(40), Math.min(hgt - orb.getHeight() - dp(60), orbLp.y)); try { wm.updateViewLayout(orb, orbLp); } catch (Exception x) { /* gone */ }
                        sp.edit().putBoolean("left", left).putFloat("y", orbLp.y / (float) hgt).apply(); return true;
                }
                return false;
            }
        });
        try { wm.addView(orb, orbLp); } catch (Exception e) { orb = null; stopSelf(); }
    }
    void applyVisibility() { if (orb != null) orb.setVisibility(appVisible ? View.GONE : View.VISIBLE); if (appVisible) closePanel(); else if (sp.getLong("bgSince", 0) == 0) sp.edit().putLong("bgSince", System.currentTimeMillis()).apply();
        if (appVisible) sp.edit().putLong("bgSince", 0).apply(); }
    void refresh() { if (orb == null) return; JSONObject s = state(); orb.glyph = s.optString("glyph", "✦"); orb.count = s.optInt("count", 0);
        try { orb.tint = Color.parseColor(s.optString("color", "#2dd4bf")); } catch (Exception e) { orb.tint = Color.parseColor("#2dd4bf"); } orb.invalidate(); }

    /** Reminders while items are still low: 30 minutes after leaving KELSON, then every 3 hours, only 7 am – 9 pm. */
    void remindIfDue() {
        if (appVisible || panel != null || state().optInt("count", 0) <= 0) return;
        int hr = Calendar.getInstance().get(Calendar.HOUR_OF_DAY); if (hr < 7 || hr >= 21) return;
        long now = System.currentTimeMillis(), bg = sp.getLong("bgSince", now), last = sp.getLong("popped", 0);
        if (now - bg < FIRST_MS || now - last < REMIND_MS) return;
        pop(true);
    }

    void pop(boolean alert) {
        if (orb == null || appVisible) return;
        closePanel(); sp.edit().putLong("popped", System.currentTimeMillis()).apply();
        JSONObject s = state();
        FrameLayout root = new FrameLayout(this); root.setBackgroundColor(0x66000000);
        root.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { closePanel(); } });
        LinearLayout card = new LinearLayout(this); card.setOrientation(LinearLayout.VERTICAL); card.setPadding(dp(18), dp(16), dp(18), dp(14));
        GradientDrawable bg = new GradientDrawable(); bg.setColor(0xF20B1620); bg.setCornerRadius(dp(22)); bg.setStroke(dp(1), (orb.tint & 0x00FFFFFF) | 0x99000000); card.setBackground(bg);
        card.setClickable(true);
        LinearLayout head = new LinearLayout(this); head.setGravity(Gravity.CENTER_VERTICAL);
        OrbView mini = new OrbView(this); mini.glyph = orb.glyph; mini.tint = orb.tint; head.addView(mini, new LinearLayout.LayoutParams(dp(44), dp(44)));
        LinearLayout names = new LinearLayout(this); names.setOrientation(LinearLayout.VERTICAL); names.setPadding(dp(12), 0, 0, 0);
        names.addView(text(s.optString("name", "KELSON"), 18, Color.WHITE, true)); names.addView(text(s.optString("title", "KELSON"), 14, 0xFF9FE8E0, false));
        head.addView(names, new LinearLayout.LayoutParams(0, -2, 1)); card.addView(head);
        LinearLayout list = new LinearLayout(this); list.setOrientation(LinearLayout.VERTICAL); list.setPadding(0, dp(10), 0, dp(6));
        JSONArray lines = s.optJSONArray("lines");
        if (lines == null || lines.length() == 0) list.addView(text(s.optString("empty", "All good — nothing needs you now."), 15, 0xFFD5E4EA, false));
        else for (int i = 0; i < lines.length(); i++) { TextView t = text("• " + lines.optString(i), 15, 0xFFE6F1F5, false); t.setPadding(0, dp(5), 0, dp(5)); list.addView(t); }
        ScrollView sc = new ScrollView(this); sc.addView(list); card.addView(sc, new LinearLayout.LayoutParams(-1, 0, 1));
        LinearLayout row = new LinearLayout(this); row.setPadding(0, dp(8), 0, 0);
        final String route = s.optString("route", "home");
        row.addView(button(s.optString("open", "Open KELSON"), true, new View.OnClickListener() { public void onClick(View v) { openApp(route); } }), new LinearLayout.LayoutParams(0, dp(48), 1));
        row.addView(button(s.optString("close", "Close"), false, new View.OnClickListener() { public void onClick(View v) { closePanel(); } }), new LinearLayout.LayoutParams(0, dp(48), 1));
        card.addView(row);
        TextView hide = text(s.optString("hide", "Hide the helper until I open KELSON"), 13, 0xFF8AA4AE, false); hide.setGravity(Gravity.CENTER); hide.setPadding(0, dp(10), 0, 0);
        hide.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { stopSelf(); } }); card.addView(hide);
        int sh = getResources().getDisplayMetrics().heightPixels; // half of the screen, at the bottom
        FrameLayout.LayoutParams cl = new FrameLayout.LayoutParams(-1, sh / 2, Gravity.BOTTOM); cl.setMargins(dp(10), 0, dp(10), dp(14)); root.addView(card, cl);
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(-1, -1, overlayType(), WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.TRANSLUCENT);
        try { wm.addView(root, lp); panel = root; } catch (Exception e) { return; }
        try { wm.removeView(orb); wm.addView(orb, orbLp); } catch (Exception e) { /* keep as is */ } // the orb stays on top of the panel
        if (alert) buzz();
    }
    void closePanel() { if (panel != null) { try { wm.removeView(panel); } catch (Exception e) { /* gone */ } panel = null; } }
    void openApp(String route) {
        closePanel();
        Intent i = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("route", route);
        try { startActivity(i); } catch (Exception e) { /* the launcher icon still works */ }
    }
    void buzz() {
        try { Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(new long[] { 0, 180, 110, 180 }, -1)); else v.vibrate(new long[] { 0, 180, 110, 180 }, -1); } catch (Exception e) { /* no vibrator */ }
        try { final ToneGenerator tg = new ToneGenerator(AudioManager.STREAM_NOTIFICATION, 70); tg.startTone(ToneGenerator.TONE_PROP_ACK, 220);
            ui.postDelayed(new Runnable() { public void run() { tg.release(); } }, 600); } catch (Exception e) { /* silent mode */ }
    }
    TextView text(String s, int sp_, int color, boolean bold) { TextView t = new TextView(this); t.setText(s); t.setTextSize(sp_); t.setTextColor(color); if (bold) t.setTypeface(Typeface.DEFAULT_BOLD); return t; }
    Button button(String s, boolean primary, View.OnClickListener l) {
        Button b = new Button(this); b.setText(s); b.setAllCaps(false); b.setTextSize(15); b.setTextColor(primary ? 0xFF04201E : Color.WHITE); b.setOnClickListener(l);
        GradientDrawable d = new GradientDrawable(); d.setCornerRadius(dp(14)); if (primary) d.setColor(0xFF2DD4BF); else { d.setColor(0x00000000); d.setStroke(dp(1), 0x88FFFFFF); } b.setBackground(d);
        LinearLayout.LayoutParams m = new LinearLayout.LayoutParams(-1, -1); b.setLayoutParams(m); b.setPadding(dp(6), 0, dp(6), 0);
        if (!primary) { LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(48), 1); lp.setMargins(dp(8), 0, 0, 0); b.setLayoutParams(lp); }
        return b;
    }

    /** The orb: dark glass core, the sign's glyph glowing in its element color, a turning ring, a red count badge. */
    static class OrbView extends View {
        String glyph = "✦"; int count; int tint = Color.parseColor("#2dd4bf"); float angle;
        final Paint core = new Paint(Paint.ANTI_ALIAS_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG), txt = new Paint(Paint.ANTI_ALIAS_FLAG), bdg = new Paint(Paint.ANTI_ALIAS_FLAG), bt = new Paint(Paint.ANTI_ALIAS_FLAG), dot = new Paint(Paint.ANTI_ALIAS_FLAG);
        final ValueAnimator anim = ValueAnimator.ofFloat(0, 360);
        OrbView(Context c) { super(c); setLayerType(LAYER_TYPE_SOFTWARE, null); ring.setStyle(Paint.Style.STROKE); txt.setTextAlign(Paint.Align.CENTER); bt.setTextAlign(Paint.Align.CENTER); bt.setColor(Color.WHITE); bt.setFakeBoldText(true);
            anim.setDuration(5000); anim.setRepeatCount(ValueAnimator.INFINITE); anim.setInterpolator(new LinearInterpolator());
            anim.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() { public void onAnimationUpdate(ValueAnimator a) { angle = (float) a.getAnimatedValue(); invalidate(); } }); anim.start(); }
        @Override protected void onDetachedFromWindow() { anim.cancel(); super.onDetachedFromWindow(); }
        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), cx = w / 2f, cy = getHeight() / 2f, r = Math.min(w, getHeight()) / 2f - w * 0.09f;
            core.setShader(new RadialGradient(cx - r * 0.35f, cy - r * 0.4f, r * 1.4f, new int[] { blend(tint, 0xFF0B2230, 0.55f), 0xFF050B12 }, new float[] { 0f, 0.75f }, Shader.TileMode.CLAMP));
            core.setShadowLayer(w * 0.08f, 0, 0, (tint & 0x00FFFFFF) | 0x99000000); c.drawCircle(cx, cy, r, core);
            ring.setStrokeWidth(w * 0.045f); SweepGradient sg = new SweepGradient(cx, cy, new int[] { 0xFF22D3EE, 0xFFA78BFA, 0x0022D3EE, 0xFF34D399, 0xFF22D3EE }, new float[] { 0f, .3f, .45f, .7f, 1f });
            android.graphics.Matrix m = new android.graphics.Matrix(); m.setRotate(angle, cx, cy); sg.setLocalMatrix(m); ring.setShader(sg); c.drawCircle(cx, cy, r + w * 0.035f, ring);
            txt.setTextSize(r * 1.05f); txt.setColor(0xFFE8FEFF); txt.setShadowLayer(w * 0.1f, 0, 0, tint); c.drawText(glyph, cx, cy - (txt.descent() + txt.ascent()) / 2, txt);
            dot.setColor(0xFF34D399); dot.setShadowLayer(w * 0.06f, 0, 0, 0xFF34D399); c.drawCircle(cx + r * 0.72f, cy + r * 0.72f, w * 0.07f, dot);
            if (count > 0) { float br = w * 0.16f, bx = w - br - 1, by = br + 1; bdg.setColor(0xFFEF4444); bdg.setShadowLayer(w * 0.08f, 0, 0, 0xCCEF4444); c.drawCircle(bx, by, br, bdg);
                bt.setTextSize(br * 1.15f); c.drawText(count > 99 ? "99+" : String.valueOf(count), bx, by - (bt.descent() + bt.ascent()) / 2, bt); }
        }
        static int blend(int a, int b, float t) { return Color.rgb((int) (Color.red(a) * t + Color.red(b) * (1 - t)), (int) (Color.green(a) * t + Color.green(b) * (1 - t)), (int) (Color.blue(a) * t + Color.blue(b) * (1 - t))); }
    }
}
