"""Train the KELSON meaning model: a small neural network (hashed word + letter-group features -> 64-number meaning vector -> intent).
Pure numpy, runs offline. Exports int8 weights the phone runs in plain JavaScript."""
import json, random, unicodedata, base64, sys, re
import numpy as np
sys.path.insert(0, ".")
from seeds import SEEDS, FILL
from testset import TEST

OTHER = ["what is the weather today", "who won the game last night", "tell me a joke", "are you single", "ano ulam nyo kagabi", "sino crush mo",
         "what is the capital of france", "can you do my homework", "kya haal hai cricket ka", "aaj match kaun jeeta", "موسم کیسا ہے", "lol",
         "send pics of your cat", "how old are you", "ano zodiac sign mo", "do you like music", "kamusta lovelife", "who is the president",
         "write me a poem", "what's 2 plus 2", "i'm bored", "ano trending ngayon", "mujhe gana sunao", "random lang"]
SEEDS = dict(SEEDS); SEEDS["other"] = OTHER + ["can you sing", "what time is it in london", "ano pangalan mo", "who made you", "bored ako", "what is love", "tum kaun ho", "kya kar rahe ho", "سب ٹھیک ہے", "good night everyone"]
LABELS = sorted(SEEDS)
B, D = 1 << 14, 64

def norm(s):
    s = unicodedata.normalize("NFKD", str(s))
    out = []
    for ch in s:
        cat = unicodedata.category(ch)
        if cat == "Mn": continue
        ch = ch.lower()
        out.append(ch if cat[0] in "LN" else " ")
    return " ".join("".join(out).split())

def fnv(s):
    h = 0x811C9DC5
    for b in s.encode("utf-8"):
        h ^= b; h = (h * 0x01000193) & 0xFFFFFFFF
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

rng = random.Random(7)
VOW = set("aeiou")
def typo(s):
    ws = s.split()
    for k in range(len(ws)):
        w = ws[k]
        if len(w) < 4 or rng.random() > 0.25: continue
        r = rng.random(); i = rng.randrange(1, len(w) - 1)
        if r < 0.3: w = w[:i] + w[i + 1:]
        elif r < 0.55: w = w[:i] + w[i + 1] + w[i] + w[i + 2:]
        elif r < 0.75: w = w[:i] + w[i] + w[i:]
        else: w = w[0] + "".join(c for c in w[1:] if c not in VOW) if sum(c in VOW for c in w) > 1 else w
        ws[k] = w
    return " ".join(ws)
SHORT = {"you": "u", "your": "ur", "are": "r", "please": "pls", "what": "wat", "how": "hw", "po": "", "ba": "", "right now": "rn", "thanks": "thx", "hai": "he"}
PRE = ["", "", "", "hi ", "hello ", "good morning ", "sir ", "maam ", "po ", "excuse me ", "bhai ", "salam ", "boss ", "ate ", "kuya "]
POST = ["", "", "", " po", " please", " pls", " ?", " ??", " thanks", " bhai", " sir", " ba", " na", " yaar", " asap"]
def variant(t):
    for k, v in FILL.items(): t = re.sub(r"\{" + k + r"\}", lambda m: rng.choice(v), t)
    if rng.random() < 0.3:
        for a, b in SHORT.items():
            if rng.random() < 0.5: t = re.sub(r"\b" + a + r"\b", b, t)
    t = rng.choice(PRE) + t + rng.choice(POST)
    if rng.random() < 0.5: t = typo(t)
    if rng.random() < 0.2: t = t.upper()
    return t

def build(n_per):
    X, Y = [], []
    for li, lab in enumerate(LABELS):
        for s in SEEDS[lab]:
            for _ in range(n_per): X.append(feats(variant(s))); Y.append(li)
    return X, Y

