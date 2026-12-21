package com.kelson.store;

import com.google.ai.edge.litertlm.Backend;
import com.google.ai.edge.litertlm.Content;
import com.google.ai.edge.litertlm.Contents;
import com.google.ai.edge.litertlm.Conversation;
import com.google.ai.edge.litertlm.ConversationConfig;
import com.google.ai.edge.litertlm.Engine;
import com.google.ai.edge.litertlm.EngineConfig;
import com.google.ai.edge.litertlm.ExperimentalFlags;
import com.google.ai.edge.litertlm.Message;
import com.google.ai.edge.litertlm.MessageCallback;
import com.google.ai.edge.litertlm.SamplerConfig;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;

/** Live talk's fast engine: Gemma 4 E2B with Google's LiteRT-LM (Apache-2.0, pinned in android-app/talk/get.sh), on this device only.
 *  No Android classes in here, so the same code is tested on a computer (android-app/talk/TalkTest.java).
 *  Every turn is a fresh, short conversation: nothing the owner said stays in the engine. The fixed instructions are read ahead of
 *  time (warm), so a turn only has to read what is new. Thinking stays off: it would add silence before the answer. */
final class TalkEngine {
    /** gets the whole answer so far; false stops the engine */
    interface Out { boolean text(String soFar); }

    private final Engine engine;
    private final Map<String, Conversation> warm = new HashMap<>(); // one ready conversation for each fixed instruction
    private volatile Conversation now; private volatile boolean stopped;

    TalkEngine(String model, String cacheDir, boolean gpu, int threads) {
        ExperimentalFlags.INSTANCE.setEnableSpeculativeDecoding(gpu); // Gemma's draft head: faster on the graphics chip, no gain on the processor
        engine = new Engine(new EngineConfig(model, gpu ? new Backend.GPU() : new Backend.CPU(threads, null), null, new Backend.CPU(threads, null), 2048, null, cacheDir));
        engine.initialize();
    }

    private Conversation open(String system, double temp) {
        SamplerConfig s = temp <= 0 ? new SamplerConfig(1, 1.0, 1.0, 0) : new SamplerConfig(64, 0.95, temp, (int) (System.nanoTime() & 0x7fffffff));
        return engine.createConversation(new ConversationConfig(Contents.Companion.of(system), Collections.<Message>emptyList(), Collections.<com.google.ai.edge.litertlm.ToolProvider>emptyList(),
            s, false, null, Collections.<String, Object>emptyMap(), null, true));
    }
    /** read the fixed instructions now, so the next turn with them starts sooner */
    synchronized void warm(String system, double temp) { String k = temp + "|" + system; if (!warm.containsKey(k)) warm.put(k, open(system, temp)); }

    /** one turn. The written part always goes before the recording: Gemma 4 listens better that way. */
    synchronized String run(String system, String user, byte[] wav, final int max, double temp, final Out out) throws Exception {
        stopped = false;
        Conversation c = warm.remove(temp + "|" + system); if (c == null) c = open(system, temp);
        final Conversation conv = c; final StringBuilder all = new StringBuilder(); final CountDownLatch end = new CountDownLatch(1); final Throwable[] bad = new Throwable[1];
        now = conv;
        try {
            List<Content> parts = new ArrayList<>(); parts.add(new Content.Text(user)); if (wav != null) parts.add(new Content.AudioBytes(wav));
            conv.sendMessageStream(Contents.Companion.of(parts), new MessageCallback() {
                int n; boolean cut;
                @Override public void onMessage(Message m) {
                    if (cut) return;
                    for (Content p : m.getContents().getContents()) if (p instanceof Content.Text) all.append(((Content.Text) p).getText());
                    if (stopped || !out.text(all.toString()) || ++n >= max) { cut = true; conv.cancelProcess(); } }
                @Override public void onDone() { end.countDown(); }
                @Override public void onError(Throwable t) { if (!cut && !stopped) bad[0] = t; end.countDown(); }
            });
            if (stopped) conv.cancelProcess(); // stop came while the turn was starting
            end.await();
        } finally { now = null; conv.close(); }
        if (bad[0] != null) throw new Exception(bad[0]);
        return all.toString();
    }
    /** the owner started talking or said stop: end the answer now */
    void stop() { stopped = true; Conversation c = now; if (c != null) try { c.cancelProcess(); } catch (Throwable e) { /* already ended */ } }
    synchronized void close() { for (Conversation c : warm.values()) try { c.close(); } catch (Throwable e) { } warm.clear(); engine.close(); }
}
