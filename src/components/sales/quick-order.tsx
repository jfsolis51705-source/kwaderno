"use client";
import { useEffect, useState } from "react";
import { Cpu, Download, Loader2, Sparkles, WandSparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { formatPeso, formatQty } from "@/lib/money";
import { matchOrder, parseOrderText, type MatchedLine, type OrderItem } from "@/lib/offline-ai/parse-order";
import { llmParseOrder, loadLocalAi, localAiDownloaded, localAiSupported, resetLocalAi } from "@/lib/offline-ai/local-llm";

export interface QuickProduct {
  id: string;
  name: string;
  unit: string;
  priceCentavos: number;
}

type Smart = "checking" | "unsupported" | "off" | "downloading" | "ready" | "error";

/**
 * "Type the order": e.g. "2 coke, isang lucky me at 3 yosi" → cart lines. Works with no internet:
 * rules + on-phone catalog always; the optional on-device model (smart mode) for messier orders.
 */
export function QuickOrder<P extends QuickProduct>({ products, onAdd }: { products: P[]; onAdd: (lines: { product: P; qty: number }[]) => void }) {
  const [text, setText] = useState("");
  const [lines, setLines] = useState<MatchedLine<P>[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [smart, setSmart] = useState<Smart>("checking");
  const [progress, setProgress] = useState(0);
  const [usedSmart, setUsedSmart] = useState(false);

  useEffect(() => {
    let live = true;
    void localAiSupported().then((ok) => live && setSmart(!ok ? "unsupported" : localAiDownloaded() ? "ready" : "off"));
    return () => { live = false; };
  }, []);

  async function download() {
    setSmart("downloading");
    setProgress(0);
    try {
      await loadLocalAi((p) => setProgress(p.progress));
      setSmart("ready");
    } catch {
      resetLocalAi();
      setSmart("error");
    }
  }

  async function read() {
    const t = text.trim();
    if (!t) return;
    setBusy(true);
    let items: OrderItem[] | null = null;
    if (smart === "ready") items = await llmParseOrder(t, products.map((p) => p.name));
    setUsedSmart(!!items);
    items ??= parseOrderText(t);
    setLines(matchOrder(items, products));
    setBusy(false);
  }

  const ready = (lines ?? []).filter((l) => l.product && l.qty > 0);
  const missing = (lines ?? []).filter((l) => !l.product);

  function addAll() {
    onAdd(ready.map((l) => ({ product: l.product!, qty: l.qty })));
    setLines(null);
    setText("");
  }

  return (
    <div className="bg-card space-y-3 rounded-xl border p-3">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void read(); }}>
        <div className="relative flex-1">
          <WandSparkles className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type the order: 2 coke, isang lucky me, 3 yosi" aria-label="Type the order" className="pl-9" enterKeyHint="go" />
        </div>
        <Button type="submit" className="h-11" disabled={busy || !text.trim()}>{busy ? <Loader2 className="animate-spin" /> : "Read"}</Button>
      </form>

      {lines && (
        <div className="space-y-2">
          {lines.length === 0 && <p className="text-muted-foreground text-sm">No items found in that text.</p>}
          <ul className="divide-y rounded-lg border">
            {lines.map((l, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 p-2 text-sm">
                <Input
                  value={String(l.qty)}
                  inputMode="decimal"
                  aria-label={`Quantity for ${l.phrase}`}
                  className="num h-9 w-16 text-center"
                  onChange={(e) => setLines((ls) => ls!.map((x, j) => (j === i ? { ...x, qty: Number(e.target.value) || 0 } : x)))}
                />
                <span className="text-muted-foreground">×</span>
                {l.product ? (
                  l.options.length > 1 ? (
                    <div className="min-w-0 flex-1"><NativeSelect
                      aria-label={`Product for ${l.phrase}`}
                      className="h-9"
                      value={l.product.id}
                      onChange={(e) => setLines((ls) => ls!.map((x, j) => (j === i ? { ...x, product: x.options.find((o) => o.product.id === e.target.value)?.product ?? x.product } : x)))}
                    >
                      {l.options.map((o) => <option key={o.product.id} value={o.product.id}>{o.product.name}</option>)}
                    </NativeSelect></div>
                  ) : (
                    <span className="min-w-0 flex-1 truncate font-medium">{l.product.name}</span>
                  )
                ) : (
                  <span className="text-destructive min-w-0 flex-1 truncate">“{l.phrase}” — not in your products</span>
                )}
                {l.product && <span className="num text-muted-foreground">{formatPeso(Math.round(l.qty * l.product.priceCentavos))}</span>}
                <Button type="button" size="icon" variant="ghost" className="size-8" aria-label={`Remove ${l.phrase}`} onClick={() => setLines((ls) => ls!.filter((_, j) => j !== i))}><X /></Button>
              </li>
            ))}
          </ul>
          {missing.length > 0 && <p className="text-muted-foreground text-xs">Items not found are skipped. Search or scan them instead.</p>}
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground text-xs">{usedSmart ? "Read by on-phone AI" : "Read on this phone"} · {ready.length} item(s), {formatQty(ready.reduce((s, l) => s + l.qty, 0))} pcs</span>
            <Button type="button" disabled={!ready.length} onClick={addAll}>Add to sale</Button>
          </div>
        </div>
      )}

      <SmartModeBar smart={smart} progress={progress} onDownload={download} />
    </div>
  );
}

function SmartModeBar({ smart, progress, onDownload }: { smart: Smart; progress: number; onDownload: () => void }) {
  if (smart === "checking" || smart === "unsupported") return null; // rules still work on every phone
  if (smart === "ready")
    return <p className="text-muted-foreground flex items-center gap-1.5 text-xs"><Sparkles className="text-primary size-3.5" /> Smart mode on: the AI runs on this phone, even with no internet.</p>;
  if (smart === "downloading")
    return (
      <div className="space-y-1" aria-live="polite">
        <div className="bg-muted h-1.5 overflow-hidden rounded-full"><div className="bg-primary h-full transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
        <p className="text-muted-foreground text-xs">Downloading on-phone AI… {Math.round(progress * 100)}% (one time, about 1 GB). Keep this page open.</p>
      </div>
    );
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
        <Cpu className="size-3.5" /> {smart === "error" ? "Download failed. Try again on Wi-Fi." : "Optional: smart mode reads messier orders. One-time ~1 GB download on Wi-Fi, then works offline."}
      </p>
      <Button type="button" size="sm" variant="outline" onClick={onDownload}><Download /> {smart === "error" ? "Retry" : "Turn on"}</Button>
    </div>
  );
}
