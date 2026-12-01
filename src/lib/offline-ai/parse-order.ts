import { MIN_SUGGEST, normalise, similarity } from "@/lib/product-match";

/**
 * Offline "type the order" parser. Pure TypeScript: runs in the browser with no network and no model,
 * on any phone. Turns Taglish like "pabili po 2 coke, isang lucky me at 3 yosi" into
 * [{qty: 2, phrase: "coke"}, {qty: 1, phrase: "lucky me"}, {qty: 3, phrase: "yosi"}].
 */
export interface OrderItem {
  qty: number;
  phrase: string;
}

const WORD_QTY: Record<string, number> = {
  isa: 1, isang: 1, one: 1, a: 1, an: 1,
  dalawa: 2, dalawang: 2, two: 2,
  tatlo: 3, tatlong: 3, three: 3,
  apat: 4, four: 4,
  lima: 5, limang: 5, five: 5,
  anim: 6, six: 6,
  pito: 7, pitong: 7, seven: 7,
  walo: 8, walong: 8, eight: 8,
  siyam: 9, nine: 9,
  sampu: 10, sampung: 10, ten: 10,
  kalahati: 0.5, half: 0.5,
};

/** A bare leading number above this is more likely part of a name ("555 sardines") than a quantity. */
const MAX_BARE_QTY = 50;
const NUM = String.raw`\d+(?:[.,]\d+)?`;
const UNIT = String.raw`(?:pcs?|piraso|pirasong|pc|x)`;

const toNum = (s: string) => Number(s.replace(",", "."));

function clean(s: string) {
  return s
    .toLowerCase()
    .replace(/×/g, "x")
    .replace(/^\s*(?:pabili|bili|pakuha|kuha|order)\s+(?:nga\s+)?(?:po\s+)?(?:ng\s+)?/, "")
    .replace(/\s+(?:po|nga|lang|please|pls)\s*$/g, "")
    .replace(/^(?:ng|po)\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseSegment(raw: string): OrderItem | null {
  const s = clean(raw);
  if (!s) return null;

  // "2 coke", "2x coke", "2 pcs coke"
  let m = new RegExp(String.raw`^(${NUM})\s*${UNIT}?\s+(.+)$`).exec(s);
  if (m) {
    const qty = toNum(m[1]);
    const hasUnit = /^\d+(?:[.,]\d+)?\s*(?:pcs?|piraso|pirasong|pc|x)\b/.test(s);
    if (qty > 0 && (qty <= MAX_BARE_QTY || hasUnit)) return { qty, phrase: clean(m[2]) };
    return { qty: 1, phrase: s };
  }
  // "coke x2", "coke 2", "coke 2pcs"
  m = new RegExp(String.raw`^(.+?)\s*(?:x\s*(${NUM})|(${NUM})\s*${UNIT}?)$`).exec(s);
  if (m && !/\d$/.test(m[1])) {
    const qty = toNum(m[2] ?? m[3]);
    if (qty > 0 && qty <= MAX_BARE_QTY) return { qty, phrase: clean(m[1]) };
  }
  // "dalawang coke", "isang lucky me", "anim na itlog"
  m = /^([a-z]+)(?:\s+na)?\s+(.+)$/.exec(s);
  if (m && WORD_QTY[m[1]] != null) return { qty: WORD_QTY[m[1]], phrase: clean(m[2]) };

  return { qty: 1, phrase: s };
}

export function parseOrderText(text: string): OrderItem[] {
  return clean(text)
    .split(/[,;\n+&]|\s+(?:at|and|tsaka|saka|tapos)\s+/)
    .map(parseSegment)
    .filter((i): i is OrderItem => !!i && i.phrase.length > 0);
}

/**
 * Words customers actually say → words found on product names. Matching tries the phrase as typed AND
 * with these swapped in, so "yosi" finds "Marlboro Red (stick)" and "itlog" finds "Egg, large".
 */
const ALIASES: Record<string, string[]> = {
  coke: ["coca cola"], softdrinks: ["coca cola", "pepsi", "royal", "sprite"], soft: ["coca cola"],
  yosi: ["stick", "cigarette", "sigarilyo", "marlboro", "fortune", "winston", "hope"], sigarilyo: ["stick", "cigarette"],
  itlog: ["egg"], egg: ["itlog"], bigas: ["rice"], rice: ["bigas"], kape: ["coffee", "kopiko", "nescafe", "great taste"],
  tinapay: ["bread", "pandesal"], asukal: ["sugar"], mantika: ["oil", "cooking oil"], gatas: ["milk", "bear brand", "alaska"],
  sabon: ["soap", "safeguard"], toyo: ["soy sauce"], suka: ["vinegar"], sardinas: ["sardines"], sardines: ["sardinas"],
  pancit: ["pancit canton", "lucky me"], noodles: ["pancit canton", "lucky me", "nissin"], shampoo: ["sachet"],
  tubig: ["water", "mineral"], yelo: ["ice"], kandila: ["candle"], posporo: ["matches"], load: ["load"],
};

const toks = (s: string) => normalise(s).split(" ").filter(Boolean);

/** Every word the customer said appears in the product name (whole word, or the start of a word ≥ 3 letters). */
function containScore(phrase: string, name: string) {
  const pt = toks(phrase);
  const nt = toks(name);
  if (!pt.length || !nt.length) return 0;
  const all = pt.every((t) => nt.some((n) => n === t || (t.length >= 3 && n.startsWith(t))));
  return all ? 0.7 + 0.3 * Math.min(1, pt.length / nt.length) : 0;
}

function variants(phrase: string) {
  const t = toks(phrase);
  const out = new Set([t.join(" ")]);
  t.forEach((w, i) => {
    for (const a of ALIASES[w] ?? []) out.add([...t.slice(0, i), a, ...t.slice(i + 1)].join(" "));
  });
  return [...out].filter(Boolean);
}

export function scoreProduct(phrase: string, name: string) {
  let best = 0;
  for (const v of variants(phrase)) best = Math.max(best, similarity(v, name), containScore(v, name));
  return Math.round(best * 1000) / 1000;
}

/** Top candidates for one phrase. Ties keep catalog order (the Sell page lists best sellers first). */
export function rankProducts<P extends { name: string }>(phrase: string, products: P[], n = 3) {
  return products
    .map((product, i) => ({ product, score: scoreProduct(phrase, product.name), i }))
    .filter((c) => c.score >= MIN_SUGGEST)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, n)
    .map(({ product, score }) => ({ product, score }));
}

export interface MatchedLine<P> {
  phrase: string;
  qty: number;
  product: P | null;
  score: number;
  /** Other likely products, so the seller can switch "Lucky Me" to the right flavour. */
  options: { product: P; score: number }[];
}

/** Matches each phrase to the store's catalog (offline) and merges repeats of the same product. */
export function matchOrder<P extends { id: string; name: string }>(items: OrderItem[], products: P[]): MatchedLine<P>[] {
  const out: MatchedLine<P>[] = [];
  for (const it of items) {
    const options = rankProducts(it.phrase, products);
    const top = options[0];
    const same = top && out.find((l) => l.product?.id === top.product.id);
    if (same) same.qty += it.qty;
    else out.push({ phrase: it.phrase, qty: it.qty, product: top?.product ?? null, score: top?.score ?? 0, options });
  }
  return out;
}