X, Y = build(30)
print("examples", len(X), "labels", len(LABELS))
C = len(LABELS)
nr = np.random.default_rng(0)
E = (nr.standard_normal((B, D)) * 0.1).astype(np.float32)
W = (nr.standard_normal((D, C)) * 0.1).astype(np.float32); b = np.zeros(C, np.float32)
mE = np.zeros_like(E); vE = np.zeros_like(E); mW = np.zeros_like(W); vW = np.zeros_like(W); mb = np.zeros_like(b); vb = np.zeros_like(b)
lr, b1, b2, eps, step = 0.01, 0.9, 0.999, 1e-8, 0

def forward(fl):
    x = E[fl].mean(0); z = np.tanh(x); return x, z

def evaluate(items):
    ok = 0; wrong = []
    for lab, q in items:
        _, z = forward(np.array(feats(q))); p = z @ W + b; k = LABELS[int(p.argmax())]
        if k == lab: ok += 1
        else: wrong.append((lab, k, q))
    return ok / len(items), wrong

idx = list(range(len(X))); EPOCHS = int(sys.argv[1]) if len(sys.argv) > 1 else 3
for ep in range(EPOCHS):
    rng.shuffle(idx); loss = 0
    for n, i in enumerate(idx):
        fl = np.array(X[i]); keep = nr.random(len(fl)) > 0.35
        if keep.sum() == 0: keep[0] = True
        fl = fl[keep]
        x, z = forward(fl); logit = z @ W + b; logit -= logit.max(); p = np.exp(logit); p /= p.sum()
        loss -= np.log(p[Y[i]] + 1e-9)
        g = p.copy() - 0.1 / C; g[Y[i]] -= 0.9
        gW = np.outer(z, g); gb = g; gz = W @ g; gx = gz * (1 - z * z); gE = gx / len(fl)
        step += 1; t1 = 1 - b1 ** step; t2 = 1 - b2 ** step
        mW = b1 * mW + (1 - b1) * gW; vW = b2 * vW + (1 - b2) * gW * gW; W -= lr * (mW / t1) / (np.sqrt(vW / t2) + eps)
        mb = b1 * mb + (1 - b1) * gb; vb = b2 * vb + (1 - b2) * gb * gb; b -= lr * (mb / t1) / (np.sqrt(vb / t2) + eps)
        u, cnt = np.unique(fl, return_counts=True); gu = np.outer(cnt, gx) / len(fl)
        mE[u] = b1 * mE[u] + (1 - b1) * gu; vE[u] = b2 * vE[u] + (1 - b2) * gu * gu; E[u] -= lr * (mE[u] / t1) / (np.sqrt(vE[u] / t2) + eps)
    acc, wrong = evaluate(TEST)
    print(f"epoch {ep + 1} loss {loss / len(idx):.3f} held-out accuracy {acc * 100:.1f}%", flush=True)
    if ep == 1: lr *= 0.5

acc, wrong = evaluate(TEST)
for w in wrong: print("WRONG", w)
# export: int8 with one scale per row (embedding) and per matrix (classifier)
sE = np.abs(E).max(1) / 127 + 1e-12; qE = np.round(E / sE[:, None]).astype(np.int8)
sW = float(np.abs(W).max() / 127); qW = np.round(W / sW).astype(np.int8)
model = {"name": "KELSON meaning model", "version": 1, "B": B, "D": D, "labels": LABELS, "test": {"questions": len(TEST), "accuracy": round(acc * 100, 1)},
         "E": base64.b64encode(qE.tobytes()).decode(), "sE": base64.b64encode(sE.astype(np.float32).tobytes()).decode(),
         "W": base64.b64encode(qW.tobytes()).decode(), "sW": sW, "b": [round(float(x), 5) for x in b]}
json.dump(model, open("kelson-meaning.json", "w"))
# check quantised accuracy
E = qE.astype(np.float32) * sE[:, None]; W = qW.astype(np.float32) * sW
print("int8 held-out accuracy", round(evaluate(TEST)[0] * 100, 1))
json.dump([[q, LABELS[int((forward(np.array(feats(q)))[1] @ W + b).argmax())], feats(q)[:6]] for _, q in TEST[:10]], open("js-check.json", "w"), ensure_ascii=False)
