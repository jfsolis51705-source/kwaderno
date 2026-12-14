"""Speaking drills for the in-app Shadow Coach: each word split into syllables with the syllable that should be stressed.
Tagalog stress comes from our pronouncer (tl_g2p: roots under affixes, accent marks, enclitics); Indonesian stress is on the
next-to-last syllable (the usual Indonesian pattern), with little words unstressed. Output: data/talk/drills.json"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tl_g2p

V = "aeiouáéíóúàèìòùâêîôû"
def orth_syl(w):
    lw = w.lower(); units = []; i = 0
    while i < len(lw):
        if lw[i:i + 2] == "ng" or lw[i:i + 2] == "ny": units.append(lw[i:i + 2]); i += 2
        else: units.append(lw[i]); i += 1
    nuc = [k for k, u in enumerate(units) if u in V]
    if len(nuc) <= 1: return [w]
    bounds = [0] + [b if b - a - 1 == 0 else b - 1 for a, b in zip(nuc, nuc[1:])]
    out, pos = [], 0
    for k, s0 in enumerate(bounds):
        e = bounds[k + 1] if k + 1 < len(bounds) else len(units); n = sum(len(u) for u in units[s0:e]); out.append(w[pos:pos + n]); pos += n
    return out

def tl_word(w):
    syl = orth_syl(w); ipa = tl_g2p.word_ipa(w)
    if "ˈ" not in ipa or len(syl) < 2: return {"w": w, "s": syl, "k": -1, "g": ipa.endswith("ʔ")}
    before = ipa.split("ˈ")[0]; k = len(re.findall(r"[aɛiou]+", before.replace("aj", "a").replace("aw", "a")))
    return {"w": w, "s": syl, "k": min(k, len(syl) - 1), "g": ipa.endswith("ʔ")}

ID_UNSTRESSED = set("di ke ke dari yang dan di itu ini aja sih dong deh kok lah ya nih tuh gak nggak".split())
try: ID_LEARNED = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "data", "talk", "learned.json"))).get("id", {})
except (OSError, ValueError): ID_LEARNED = {}
def id_word(w):
    syl = orth_syl(w)
    if w.lower() in ID_LEARNED and len(syl) > 1: return {"w": w, "s": syl, "k": min(len(syl) - 1, ID_LEARNED[w.lower()]["k"]), "g": False}
    return {"w": w, "s": syl, "k": -1 if len(syl) < 2 or w.lower() in ID_UNSTRESSED else len(syl) - 2, "g": False}

TL = [
  ("Minimal pair: bata", "Báta pa ang anak ko, pero batà na ang mangga.", "báta = child · batà = endure (glottal stop at the end)"),
  ("Minimal pair: bukas", "Búkas na ang tindahan, bukás may bagong paninda.", "búkas = open · bukás = tomorrow"),
  ("Glottal stop", "Walâ pang benta, hindî pa bukás.", "walâ and hindî end with a short catch in the throat"),
  ("Focus: actor (-um-)", "Bumili si Aling Rosa ng bigas.", "-um- puts the focus on who did it (si Aling Rosa)"),
  ("Focus: object (-in)", "Binili ni Aling Rosa ang bigas.", "-in- puts the focus on the thing (ang bigas)"),
  ("Focus: object (-in)", "Bilhin mo na ang huling sardinas.", "bili + -in → bilhin: the stress moves to the end"),
  ("Focus: beneficiary (i-)", "Ibili mo ako ng kape.", "i- focuses on who it is for"),
  ("Focus: location (-an)", "Bilhan mo si Mang Jun ng load.", "-an focuses on the person or place"),
  ("Actor: mag-", "Magbebenta ako ng yelo bukas.", "mag- + doubled syllable = will do it"),
  ("Enclitics: na, pa", "Ubos na ang asukal, may mantika pa.", "na = already · pa = still; keep them light"),
  ("Enclitics: naman, pala", "Ang dami naman pala ng suki ngayon!", "naman softens, pala = oh, I just realised"),
  ("Enclitics: lang, nga, ba", "Isa lang ba? Oo nga, isa lang.", "little words go right after the first word and stay unstressed"),
  ("Bridge words", "Kasi parang kulang ang sukli, bali dalawang piso pa.", "kasi = because · parang = it seems · bali = so, in total"),
  ("Pure vowels & tapped r", "Pero mura rito, presyo ng bigas ay tama.", "clean a e i o u, never 'ey' or 'ow'; r is one quick tap"),
]
ID = [
  ("Baku → gaul", "Saya tidak tahu. → Aku nggak tahu.", "tidak → nggak, saya → aku in everyday talk"),
  ("Baku → gaul", "Mengapa harganya naik? → Kenapa harganya naik?", "mengapa → kenapa"),
  ("Baku → gaul", "Bagaimana caranya? → Gimana caranya?", "bagaimana → gimana"),
  ("Street", "Gue udah bayar, lo belum.", "gue / lo is Jakarta street talk; use it only with friends"),
  ("Particles", "Coba dong, murah kok, ambil aja deh.", "dong = come on · kok = really · deh = okay then; keep them light"),
  ("me- (active)", "Bu Sari membeli beras.", "me- + beli → membeli: the doer comes first"),
  ("di- (passive)", "Beras dibeli Bu Sari.", "di- puts the thing first"),
  ("ber- (no object)", "Bu Sari berjualan di pasar.", "ber- = doing it as an activity, no object"),
  ("-kan (for someone)", "Tolong belikan saya kopi.", "-kan = do it for someone / cause it"),
  ("-i (to a place or person)", "Pak Budi mendatangi warung.", "-i points the action at a place or person"),
  ("Pure vowels & tapped r", "Rokok, roti, dan gula ada di rak.", "pure a i u e o; r is one quick tap or a short roll"),
  ("Bridge words", "Jadi kayak gitu, harganya naik terus.", "jadi = so · kayak = like · gitu = that way"),
]
TLT = {'Minimal pair: bata': ('Magkaibang diin: bata', 'báta = anak · batà = tiisin (may hinto sa lalamunan sa dulo)'), 'Minimal pair: bukas': ('Magkaibang diin: bukas', 'búkas = hindi sarado · bukás = kinabukasan'), 'Glottal stop': ('Impit sa dulo', 'Ang walâ at hindî ay nagtatapos sa maikling hinto sa lalamunan'), 'Focus: actor (-um-)': ('Pokus sa gumagawa (-um-)', 'Ang -um- ay tumutok sa gumawa (si Aling Rosa)'), 'Focus: object (-in)': ('Pokus sa bagay (-in-)', 'Ang -in- ay tumutok sa bagay (ang bigas)'), 'Focus: beneficiary (i-)': ('Pokus sa pinaglalaanan (i-)', 'Ang i- ay tumutok sa kung para kanino'), 'Focus: location (-an)': ('Pokus sa tao o lugar (-an)', 'Ang -an ay tumutok sa tao o lugar'), 'Actor: mag-': ('Gumagawa: mag-', 'mag- + inulit na pantig = gagawin pa lang'), 'Enclitics: na, pa': ('Maliit na salita: na, pa', 'na = tapos na · pa = mayroon pa; bigkasin nang magaan'), 'Enclitics: naman, pala': ('Maliit na salita: naman, pala', 'naman = pampalambot · pala = ngayon ko lang napansin'), 'Enclitics: lang, nga, ba': ('Maliit na salita: lang, nga, ba', 'sumusunod sa unang salita at walang diin'), 'Bridge words': ('Pang-ugnay', 'kasi = dahil · parang = mukhang · bali = kaya, sa kabuuan'), 'Pure vowels & tapped r': ('Malinis na patinig at r', 'malinis na a e i o u; ang r ay isang mabilis na pitik')}
IDT = {'Baku → gaul': 'Baku → gaul', 'Street': 'Gaul Jakarta', 'Particles': 'Partikel', 'me- (active)': 'me- (aktif)', 'di- (passive)': 'di- (pasif)', 'ber- (no object)': 'ber- (tanpa objek)', '-kan (for someone)': '-kan (untuk orang lain)', '-i (to a place or person)': '-i (ke tempat atau orang)', 'Pure vowels & tapped r': 'Vokal murni & r getar', 'Bridge words': 'Kata penghubung'}
IDTIP = {'tidak → nggak, saya → aku in everyday talk': 'tidak → nggak, saya → aku dalam obrolan sehari-hari', 'mengapa → kenapa': 'mengapa → kenapa', 'bagaimana → gimana': 'bagaimana → gimana', 'gue / lo is Jakarta street talk; use it only with friends': 'gue / lo itu bahasa gaul Jakarta; pakai hanya dengan teman', 'dong = come on · kok = really · deh = okay then; keep them light': 'dong = ayo · kok = kok begitu · deh = ya sudah; ucapkan ringan', 'me- + beli → membeli: the doer comes first': 'me- + beli → membeli: pelaku di depan', 'di- puts the thing first': 'di- menaruh barangnya di depan', 'ber- = doing it as an activity, no object': 'ber- = kegiatan, tanpa objek', '-kan = do it for someone / cause it': '-kan = melakukan untuk orang lain / menyebabkan', '-i points the action at a place or person': '-i mengarahkan tindakan ke tempat atau orang', 'pure a i u e o; r is one quick tap or a short roll': 'a i u e o yang murni; r satu getaran cepat atau getar pendek', 'jadi = so · kayak = like · gitu = that way': 'jadi = maka · kayak = seperti · gitu = begitu'}
EN = {'Báta pa ang anak ko, pero batà na ang mangga.': 'My child is still young, but the mango has already ripened.', 'Búkas na ang tindahan, bukás may bagong paninda.': 'The store is open now; tomorrow there will be new goods.', 'Walâ pang benta, hindî pa bukás.': "No sales yet; it isn't open yet.", 'Bumili si Aling Rosa ng bigas.': 'Aling Rosa bought rice.', 'Binili ni Aling Rosa ang bigas.': 'The rice was bought by Aling Rosa.', 'Bilhin mo na ang huling sardinas.': 'Go ahead and buy the last sardines.', 'Ibili mo ako ng kape.': 'Buy some coffee for me.', 'Bilhan mo si Mang Jun ng load.': 'Buy phone load from Mang Jun.', 'Magbebenta ako ng yelo bukas.': 'I will sell ice tomorrow.', 'Ubos na ang asukal, may mantika pa.': 'The sugar is all gone; there is still cooking oil.', 'Ang dami naman pala ng suki ngayon!': 'Oh, there are so many regular customers today!', 'Isa lang ba? Oo nga, isa lang.': 'Just one? Yes, really, just one.', 'Kasi parang kulang ang sukli, bali dalawang piso pa.': 'Because the change seems short; so, two more pesos.', 'Pero mura rito, presyo ng bigas ay tama.': "But it's cheap here; the price of rice is fair.", 'Saya tidak tahu. → Aku nggak tahu.': "I don't know.", 'Mengapa harganya naik? → Kenapa harganya naik?': 'Why did the price go up?', 'Bagaimana caranya? → Gimana caranya?': 'How do you do it?', 'Gue udah bayar, lo belum.': "I've already paid; you haven't.", 'Coba dong, murah kok, ambil aja deh.': "Come on, try it, it's really cheap, just take it.", 'Bu Sari membeli beras.': 'Mrs Sari buys rice.', 'Beras dibeli Bu Sari.': 'The rice is bought by Mrs Sari.', 'Bu Sari berjualan di pasar.': 'Mrs Sari sells at the market.', 'Tolong belikan saya kopi.': 'Please buy me a coffee.', 'Pak Budi mendatangi warung.': 'Mr Budi comes to the shop.', 'Rokok, roti, dan gula ada di rak.': 'Cigarettes, bread and sugar are on the shelf.', 'Jadi kayak gitu, harganya naik terus.': "So that's how it is; the price keeps going up."}
def build(rows, fn):
    out = []
    for title, text, tip in rows:
        say = text.split(" → ")[-1]
        words = [fn(w) for w in re.findall(r"[A-Za-zÀ-ÿ]+(?:-[A-Za-zÀ-ÿ]+)?", say)]
        loc = (TLT.get(title, (title, tip)) if fn is tl_word else (IDT.get(title, title), IDTIP.get(tip, tip)))
        if fn is tl_word and title == "Focus: object (-in)" and "Bilhin" in text: loc = ("Pokus sa bagay (-in)", "bili + -in → bilhin: lumilipat ang diin sa dulo")
        out.append({"t": title, "text": text, "say": say, "tip": tip, "tl": loc[0], "tip2": loc[1], "en": EN[text], "words": words})
    return out
if __name__ == "__main__":
    data = {"tl": build(TL, tl_word), "id": build(ID, id_word)}
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "data", "talk", "drills.json")
    json.dump(data, open(p, "w"), ensure_ascii=False, separators=(",", ":"))
    for lg in data:
        for d in data[lg][:4] + data[lg][-2:]:
            print(lg, " ".join("·".join(x.upper() if i == w["k"] else x for i, x in enumerate(w["s"])) for w in d["words"]))
