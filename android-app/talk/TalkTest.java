package com.kelson.store;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/** Runs Live talk's engine on a computer with the real model. Usage: TalkTest <model.litertlm> <cache dir> <hear.txt> <reply.txt> <wav>… */
public class TalkTest {
    static String read(String f) throws Exception { return new String(Files.readAllBytes(new File(f).toPath()), StandardCharsets.UTF_8); }
    public static void main(String[] a) throws Exception {
        long t0 = System.nanoTime(); final TalkEngine e = new TalkEngine(a[0], a[1], false, 4); System.out.printf("load %.1f s%n", (System.nanoTime() - t0) / 1e9);
        String hear = "You write down what a store owner says.", ask = read(a[2]), sys = read(a[3]);
        for (int i = 4; i < a.length; i++) { e.warm(hear, 0); e.warm(sys, 0.4);
            final long t = System.nanoTime(); final double[] first = { 0 };
            String h = e.run(hear, ask, Files.readAllBytes(new File(a[i]).toPath()), 80, 0, s -> true); double th = (System.nanoTime() - t) / 1e9;
            String r = e.run(sys, "The owner said: " + h + "\nAnswer the owner.", null, 110, 0.4, s -> { if (first[0] == 0 && s.matches("(?s)\\[[^\\]]*\\].{12,}[.,?!].*")) first[0] = (System.nanoTime() - t) / 1e9; return true; });
            System.out.printf("%s heard %.2f s, first words ready %.2f s, all %.2f s | %s => %s%n", new File(a[i]).getName(), th, first[0], (System.nanoTime() - t) / 1e9, h, r.replace("\n", " / ")); }
        // stop in the middle of an answer, then answer again
        final long t = System.nanoTime(); new Thread(() -> { try { Thread.sleep(2500); } catch (Exception x) { } e.stop(); }).start();
        String cut = e.run(sys, "Tell me a very long story about a store. At least 300 words.", null, 400, 0.4, s -> true);
        System.out.printf("stopped after %.2f s with %d letters%n", (System.nanoTime() - t) / 1e9, cut.length());
        System.out.println("after a stop: " + e.run(sys, "The owner said: Which items are low? STORE FACTS: Low stock: coffee.", null, 60, 0.4, s -> true));
        e.close(); System.out.println("OK");
    }
}
