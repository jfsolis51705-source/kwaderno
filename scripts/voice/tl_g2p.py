"""Mobius Voice — Tagalog pronouncer (grapheme to phoneme) for the free Kokoro voice engine.
Tagalog is written almost as it is spoken, so rules plus a stress dictionary give a much better reading than a foreign voice guessing.
- sounds: ng → ŋ, ny/ñ → ɲ, r → ɾ (tap), pure vowels a e i o u, glottal stop ʔ before a word-initial vowel and in dictionary words that end in one
- stress: dictionary first (mabilis = last syllable, malumi/maragsa = with a final glottal stop), otherwise the usual penultimate (malumay)
- numbers and pesos in Tagalog words; English loanwords respelled the way Filipinos say them; '?' keeps the rising question tone."""
import re

ONES = ["", "isa", "dalawa", "tatlo", "apat", "lima", "anim", "pito", "walo", "siyam"]
TEENS = ["sampu", "labing-isa", "labindalawa", "labintatlo", "labing-apat", "labinlima", "labing-anim", "labimpito", "labingwalo", "labinsiyam"]
TENS = ["", "", "dalawampu", "tatlumpu", "apatnapu", "limampu", "animnapu", "pitumpu", "walumpu", "siyamnapu"]
def link(w): return w + "ng" if re.search(r"[aeiou]$", w) else w + " na"
def n99(n): return ONES[n] if n < 10 else TEENS[n - 10] if n < 20 else TENS[n // 10] + ("'t " + ONES[n % 10] if n % 10 else "")
def n999(n):
    h, r = divmod(n, 100); parts = []
    if h: parts.append("isang daan" if h == 1 else (ONES[h] + "ng daan" if re.search(r"[aeiou]$", ONES[h]) else ONES[h] + " na raan"))
    if r: parts.append(n99(r))
    return " ".join(parts)
def tlnum(n):
    n = int(n)
    if n == 0: return "sero"
    m, rest = divmod(n, 1_000_000); t, r = divmod(rest, 1000); out = []
    if m: out.append("isang milyon" if m == 1 else link(n999(m)) + " milyon")
    if t: out.append("isang libo" if t == 1 else link(n999(t)) + " libo")
    if r: out.append(n999(r))
    return " ".join(out)

# English and brand words as Filipinos say them
LOAN = {"e-wallet": "i-wolet", "ewallet": "i-wolet", "wallet": "wolet", "cash-in": "kas-in", "cash-out": "kas-awt", "cash": "kas", "e-load": "i-lod", "load": "lod",
        "stock": "istak", "restock": "ri-istak", "softdrinks": "sopdrinks", "softdrink": "sopdrink", "ice": "ays", "candy": "kendi", "frozen": "prosen", "hotdog": "hatdog",
        "siomai": "syomay", "promo": "promo", "app": "ap", "online": "onlayn", "offline": "oplayn", "kelson": "kelson", "sale": "seyl", "sales": "seyls", "chichirya": "tsitsirya",
        "cash-in/out": "kas-in kas-awt", "out": "awt", "in": "in", "biskwit": "biskwit", "creamer": "krimer", "bundle": "bandel", "ref": "rep", "freezer": "prisér", "screen": "iskrin", "phone": "pon",
        "text": "teks", "chat": "tsat", "report": "ripor", "scanner": "iskaner", "barcode": "barkowd", "spanish": "ispanis", "style": "istayl", "sardines": "sardinas",
        "tuna": "tuna", "corned": "kornd", "beef": "bip", "okay": "okey", "ok": "okey", "hi": "hay", "hello": "helo", "capricorn": "kaprikorn", "cancer": "kanser", "leo": "lio",
        "virgo": "birgo", "taurus": "taurus", "aries": "eris", "gemini": "dyemini", "libra": "libra", "scorpio": "iskorpyo", "sagittarius": "sadyiterius", "aquarius": "akwarius", "pisces": "payses",
        "helper": "helper", "pcs": "piraso", "g": "gramo", "ml": "mililitro", "dti": "di-ti-ay", "bir": "bi-ay-ar", "fda": "ep-di-ey", "qr": "kyu-ar", "cctv": "si-si-ti-bi"}
# stress dictionary: 1 = last syllable (mabilis), 'g' = last syllable + final glottal stop (maragsa), 'G' = penultimate + final glottal stop (malumi)
STRESS = {w: 1 for w in "ako ikaw siya kayo sila kami ngayon ano saan doon gabi buwan taon tubo paninda malamig lamig inumin kumain bigas asukal mantika suka asin itlog tinapay natin namin nila ninyo tingnan lahat marami dagdag magdagdag ilaw ulan bago baryo kasi kaya muna niya siyam anim apat lima pito walo isa dalawa tatlo sampu libo daan maganda magandang mabilis mahal mura bayan tanong sagot kain gawa sabi alam kilala kulang bukas mamaya agad tulong totoo kanino paano bakit magkano nasaan tama mali".split()}
STRESS.update({w: "g" for w in "wala hindi oo opo lugi tanghali bata sira hinto".split()})
STRESS.update({w: "G" for w in "batà".split()})
for w in "paano bakit magkano bata dito diyan bukas apat anim pito walo isa lima sampu libo daan".split(): STRESS.pop(w, None)  # these are penultimate after all
CLITIC = {"ang": "aŋ", "ng": "naŋ", "mga": "maŋa", "sa": "sa", "na": "na", "at": "ʔat", "ay": "ʔaj", "ba": "ba", "po": "po", "pa": "pa", "ko": "ko", "mo": "mo", "ka": "ka", "si": "si", "ni": "ni", "kay": "kaj", "nang": "naŋ", "may": "maj", "lang": "laŋ", "din": "din", "rin": "ɾin", "daw": "daw", "raw": "ɾaw", "nga": "ŋa"}
V = "aeiou"

def segs(word):
    """letters → list of (phoneme, is_vowel)"""
    w = word; out = []; i = 0
    while i < len(w):
        two = w[i:i + 2]
        if two == "ng": out.append(("ŋ", False)); i += 2; continue
        if two == "ny": out.append(("ɲ", False)); i += 2; continue
        if two == "ts": out.append(("tʃ", False)); i += 2; continue
        if two == "sh" or two == "sy" and i + 2 < len(w) and w[i + 2] in V and (i == 0): out.append(("ʃ", False)); i += 2; continue
        c = w[i]; i += 1
        if c in V: out.append(({"a": "a", "e": "ɛ", "i": "i", "o": "o", "u": "u"}[c], True)); continue
        m = {"b": "b", "k": "k", "d": "d", "g": "ɡ", "h": "h", "l": "l", "m": "m", "n": "n", "p": "p", "r": "ɾ", "s": "s", "t": "t", "w": "w", "y": "j", "j": "dʒ", "v": "b", "f": "p", "z": "s", "x": "ks", "q": "k", "ñ": "ɲ", "c": None}
        if c == "c": out.append(("s" if i < len(w) and w[i] in "ei" else "k", False)); continue
        if c == "-": out.append(("ʔ", False)) if i < len(w) and w[i] in V else None; continue
        if c in m and m[c]: out.append((m[c], False))
    return out

def syllables(sg):
    """split into syllables: each vowel is a nucleus, one consonant before it is its onset"""
    nuc = [k for k, (_, v) in enumerate(sg) if v]
    if not nuc: return ["".join(p for p, _ in sg)]
    bounds = [0]
    for a, b in zip(nuc, nuc[1:]):
        cons = b - a - 1
        bounds.append(b if cons == 0 else b - 1)
    syl = []
    for k, s0 in enumerate(bounds):
        e = bounds[k + 1] if k + 1 < len(bounds) else len(sg)
        syl.append("".join(p for p, _ in sg[s0:e]))
    return syl

def word_ipa(w):
    lw = w.lower()
    if lw in CLITIC: return CLITIC[lw]
    lw = LOAN.get(lw, lw)
    if " " in lw: return " ".join(word_ipa(x) for x in lw.split())
    st = STRESS.get(lw)
    sg = segs(lw)
    if not sg: return ""
    if sg[0][1]: sg = [("ʔ", False)] + sg       # a word starting with a vowel starts with a glottal stop
    syl = syllables(sg)
    if len(syl) == 1: s = syl[0] + ("ʔ" if st == "g" else ""); return s
    idx = len(syl) - 1 if st in (1, "g") else len(syl) - 2
    out = "".join(("ˈ" if k == idx else "") + x for k, x in enumerate(syl))
    if st in ("g", "G"): out += "ʔ"
    return out

def normalize(t):
    t = re.sub(r"[☀-⟿\U0001F000-\U0001FAFF•✓✗→]", " ", t)
    t = re.sub(r"₱\s?([\d,]+)(?:\.(\d{2}))?", lambda m: link(tlnum(m.group(1).replace(",", ""))) + " piso" + (f" at {link(tlnum(m.group(2)))} sentimo" if m.group(2) and m.group(2) != "00" else ""), t)
    t = re.sub(r"(\d+)\s?%", lambda m: tlnum(m.group(1)) + " porsyento", t)
    t = re.sub(r"(\d+)\s?[–-]\s?(\d+)", lambda m: tlnum(m.group(1)) + " hanggang " + tlnum(m.group(2)), t)
    t = re.sub(r"\b(\d+)(g|ml)\b", lambda m: tlnum(m.group(1)) + (" gramo" if m.group(2) == "g" else " mililitro"), t)
    t = re.sub(r"\b1\s+(?=[a-zA-Z])", "isang ", t)
    t = re.sub(r"\d+", lambda m: tlnum(m.group(0)), t)
    t = t.replace("/", " ").replace("'t", " at").replace("\n", ". ")
    return t

def to_ipa(text):
    t = normalize(text)
    out = []
    for tok in re.findall(r"[A-Za-zÀ-ÿñÑ'-]+|[.,!?;:]", t):
        if re.match(r"[.,!?;:]", tok): out.append(tok); continue
        ipa = word_ipa(tok.strip("'-"))
        if ipa: out.append(ipa)
    s = " ".join(out)
    s = re.sub(r" ([.,!?;:])", r"\1", s)
    return re.sub(r"\s+", " ", s).strip()

if __name__ == "__main__":
    for x in ["Kapit lang! Bawat tindahan dumaraan sa ganito. Tingnan natin ang numero at hanapan ng paraan.", "Ngayon: ₱234.00 (1 benta).", "Magdagdag ng serbisyong e-wallet cash-in/out at e-load para dumami ang dumadaan.", "Ano pa?", "Magandang hapon! Nandito ulit si Capricorn."]:
        print(x); print("  ", to_ipa(x))
