"""KELSON owner model: which saved answer (or which store-data report) an owner's question is about.
Same small network as the customer meaning model (hashed words + letter groups -> 64 numbers -> class), trained on KELSON's own answers:
their titles in Tagalog and English, the ways stores asked them (alts), and keyword phrases. Pure numpy; deterministic."""
import json, random, base64, sys, re
import numpy as np
sys.path.insert(0, ".")
import unicodedata

B, D = 1 << 13, 64
def norm(s):
    out = []
    for ch in unicodedata.normalize("NFKD", str(s)):
        cat = unicodedata.category(ch)
        if cat == "Mn": continue
        out.append(ch.lower() if cat[0] in "LN" else " ")
    return " ".join("".join(out).split())
def fnv(s):
    h = 0x811C9DC5
    for b in s.encode("utf-8"): h ^= b; h = (h * 0x01000193) & 0xFFFFFFFF
    return h
def feats(text):
    ws = norm(text).split(); out = []
    for i, w in enumerate(ws):
        out.append("w:" + w)
        if i: out.append("b:" + ws[i - 1] + "_" + w)
        p = "<" + w + ">"
        for n in (3, 4):
            for j in range(max(1, len(p) - n + 1)): out.append("c:" + p[j:j + n])
    return [fnv(f) % B for f in out]

d = json.load(open("kbdump.json"))
rng = random.Random(11)
FR_TL = ["paano {}", "bakit {}", "ano gagawin {}", "{} po", "tanong lang {}", "ano dapat {}", "{} ba", "may tips ba {}"]
FR_EN = ["how do i {}", "why {}", "what should i do {}", "{} help", "tips {}", "question about {}", "{} what now"]
FR_UR = ["{} kya karun", "{} kaise", "{} ka kya hal hai", "{} batao"]
seeds = {}
for e in d["kb"]:
    s = [e["q"], e["en"], *e["alts"]]
    kw = [w for w in re.split(r"\s+", e["kw"]) if len(w) >= 3]
    for _ in range(12 if kw else 0):
        k = " ".join(rng.sample(kw, min(len(kw), rng.randint(2, 4))))
        s.append(rng.choice(FR_TL + FR_EN + FR_UR).format(k))
    seeds["kb:" + e["id"]] = [x for x in s if x]
for it in d["intents"]:
    s = [it["label"]]
    for w in it["words"]:
        s += [w, rng.choice(["ano ang {} ko", "show my {}", "{} this week", "{} ngayong buwan", "mera {} kitna hai", "{} today"]).format(w)]
    seeds["data:" + it["id"]] = s
seeds["other"] = ["tell me a joke", "who is the president", "what is the weather", "ano ulam", "kumusta ka", "sing a song", "asdfgh", "how old are you",
                  "paano manligaw", "sino crush mo", "cricket score batao", "mausam kaisa hai", "write a poem", "what is love", "lotto numbers today", "best movie"]
LABELS = sorted(seeds)
VOW = set("aeiou")
def typo(s):
    ws = s.split()
    for k, w in enumerate(ws):
        if len(w) < 4 or rng.random() > 0.2: continue
        i = rng.randrange(1, len(w) - 1); r = rng.random()
        ws[k] = w[:i] + w[i + 1:] if r < 0.4 else w[:i] + w[i + 1] + w[i] + w[i + 2:] if r < 0.7 else w[:i] + w[i] + w[i:]
    return " ".join(ws)
FILL_PRE = ["", "", "", "hello ", "sir ", "po ", "bhai ", "kelson ", "tanong ", "excuse me "]
FILL_POST = ["", "", "", " po", " please", " ba", " yaar", " ?", " thanks", " sa tindahan ko", " in my store", " meri dukan mein"]
X, Y = [], []
for li, lab in enumerate(LABELS):
    ss = seeds[lab]; per = max(8, 400 // len(ss))
    for s in ss:
        for _ in range(per):
            t = rng.choice(FILL_PRE) + s + rng.choice(FILL_POST)
            if rng.random() < 0.5: t = typo(t)
            X.append(feats(t)); Y.append(li)
print("classes", len(LABELS), "examples", len(X))
C = len(LABELS); nr = np.random.default_rng(1)
E = (nr.standard_normal((B, D)) * 0.1).astype(np.float32); W = (nr.standard_normal((D, C)) * 0.1).astype(np.float32); b = np.zeros(C, np.float32)
mE = np.zeros_like(E); vE = np.zeros_like(E); mW = np.zeros_like(W); vW = np.zeros_like(W); mb = np.zeros_like(b); vb = np.zeros_like(b)
lr, b1, b2, eps, step = 0.01, 0.9, 0.999, 1e-8, 0
idx = list(range(len(X)))
for ep in range(3):
    rng.shuffle(idx); loss = 0
    for i in idx:
        fl = np.array(X[i]); keep = nr.random(len(fl)) > 0.3
        if keep.sum() == 0: keep[0] = True
        fl = fl[keep]; x = E[fl].mean(0); z = np.tanh(x); lg = z @ W + b; lg -= lg.max(); p = np.exp(lg); p /= p.sum()
        loss -= np.log(p[Y[i]] + 1e-9); g = p.copy() - 0.1 / C; g[Y[i]] -= 0.9
        gW = np.outer(z, g); gz = W @ g; gx = gz * (1 - z * z)
        step += 1; t1 = 1 - b1 ** step; t2 = 1 - b2 ** step
        mW = b1 * mW + (1 - b1) * gW; vW = b2 * vW + (1 - b2) * gW * gW; W -= lr * (mW / t1) / (np.sqrt(vW / t2) + eps)
        mb = b1 * mb + (1 - b1) * g; vb = b2 * vb + (1 - b2) * g * g; b -= lr * (mb / t1) / (np.sqrt(vb / t2) + eps)
        u, cnt = np.unique(fl, return_counts=True); gu = np.outer(cnt, gx) / len(fl)
        mE[u] = b1 * mE[u] + (1 - b1) * gu; vE[u] = b2 * vE[u] + (1 - b2) * gu * gu; E[u] -= lr * (mE[u] / t1) / (np.sqrt(vE[u] / t2) + eps)
    print(f"epoch {ep + 1} loss {loss / len(idx):.3f}", flush=True)
    if ep == 1: lr *= 0.5
sE = np.abs(E).max(1) / 127 + 1e-12; qE = np.round(E / sE[:, None]).astype(np.int8); sW = float(np.abs(W).max() / 127); qW = np.round(W / sW).astype(np.int8)
json.dump({"name": "KELSON owner model", "version": 1, "B": B, "D": D, "labels": LABELS, "test": None,
           "E": base64.b64encode(qE.tobytes()).decode(), "sE": base64.b64encode(sE.astype(np.float32).tobytes()).decode(),
           "W": base64.b64encode(qW.tobytes()).decode(), "sW": sW, "b": [round(float(x), 5) for x in b]}, open("kelson-owner.json", "w"))
print("saved")
