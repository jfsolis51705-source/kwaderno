"""Small British-English G2P for Kokoro (George): misaki's gb_gold/gb_silver lexicon + numbers + names. Stdlib only."""
import json, re
D = {}
for f in ("misaki/misaki/data/gb_silver.json", "misaki/misaki/data/gb_gold.json"):
    for k, v in json.load(open(f)).items():
        if isinstance(v, dict): v = v.get("DEFAULT") or next((x for x in v.values() if x), None)
        if v: D[k] = v
NAMES = {"kelson": "kˈɛlsən", "kiko": "kˈiːkQ", "jarvis": "ʤˈɑːvɪs", "mobius": "mˈQbiəs", "kwaderno": "kwɐdˈɛːnQ", "gcash": "ʤˈiːkæʃ",
  "utang": "ˈuːtaŋ", "puhunan": "puhˈuːnan", "tubo": "tˈuːbQ", "suki": "sˈuːki", "sari": "sˈɑːɹi", "kasbon": "kˈasbɒn", "po": "pˈQ",
  "ollama": "ɒlˈɑːmə", "qwen": "kwˈɛn", "supabase": "sˈuːpəbAs", "github": "ɡˈɪthʌb", "claude": "klˈɔːd", "gemini": "ʤˈɛmɪnI",
  "taurus": "tˈɔːɹəs", "pesos": "pˈAsQz", "peso": "pˈAsQ", "wifi": "wˈIfI", "lvm": "ˌɛlvˌiːˈɛm", "ai": "ˌAˈI", "mvp": "ˌɛmvˌiːpˈiː",
  "eas": "ˌiːˈAz", "ea": "ˌiːˈA", "mt4": "ˌɛmtˌiː fˈɔː", "csv": "sˌiːˌɛsvˈiː", "dpo": "dˌiːpˌiːˈQ", "uu": "jˌuːjˈuː", "pdp": "pˌiːdˌiːpˈiː",
  "gs1": "ʤˌiːˌɛs wˈʌn", "qr": "kjˌuːˈɑː", "ok": "ˌQkˈA", "okay": "ˌQkˈA", "a": "ɐ", "the": "ðə", "an": "ən", "to": "tə", "of": "əv", "and": "ənd", "for": "fɔː", "is": "ɪz"}
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()
def num(n):
    n = int(n)
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + ("-" + ONES[n % 10] if n % 10 else "")
    if n < 1000: return ONES[n // 100] + " hundred" + (" and " + num(n % 100) if n % 100 else "")
    for d, w in ((10**9, "billion"), (10**6, "million"), (1000, "thousand")):
        if n >= d: return num(n // d) + " " + w + ((" and " if n % d < 100 else " ") + num(n % d) if n % d else "")
def normtext(t):
    t = re.sub(r"J\.A\.R\.V\.I\.S\.", "Jarvis", t)
    t = re.sub(r"₱\s?([\d,]+(?:\.\d+)?)", r"\1 pesos", t)
    t = re.sub(r"(\d+)\s?%", r"\1 percent", t)
    t = re.sub(r"\b(\d{1,2}):(\d{2})\s?(AM|PM|am|pm)?", lambda m: num(m.group(1)) + (" " + ("o " + num(m.group(2)) if m.group(2).startswith("0") and m.group(2) != "00" else num(m.group(2))) if m.group(2) != "00" else "") + (" " + " ".join(m.group(3).upper()) if m.group(3) else ""), t)
    t = re.sub(r"(\d),(\d{3})", r"\1\2", t)
    t = re.sub(r"(\d+)\.(\d+)", lambda m: num(m.group(1)) + " point " + " ".join(ONES[int(c)] for c in m.group(2)), t)
    t = re.sub(r"\d+", lambda m: " " + num(m.group(0)) + " ", t)
    t = t.replace("&", " and ").replace("→", " to ").replace("·", ",").replace("/", " ").replace("+", " plus ")
    t = re.sub(r"[•✓✗🧪#*`“”\"()\[\]]", " ", t)
    return re.sub(r"\s+", " ", t).strip()
def spell(w): return " ".join(D.get(c.upper(), D.get(c, "")) for c in w if c.isalpha())
def word(w):
    lw = w.lower()
    if lw in NAMES: return NAMES[lw]
    for k in (w, lw, w.capitalize()):
        if k in D: return D[k]
    if lw.endswith("'s") and (b := word(w[:-2])): return b + ("s" if b[-1] in "ptkfθ" else "ɪz" if b[-1] in "szʃʒʧʤ" else "z")
    for suf, add in (("ies", None), ("es", "ɪz"), ("s", None), ("ed", None), ("ing", "ɪŋ"), ("ly", "li")):
        if lw.endswith(suf) and len(lw) > len(suf) + 2:
            base = lw[: -len(suf)]
            for b in (base, base + "e", base + "y" if suf == "ies" else base):
                if b in D:
                    p = D[b]
                    if suf in ("s", "ies"): return p + ("s" if p[-1] in "ptkfθ" else "z")
                    if suf == "ed": return p + ("ɪd" if p[-1] in "td" else "t" if p[-1] in "pkfsʃʧθ" else "d")
                    return p + add
    if "-" in w: return " ".join(word(x) for x in w.split("-") if x)
    if w.isupper() and len(w) <= 5: return spell(w)
    # unknown word: longest known pieces, else letters
    i, out = 0, []
    while i < len(lw):
        for j in range(len(lw), i + 2, -1):
            if lw[i:j] in D: out.append(D[lw[i:j]]); i = j; break
        else: return spell(w)
    return "".join(out)
def phonemes(text):
    out = []
    for tok in re.findall(r"[A-Za-zÀ-ÿ'][A-Za-zÀ-ÿ'\-]*|[.,!?;:—…]", normtext(text)):
        if re.match(r"[.,!?;:—…]", tok):
            if out: out[-1] += tok
        else:
            p = word(tok.strip("'"))
            if p: out.append(p)
    return " ".join(out)
