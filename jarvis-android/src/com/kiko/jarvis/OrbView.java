package com.kiko.jarvis;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.View;

/** The gold J.A.R.V.I.S. orb: slow rings when idle, faster and brighter while he speaks or listens. */
final class OrbView extends View {
    private final Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG), glow = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();
    private float spin; boolean active;

    OrbView(Context c) {
        super(c);
        ring.setStyle(Paint.Style.STROKE);
        setLayerType(LAYER_TYPE_HARDWARE, null);
    }

    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight(), cx = w / 2, cy = h / 2, rad = Math.min(w, h) * 0.38f;
        float pulse = active ? 1f + 0.05f * (float) Math.sin(spin / 6) : 1f;
        glow.setShader(new RadialGradient(cx, cy, rad * 1.3f, new int[] { 0x88ffcf70, 0x33f5a623, 0x00000000 }, new float[] { 0f, 0.55f, 1f }, Shader.TileMode.CLAMP));
        c.drawCircle(cx, cy, rad * 1.3f * pulse, glow);
        for (int i = 0; i < 7; i++) {
            c.save();
            c.rotate(spin * (i % 2 == 0 ? 1 : -1) * (0.6f + i * 0.15f) + i * 26, cx, cy);
            float squash = 0.25f + 0.11f * i;
            r.set(cx - rad * pulse, cy - rad * squash * pulse, cx + rad * pulse, cy + rad * squash * pulse);
            ring.setStrokeWidth(active ? 3.2f : 2.2f);
            ring.setColor(i % 3 == 0 ? 0xffffe2a0 : 0xccf5a623);
            c.drawOval(r, ring);
            c.restore();
        }
        ring.setColor(0xfff5a623); ring.setStrokeWidth(3f);
        c.drawCircle(cx, cy, rad * pulse, ring);
        spin += active ? 3.2f : 0.7f;
        postInvalidateOnAnimation();
    }
}
