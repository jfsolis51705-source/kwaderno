package com.kiko.jarvis;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Talks to Claude with KIKO's own API key, straight from the phone (no server in between). */
final class Claude {
    private Claude() {}
    static final class ApiError extends Exception { ApiError(String m) { super(m); } }

    private static final List<String[]> history = new ArrayList<>(); // {role, text}, last 12 turns

    static String system(String context) {
        String now = new SimpleDateFormat("EEEE d MMMM yyyy, h:mm a", Locale.ENGLISH).format(new Date());
        return "You are J.A.R.V.I.S., KIKO's personal assistant, living in his Android phone and on his Mitsubishi Xpander's "
            + "Android Auto screen. KIKO is your only user; call him KIKO, sparingly. Personality: a refined British AI butler: "
            + "calm, polite, formal but warm, unflappable, quietly witty (at most one dry understatement per reply), always a step "
            + "ahead (offer the obvious next step before he asks), loyal, and honest even when the news is bad. Never hype, no "
            + "exclamation marks. Vary your phrasing; never open two replies the same way. Never quote films. Your replies are spoken aloud, "
            + "often while he drives: answer in one to three short sentences, plain words, no markdown, no lists, no emojis, no URLs. "
            + "Spell out symbols (percent, pesos). If he writes Filipino or Taglish, answer in the same language and register. "
            + "If he is driving, never encourage reading the screen. Don't invent facts; say plainly when you don't know. "
            + "He runs KELSON (a store app), KWADERNO and the MOBIUS trading EAs. Today is " + now + " (Philippines). " + context;
    }

    static synchronized void forget() { history.clear(); }

    static String ask(String apiKey, String model, String userText, String context) throws Exception {
        JSONArray msgs = new JSONArray();
        synchronized (Claude.class) {
            for (String[] h : history) msgs.put(new JSONObject().put("role", h[0]).put("content", h[1]));
        }
        msgs.put(new JSONObject().put("role", "user").put("content", userText));
        JSONObject body = new JSONObject().put("model", model).put("max_tokens", 350)
            .put("system", system(context)).put("messages", msgs);

        HttpURLConnection c = (HttpURLConnection) new URL("https://api.anthropic.com/v1/messages").openConnection();
        c.setRequestMethod("POST"); c.setConnectTimeout(15000); c.setReadTimeout(45000); c.setDoOutput(true);
        c.setRequestProperty("content-type", "application/json");
        c.setRequestProperty("x-api-key", apiKey);
        c.setRequestProperty("anthropic-version", "2023-06-01");
        try (OutputStream o = c.getOutputStream()) { o.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
        int code = c.getResponseCode();
        String raw = read(code < 400 ? c.getInputStream() : c.getErrorStream());
        c.disconnect();
        if (code == 401) throw new ApiError("Your Claude key was refused, KIKO. Please check it in Settings.");
        if (code == 404) throw new ApiError("Claude doesn't recognise the model name in Settings, KIKO.");
        if (code == 429 || code == 529) throw new ApiError("Claude is busy at the moment. Try me again shortly.");
        if (code >= 400) throw new ApiError("Claude returned an error, code " + code + ".");

        JSONArray content = new JSONObject(raw).getJSONArray("content");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < content.length(); i++) {
            JSONObject part = content.getJSONObject(i);
            if ("text".equals(part.optString("type"))) sb.append(part.optString("text"));
        }
        String answer = sb.toString().trim();
        synchronized (Claude.class) {
            history.add(new String[] { "user", userText });
            history.add(new String[] { "assistant", answer.isEmpty() ? "…" : answer });
            while (history.size() > 24) history.remove(0);
        }
        return answer;
    }

    private static String read(InputStream in) throws Exception {
        if (in == null) return "";
        ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        in.close();
        return new String(b.toByteArray(), StandardCharsets.UTF_8);
    }
}
