/* KELSON online shop page. Everything the page shows is inside the link itself (after the #),
 * so this page has no server, keeps no list of customers, and sends nothing to KELSON.
 * Orders and questions the chat cannot answer go straight to the store owner by chat or SMS. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const h = (tag, attrs, ...kids) => { const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v); }
    for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); return e; };
  const T = {
    en: { msOrder: "Order on Messenger", msCopied: "📋 Order copied. Paste it in the chat.", terms: "Terms: KELSON only makes this shop page. Orders, payments and deliveries are between you and the store. KELSON doesn't take, hold or check payments, and isn't liable for any scam, fraud, unpaid or undelivered order. Pay only a store you trust, and report a fake shop to the store's area officials or the police.", hiBack: "Hello! How can we help you today?", tyBack: "You're welcome! Anything else?", humanTxt: "Sure — tap below to talk to the owner directly:", search: "Search products", all: "All", add: "Add", order: "Send order", items: "item(s)", ask: "💬 Ask us", chatTitle: "Ask us", chatHi: "Hi! Ask about our hours, location, delivery, payment or any product price. If I'm not sure, I'll pass your question to the owner.", type: "Type your question", send: "Send", notSure: "I'm not sure about that one. Tap below to ask the owner directly — they will reply to you.", noProduct: "I couldn't find that product in our list. Tap below to ask the owner if they have it.", askOwner: "Ask the owner", copy: "Copy message", copied: "Copied", yourOrder: "Your order", name: "Your name (optional)", how: "Pickup or delivery", pickup: "Pickup", delivery: "Delivery", addr: "Delivery address", note: "Note (optional)", sendVia: "Send your order to the store:", total: "Total", empty: "No products found.", bad: "This shop link is incomplete. Please ask the store for a new link.", hours: "Hours", where: "Address", deliver: "Delivery", pay: "Payment", made: "Made with", priceNote: "Prices are set by the store and may change. The store confirms your order by chat.", yes: "Yes, we have", orderQ: "Order from your online shop", qFrom: "Question from your online shop", tryAsk: "You can ask, for example:", cartEmpty: "Add products first.", noContact: "This store has not added a chat number yet.", sms: "SMS", call: "Call", privacy: "Your order and questions go only to this store. This page keeps nothing." , shipQ: "How to get it", fee: "Fee", feeAsk: "fee from the courier", payQ: "How to pay", cash: "Cash", bank: "Bank transfer", payNote: "The store checks your payment itself. Your order is confirmed only when the store replies.", payPending: "Payment: to be checked by the store", slip: "Order slip · Not an official receipt", qrHelp: "Scan with any QR Ph app (bank or e-wallet), then send the screenshot in the chat.", bankHelp: "Send the screenshot of your transfer in the chat.", saveQr: "Save QR", acct: "Account name", acctNo: "Account no.", payWith: "Payment", shipBy: "Get it by", grand: "Total with fee" },
    tl: { msOrder: "Mag-order sa Messenger", msCopied: "📋 Nakopya ang order. I-paste sa chat.", terms: "Tuntunin: Gumagawa lang ang KELSON ng shop page na ito. Ang order, bayad at delivery ay sa pagitan mo at ng tindahan. Hindi tumatanggap, humahawak o sumusuri ng bayad ang KELSON, at walang pananagutan sa anumang scam, panloloko, hindi nabayaran o hindi naihatid na order. Magbayad lang sa tindahang pinagkakatiwalaan mo, at i-report ang pekeng shop sa barangay o pulis.", hiBack: "Hello po! Ano ang maitutulong namin?", tyBack: "Walang anuman! May iba pa po ba?", humanTxt: "Sige po — i-tap sa ibaba para makausap ang may-ari:", search: "Hanapin ang produkto", all: "Lahat", add: "Idagdag", order: "Ipadala ang order", items: "item", ask: "💬 Magtanong", chatTitle: "Magtanong", chatHi: "Hi! Magtanong tungkol sa oras, lugar, delivery, bayad o presyo ng produkto. Kung hindi ako sigurado, ipapasa ko sa may-ari.", type: "I-type ang tanong", send: "Ipadala", notSure: "Hindi ako sigurado diyan. I-tap sa ibaba para tanungin ang may-ari — sasagutin ka nila.", noProduct: "Wala sa listahan namin ang produktong iyan. I-tap sa ibaba para tanungin ang may-ari kung meron.", askOwner: "Tanungin ang may-ari", copy: "Kopyahin", copied: "Nakopya", yourOrder: "Ang order mo", name: "Pangalan mo (opsyonal)", how: "Pickup o delivery", pickup: "Pickup", delivery: "Delivery", addr: "Address para sa delivery", note: "Paalala (opsyonal)", sendVia: "Ipadala ang order sa tindahan:", total: "Kabuuan", empty: "Walang nahanap.", bad: "Kulang ang link ng tindahang ito. Humingi ng bagong link sa tindahan.", hours: "Oras", where: "Address", deliver: "Delivery", pay: "Bayad", made: "Gawa sa", priceNote: "Ang tindahan ang nagtatakda ng presyo at puwedeng magbago. Kukumpirmahin ng tindahan ang order mo sa chat.", yes: "Opo, meron kami", orderQ: "Order mula sa online shop mo", qFrom: "Tanong mula sa online shop mo", tryAsk: "Puwede mong itanong, halimbawa:", cartEmpty: "Magdagdag muna ng produkto.", noContact: "Wala pang chat number ang tindahang ito.", sms: "SMS", call: "Tumawag", privacy: "Sa tindahang ito lang mapupunta ang order at tanong mo. Walang iniimbak ang page na ito." , shipQ: "Paano makukuha", fee: "Bayad sa delivery", feeAsk: "bayad ayon sa courier", payQ: "Paano magbabayad", cash: "Cash", bank: "Bank transfer", payNote: "Ang tindahan mismo ang susuri ng bayad mo. Kumpirmado lang ang order kapag sumagot na ang tindahan.", payPending: "Bayad: susuriin pa ng tindahan", slip: "Order slip · Hindi opisyal na resibo", qrHelp: "I-scan gamit ang kahit anong QR Ph app (bangko o e-wallet), tapos ipadala ang screenshot sa chat.", bankHelp: "Ipadala ang screenshot ng transfer sa chat.", saveQr: "I-save ang QR", acct: "Pangalan ng account", acctNo: "Account no.", payWith: "Bayad", shipBy: "Makukuha sa", grand: "Total kasama ang delivery" },
    id: { msOrder: "Pesan lewat Messenger", msCopied: "📋 Pesanan disalin. Tempel di chat.", terms: "Ketentuan: KELSON hanya membuat halaman toko ini. Pesanan, pembayaran dan pengiriman adalah urusan Anda dan toko. KELSON tidak menerima, menyimpan atau memeriksa pembayaran, dan tidak bertanggung jawab atas penipuan, pesanan yang tidak dibayar atau tidak dikirim. Bayar hanya ke toko yang Anda percaya, dan laporkan toko palsu ke aparat setempat atau polisi.", hiBack: "Halo! Ada yang bisa kami bantu?", tyBack: "Sama-sama! Ada lagi?", humanTxt: "Baik, tekan di bawah untuk bicara langsung dengan pemilik:", search: "Cari produk", all: "Semua", add: "Tambah", order: "Kirim pesanan", items: "barang", ask: "💬 Tanya kami", chatTitle: "Tanya kami", chatHi: "Halo! Tanya soal jam buka, alamat, pengiriman, pembayaran, atau harga barang. Kalau saya belum yakin, pertanyaan Anda saya teruskan ke pemilik.", type: "Ketik pertanyaan Anda", send: "Kirim", notSure: "Saya belum yakin soal itu. Tekan di bawah untuk bertanya langsung ke pemilik — mereka akan membalas.", noProduct: "Barang itu tidak ada di daftar kami. Tekan di bawah untuk tanya pemilik apakah ada.", askOwner: "Tanya pemilik", copy: "Salin pesan", copied: "Tersalin", yourOrder: "Pesanan Anda", name: "Nama Anda (opsional)", how: "Ambil sendiri atau diantar", pickup: "Ambil sendiri", delivery: "Diantar", addr: "Alamat pengiriman", note: "Catatan (opsional)", sendVia: "Kirim pesanan ke toko:", total: "Total", empty: "Tidak ada produk.", bad: "Link toko ini tidak lengkap. Minta link baru ke toko.", hours: "Jam buka", where: "Alamat", deliver: "Pengiriman", pay: "Pembayaran", made: "Dibuat dengan", priceNote: "Harga ditentukan toko dan bisa berubah. Toko akan mengonfirmasi pesanan lewat chat.", yes: "Ya, ada", orderQ: "Pesanan dari toko online Anda", qFrom: "Pertanyaan dari toko online Anda", tryAsk: "Contoh pertanyaan:", cartEmpty: "Tambahkan produk dulu.", noContact: "Toko ini belum menambahkan nomor chat.", sms: "SMS", call: "Telepon", privacy: "Pesanan dan pertanyaan Anda hanya dikirim ke toko ini. Halaman ini tidak menyimpan apa pun." , shipQ: "Cara pengambilan", fee: "Ongkir", feeAsk: "ongkir dari kurir", payQ: "Cara bayar", cash: "Tunai", bank: "Transfer bank", payNote: "Toko sendiri yang memeriksa pembayaran Anda. Pesanan baru pasti setelah toko membalas.", payPending: "Pembayaran: akan diperiksa toko", slip: "Slip pesanan · Bukan struk resmi", qrHelp: "Pindai dengan aplikasi QR mana pun, lalu kirim tangkapan layar di chat.", bankHelp: "Kirim tangkapan layar transfer di chat.", saveQr: "Simpan QR", acct: "Nama rekening", acctNo: "No. rekening", payWith: "Pembayaran", shipBy: "Diambil lewat", grand: "Total dengan ongkir" },
    ur: { msOrder: "Order on Messenger", msCopied: "📋 Order copied. Paste it in the chat.", terms: "Terms: KELSON only makes this shop page. Orders, payments and deliveries are between you and the store. KELSON doesn't take, hold or check payments, and isn't liable for any scam, fraud, unpaid or undelivered order.", hiBack: "السلام علیکم! ہم آپ کی کیا مدد کر سکتے ہیں؟", tyBack: "کوئی بات نہیں! اور کچھ؟", humanTxt: "ضرور — مالک سے براہِ راست بات کرنے کے لیے نیچے دبائیں:", search: "مصنوعات تلاش کریں", all: "سب", add: "شامل کریں", order: "آرڈر بھیجیں", items: "اشیاء", ask: "💬 پوچھیں", chatTitle: "ہم سے پوچھیں", chatHi: "سلام! اوقات، پتہ، ڈیلیوری، ادائیگی یا کسی چیز کی قیمت کے بارے میں پوچھیں۔ اگر مجھے یقین نہ ہو تو آپ کا سوال مالک تک پہنچا دوں گا۔", type: "اپنا سوال لکھیں", send: "بھیجیں", notSure: "اس بارے میں مجھے یقین نہیں۔ نیچے دبا کر براہِ راست مالک سے پوچھیں — وہ جواب دیں گے۔", noProduct: "یہ چیز ہماری فہرست میں نہیں ملی۔ نیچے دبا کر مالک سے پوچھیں۔", askOwner: "مالک سے پوچھیں", copy: "پیغام کاپی کریں", copied: "کاپی ہو گیا", yourOrder: "آپ کا آرڈر", name: "آپ کا نام (اختیاری)", how: "خود لیں یا ڈیلیوری", pickup: "خود لیں", delivery: "ڈیلیوری", addr: "ڈیلیوری کا پتہ", note: "نوٹ (اختیاری)", sendVia: "اپنا آرڈر دکان کو بھیجیں:", total: "کل", empty: "کچھ نہیں ملا۔", bad: "اس دکان کا لنک نامکمل ہے۔ دکان سے نیا لنک مانگیں۔", hours: "اوقات", where: "پتہ", deliver: "ڈیلیوری", pay: "ادائیگی", made: "بنایا گیا", priceNote: "قیمتیں دکان طے کرتی ہے اور بدل سکتی ہیں۔ دکان چیٹ پر آپ کے آرڈر کی تصدیق کرے گی۔", yes: "جی ہاں، دستیاب ہے", orderQ: "آپ کی آن لائن دکان سے آرڈر", qFrom: "آپ کی آن لائن دکان سے سوال", tryAsk: "مثال کے طور پر پوچھیں:", cartEmpty: "پہلے چیزیں شامل کریں۔", noContact: "اس دکان نے ابھی چیٹ نمبر نہیں دیا۔", sms: "SMS", call: "کال", privacy: "آپ کا آرڈر اور سوال صرف اسی دکان کو جاتے ہیں۔ یہ صفحہ کچھ محفوظ نہیں کرتا۔" , shipQ: "How to get it", fee: "Fee", feeAsk: "fee from the courier", payQ: "How to pay", cash: "Cash", bank: "Bank transfer", payNote: "The store checks your payment itself. Your order is confirmed only when the store replies.", payPending: "Payment: to be checked by the store", slip: "Order slip · Not an official receipt", qrHelp: "Scan with any QR app, then send the screenshot in the chat.", bankHelp: "Send the screenshot of your transfer in the chat.", saveQr: "Save QR", acct: "Account name", acctNo: "Account no.", payWith: "Payment", shipBy: "Get it by", grand: "Total with fee" },
  };
  // order chat (owner, 2026-12-22): a live shop takes the order itself and gives the buyer a private chat with the store
  const OC = {
    en: { place: "✅ Place order", placing: "Sending…", placed: "Order sent!", orNot: "Or send it by chat instead:", mine: "📦 My orders", track: "Order", st: { new: "Sent: waiting for the store", seen: "Accepted by the store", ready: "Ready: for pickup or on the way", done: "Done", cancelled: "Cancelled by the store" },
      chat: "Chat with the store", say: "Message the store…", send: "Send", none: "No messages yet. Ask the store anything about this order.", you: "You", store: "Store", fail: "Couldn't send. Check your internet and try again.", busy: "Too many orders right now. Try again in a while.", noShop: "This shop isn't taking orders right now.", keep: "Keep this page: your order and chat are saved in this browser.", noOrders: "No orders yet in this browser." },
    tl: { place: "✅ I-order na", placing: "Ipinapadala…", placed: "Naipadala ang order!", orNot: "O ipadala sa chat:", mine: "📦 Mga order ko", track: "Order", st: { new: "Naipadala: hinihintay ang tindahan", seen: "Tinanggap ng tindahan", ready: "Handa na: kunin o paparating na", done: "Tapos na", cancelled: "Kinansela ng tindahan" },
      chat: "Kausapin ang tindahan", say: "Mensahe sa tindahan…", send: "Ipadala", none: "Wala pang mensahe. Itanong sa tindahan ang tungkol sa order.", you: "Ikaw", store: "Tindahan", fail: "Hindi naipadala. Tingnan ang internet at subukan ulit.", busy: "Maraming order ngayon. Subukan ulit mamaya.", noShop: "Hindi tumatanggap ng order ang shop ngayon.", keep: "Nasa browser na ito ang order at chat mo.", noOrders: "Wala pang order sa browser na ito." },
    id: { place: "✅ Pesan sekarang", placing: "Mengirim…", placed: "Pesanan terkirim!", orNot: "Atau kirim lewat chat:", mine: "📦 Pesanan saya", track: "Pesanan", st: { new: "Terkirim: menunggu toko", seen: "Diterima toko", ready: "Siap: ambil atau sedang diantar", done: "Selesai", cancelled: "Dibatalkan toko" },
      chat: "Chat dengan toko", say: "Pesan untuk toko…", send: "Kirim", none: "Belum ada pesan. Tanyakan apa saja soal pesanan ini.", you: "Anda", store: "Toko", fail: "Gagal mengirim. Cek internet lalu coba lagi.", busy: "Terlalu banyak pesanan. Coba lagi nanti.", noShop: "Toko ini sedang tidak menerima pesanan.", keep: "Pesanan dan chat Anda tersimpan di browser ini.", noOrders: "Belum ada pesanan di browser ini." } };
  let oc = OC.en;
  let lang = "en", t = T.en, D = null; const cart = new Map(); let cat = -1, query = "";
  const b64u = (s) => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  async function decode(hash) {
    const raw = hash.replace(/^#/, ""); if (raw.length < 3) throw new Error("empty");
    const kind = raw[0], bytes = b64u(raw.slice(1));
    let text;
    if (kind === "z") text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    else if (kind === "j") text = new TextDecoder().decode(bytes);
    else throw new Error("format");
    const d = JSON.parse(text); if (!d || d.v !== 1 || typeof d.n !== "string") throw new Error("version"); return d;
  }
  const str = (x, max) => (typeof x === "string" ? x.slice(0, max || 400) : "");
  const money = (c) => (D.cur || "₱") + ((c || 0) / 100).toLocaleString(D.loc || "en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const okImg = (u) => typeof u === "string" && /^https:\/\/[^\s"'<>]+$/.test(u);
  const products = () => (Array.isArray(D.p) ? D.p : []).map((r, i) => ({ i, n: str(r[0], 120), p: Math.max(0, Math.round(+r[1] || 0)), c: +r[2] || 0, img: okImg(r[3]) ? r[3] : "", u: str(r[4], 12) })).filter((x) => x.n);
  const digits = (s) => String(s || "").replace(/[^\d]/g, "");
  const msName = (raw) => { let v = String(raw || "").trim(); // same rules as the app (kwaderno-mvp.html msName)
    const m = v.match(/(?:facebook\.com|fb\.com|fb\.me|m\.me|messenger\.com\/t)\/+(?:profile\.php\?id=(\d+)|pages\/[^/?#]+\/(\d{6,})|([A-Za-z0-9.]+))/i);
    if (m) v = m[1] || m[2] || m[3] || ""; else if (/[/:]/.test(v)) v = "";
    v = v.replace(/[^A-Za-z0-9.]/g, "");
    return /^(profile\.php|pages|groups|share|people|messages|watch|events|marketplace|login|home\.php)?$/i.test(v) ? "" : v; };
  function contactLinks(text) {
    const ct = D.ct || {}, enc = encodeURIComponent(text), out = [];
    const wa = ct.mo ? "" : digits(ct.wa); if (wa.length >= 8) out.push(h("a", { href: `https://wa.me/${wa}?text=${enc}`, target: "_blank", rel: "noopener" }, "WhatsApp"));
    // Messenger (owner, 2026-12-21): Messenger often drops the typed text, so the order is copied first and the customer pastes it.
    // "Messenger only" (ct.mo) shows one big button and no WhatsApp or SMS.
    const ms = msName(ct.ms), msNote = h("div", { class: "small", id: "msCopied", hidden: true, style: "text-align:center;font-weight:600", text: t.msCopied });
    if (ms) { const a = h("a", { href: `https://m.me/${ms}?text=${enc}`, target: "_blank", rel: "noopener", id: "msGo", style: ct.mo ? "display:block;text-align:center;font-weight:700;font-size:1.05rem;padding:13px" : null,
      onclick: () => { try { navigator.clipboard.writeText(text).then(() => { msNote.hidden = false; }, () => {}); } catch { /* ignore */ } } }, ct.mo ? "💬 " + t.msOrder : "Messenger");
      if (ct.mo) out.length = 0; out.push(a); }
    const sm = ct.mo ? "" : String(ct.sms || "").replace(/[^\d+]/g, ""); if (sm.length >= 7) out.push(h("a", { href: `sms:${sm}?&body=${enc}` }, t.sms));
    const copy = h("button", { type: "button", onclick: async () => { try { await navigator.clipboard.writeText(text); copy.textContent = t.copied; } catch { /* ignore */ } } }, t.copy);
    return h("div", { class: "grid", style: "gap:8px;grid-template-columns:1fr" }, out.length ? h("div", { class: "contact" }, out) : h("div", { class: "muted small", text: t.noContact }), msNote, copy);
  }
  function openDlg(title, body) { $("#dt").textContent = title; $("#dbody").replaceChildren(body); const d = $("#dlg"); if (!d.open) d.showModal(); }
  function cartTotal() { let tot = 0, n = 0; const P = products(); for (const [i, q] of cart) { const p = P[i]; if (p) { tot += p.p * q; n += q; } } return { tot, n }; }
  function drawCart() { const { tot, n } = cartTotal(); $("#cartbar").hidden = !n; $("#ctotal").textContent = money(tot); $("#ccount").textContent = `${n} ${t.items}`; }
  function qtyBox(p) {
    const box = h("div", { class: "qty" }); const draw = () => { const q = cart.get(p.i) || 0;
      box.replaceChildren(...[q ? h("button", { type: "button", "aria-label": "−", onclick: () => { q <= 1 ? cart.delete(p.i) : cart.set(p.i, q - 1); draw(); drawCart(); } }, "−") : null,
        q ? h("b", { text: String(q) }) : null,
        h("button", { type: "button", class: q ? "" : "primary", onclick: () => { cart.set(p.i, q + 1); draw(); drawCart(); } }, q ? "+" : t.add)].filter(Boolean)); }; // native replaceChildren would print "null"
    draw(); return box;
  }
  function initials(n) { const w = n.replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter(Boolean); return ((w[0] || "?")[0] + ((w[1] || "")[0] || "")).toUpperCase(); }
  function drawList() {
    const q = KelsonFAQ.norm(query), list = products().filter((p) => (cat < 0 || p.c === cat) && (!q || KelsonFAQ.norm(p.n).includes(q)));
    const grid = $("#plist"); if (!grid) return;
    grid.replaceChildren(...(list.length ? list.map((p) => h("div", { class: "p" },
      h("div", { class: "img" }, p.img ? h("img", { src: p.img, alt: p.n, loading: "lazy", referrerpolicy: "no-referrer", onerror: (e) => { e.target.replaceWith(initials(p.n)); } }) : initials(p.n)),
      h("div", { class: "n", text: p.n }), h("div", { class: "pr", text: money(p.p) + (p.u && p.u !== "pc" ? " / " + p.u : "") }), qtyBox(p))) : [h("div", { class: "empty", text: t.empty })]));
  }
  function info() {
    const rows = [[t.hours, D.h], [t.where, D.ad], [t.deliver, [ships().map((x) => x.n).join(" · "), str(D.dl, 300)].filter(Boolean).join(" — ")], [t.pay, [pays().map((x) => x.k.startsWith("bank") ? t.bank : x.l).filter((x, i, a) => a.indexOf(x) === i).join(" · "), str(D.py, 300)].filter(Boolean).join(" — ")]].filter(([, v]) => v);
    return rows.length || D.nt ? h("div", { class: "p", style: "margin:12px 0" }, D.nt ? h("div", { text: str(D.nt, 400) }) : null,
      rows.map(([k, v]) => h("div", { class: "small" }, h("b", { text: k + ": " }), str(v, 300)))) : null;
  }
  function render() {
    $("#sname").textContent = str(D.n, 80); document.title = str(D.n, 80);
    const cats = Array.isArray(D.cats) ? D.cats.map((c) => str(c, 40)) : [];
    $("#ssub").textContent = [str(D.ad, 80), D.h ? "⏰ " + str(D.h, 60) : ""].filter(Boolean).join(" · ");
    const chips = h("div", { class: "chips", role: "group" }, [[-1, t.all], ...cats.map((c, i) => [i, c])].map(([i, l]) => h("button", { type: "button", class: "chip", "aria-pressed": String(cat === i), onclick: () => { cat = i; render(); } }, l)));
    const search = h("input", { type: "search", placeholder: t.search, value: query, "aria-label": t.search, oninput: (e) => { query = e.target.value; drawList(); } });
    $("#main").replaceChildren(...[info(), h("div", { class: "bar" }, search), cats.length > 1 ? chips : null, h("div", { class: "grid", id: "plist", style: "margin-top:10px" }), h("p", { class: "muted small", text: t.priceNote })].filter(Boolean)); // an empty info box was shown as "null"
    drawList(); drawCart();
    $("#orderBtn").textContent = t.order; const ask = $("#askBtn"); ask.textContent = t.ask; ask.hidden = false;
    $("#foot").replaceChildren(h("div", { text: t.privacy }), h("div", { id: "shopTerms", style: "margin-top:6px", text: "📜 " + t.terms }), h("div", { style: "margin-top:6px" }, `${t.made} ${D.b === "KWADERNO" ? "KWADERNO" : "KELSON"}`));
  }
  // delivery choices and payments set by the store (D.do, D.pm); anything malformed is skipped
  const ships = () => (Array.isArray(D.do) ? D.do : []).map((r) => ({ n: str(r?.[0], 60), f: r?.[1] == null ? null : Math.max(0, Math.round(+r[1] || 0)) })).filter((x) => x.n).slice(0, 6);
  const pays = () => { const pm = D.pm && typeof D.pm === "object" ? D.pm : {}; const qr = typeof pm.qr === "string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(pm.qr) && pm.qr.length < 150000 ? pm.qr : "";
    const bk = (Array.isArray(pm.bk) ? pm.bk : []).map((b) => ({ b: str(b?.[0], 40), a: str(b?.[1], 60), n: str(b?.[2], 34) })).filter((b) => b.n).slice(0, 3);
    return [...(pm.cod === 0 ? [] : [{ k: "cash", l: t.cash }]), ...(qr ? [{ k: "qr", l: "QR Ph", qr }] : []), ...bk.map((b, i) => ({ k: "bank" + i, l: `${t.bank}: ${b.b || ""}`.trim(), bk: b }))]; };
  function orderText(form) {
    const P = products(), lines = [...cart].map(([i, q]) => { const p = P[i]; return p ? `• ${q} × ${p.n} — ${money(p.p * q)}` : ""; }).filter(Boolean);
    const { tot } = cartTotal();
    const sh = form.ship, fee = sh && sh.f ? sh.f : 0;
    return [`🛒 ${t.orderQ} (${str(D.n, 80)})`, ...lines, `${t.total}: ${money(tot)}`, sh ? `${t.shipBy}: ${sh.n}${sh.f == null ? ` (${t.feeAsk})` : sh.f ? ` (+${money(sh.f)})` : ""}` : "", fee ? `${t.grand}: ${money(tot + fee)}` : "", form.pay ? `${t.payWith}: ${form.pay.l}` : "", form.pay && form.pay.k !== "cash" ? `⚠️ ${t.payPending}` : "", form.name ? `${t.name.replace(/ \(.*\)$/, "")}: ${form.name}` : "", sh ? "" : `${t.how}: ${form.how === "delivery" ? t.delivery : t.pickup}`, (sh ? !/pickup|tindahan|ambil/i.test(sh.n) : form.how === "delivery") && form.addr ? `${t.addr}: ${form.addr}` : "", form.note ? `${t.note.replace(/ \(.*\)$/, "")}: ${form.note}` : "", `— ${t.slip}`].filter(Boolean).join("\n");
  }
  function openOrder() {
    if (!cartTotal().n) return;
    const S = ships(), PY = pays(), payOut = h("div", { id: "payOut" });
    const form = { name: "", how: "pickup", addr: "", note: "", ship: S[0] || null, pay: PY[0] || null }; const out = h("div");
    const payBox = () => { const p = form.pay;
      payOut.replaceChildren(...(!p ? [] : p.qr ? [h("img", { src: p.qr, alt: "QR Ph", style: "width:min(240px,70vw);display:block;margin:6px auto;background:#fff;border-radius:10px;padding:6px" }),
        h("a", { href: p.qr, download: "qr-ph.png", class: "small", style: "display:block;text-align:center" }, t.saveQr), h("div", { class: "muted small", text: t.qrHelp })]
        : p.bk ? [h("div", { class: "p small" }, ...[[t.bank, p.bk.b], [t.acct, p.bk.a], [t.acctNo, p.bk.n]].filter(([, v]) => v).map(([k, v]) => h("div", { class: "line" }, h("span", { text: k }), h("b", { text: v }))),
          h("button", { type: "button", onclick: async (e) => { try { await navigator.clipboard.writeText(p.bk.n); e.target.textContent = t.copied; } catch { /* ignore */ } } }, t.copy + " " + t.acctNo)), h("div", { class: "muted small", text: t.bankHelp })] : []));
      if (p && p.k !== "cash") payOut.prepend(h("div", { class: "muted small", id: "payNote", text: "⚠️ " + t.payNote })); };
    const placeBtn = D.live ? h("button", { type: "button", class: "primary", id: "placeOrder", style: "width:100%;padding:13px;font-weight:700;font-size:1.05rem", onclick: () => placeOrder(form, placeBtn) }, oc.place) : null;
    const redraw = () => out.replaceChildren(...(placeBtn ? [placeBtn, h("div", { class: "small muted", style: "margin-top:8px", text: oc.orNot })] : [h("div", { class: "small", text: t.sendVia })]), contactLinks(orderText(form)));
    const P = products();
    const body = h("div", { class: "grid", style: "gap:10px;grid-template-columns:1fr" },
      h("div", {}, [...cart].map(([i, q]) => h("div", { class: "line small" }, h("span", { text: `${q} × ${P[i]?.n || ""}` }), h("b", { text: money((P[i]?.p || 0) * q) }))), h("div", { class: "line", style: "margin-top:6px" }, h("b", { text: t.total }), h("b", { text: money(cartTotal().tot) }))),
      h("input", { placeholder: t.name, maxlength: 60, oninput: (e) => { form.name = e.target.value.trim(); redraw(); } }),
      S.length ? h("label", { class: "small" }, h("b", { text: t.shipQ }), h("select", { id: "shipSel", "aria-label": t.shipQ, onchange: (e) => { form.ship = S[+e.target.value]; addr.hidden = /pickup|tindahan|ambil/i.test(form.ship.n); redraw(); } },
        S.map((x, i) => h("option", { value: String(i) }, `${x.n} — ${x.f == null ? t.feeAsk : x.f ? "+" + money(x.f) : "₱0".replace("₱", D.cur || "₱")}`))))
      : h("select", { "aria-label": t.how, onchange: (e) => { form.how = e.target.value; addr.hidden = form.how !== "delivery"; redraw(); } }, h("option", { value: "pickup" }, t.pickup), h("option", { value: "delivery" }, t.delivery)),
      PY.length ? h("label", { class: "small" }, h("b", { text: t.payQ }), h("select", { id: "paySel", "aria-label": t.payQ, onchange: (e) => { form.pay = PY[+e.target.value]; payBox(); redraw(); } }, PY.map((x, i) => h("option", { value: String(i) }, x.l)))) : null,
      payOut,
      null, h("textarea", { placeholder: t.note, rows: 2, maxlength: 300, oninput: (e) => { form.note = e.target.value.trim(); redraw(); } }), out);
    const addr = h("input", { placeholder: t.addr, maxlength: 200, hidden: S.length ? /pickup|tindahan|ambil/i.test(S[0].n) : true, oninput: (e) => { form.addr = e.target.value.trim(); redraw(); } });
    body.insertBefore(addr, body.children[3]); payBox();
    redraw(); openDlg(t.yourOrder, body);
  }
  const myOrders = () => { try { const a = JSON.parse(localStorage.getItem("kw-myorders") || "[]"); return Array.isArray(a) ? a.filter((o) => o && /^[0-9a-f-]{36}$/.test(o.id) && /^[0-9a-f]{48}$/.test(o.tok)) : []; } catch { return []; } };
  const saveMine = (a) => { try { localStorage.setItem("kw-myorders", JSON.stringify(a.slice(-20))); } catch { /* private window: the order still went through */ } };
  const rpc = async (fn, body) => { const r = await fetch(HUB.url + "/rest/v1/rpc/" + fn, { method: "POST", headers: { apikey: HUB.key, "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(new Error(j.message || "HTTP " + r.status), { code: /too_many|busy|no_shop|slow_down|no_order/.exec(j.message || "")?.[0] || r.status }); }
    const txt = await r.text(); return txt ? JSON.parse(txt) : null; };
  async function placeOrder(form, btn) {
    const P = products(), items = [...cart].map(([i, q]) => [P[i]?.n, q]).filter((x) => x[0]);
    const sh = form.ship, how = sh ? (/pickup|tindahan|ambil/i.test(sh.n) ? "pickup" : "delivery") : form.how;
    const note = [sh ? `${t.shipBy}: ${sh.n}${sh.f ? " (+" + money(sh.f) + ")" : ""}` : "", form.pay ? `${t.payWith}: ${form.pay.l}` : "", form.note].filter(Boolean).join(" · ").slice(0, 300);
    btn.disabled = true; btn.textContent = oc.placing;
    try { const r = await rpc("kw_shop_order", { p_slug: D.live, p_order: { items, name: form.name, how, addr: form.addr, note } });
      saveMine([...myOrders(), { s: D.live, n: str(D.n, 80), id: r.id, tok: r.tok, no: r.no, at: Date.now() }]);
      cart.clear(); drawCart(); drawList(); drawMine(); openTrack(r.id); }
    catch (e) { btn.disabled = false; btn.textContent = oc.place; btn.after(h("div", { class: "small err", text: e.code === "too_many" || e.code === "busy" ? oc.busy : e.code === "no_shop" ? oc.noShop : oc.fail })); }
  }
  let trackTimer = 0;
  function openTrack(id) {
    const o = myOrders().find((x) => x.id === id); if (!o) return;
    const head = h("div"), msgs = h("div", { class: "msgs", id: "ocMsgs", "aria-live": "polite", style: "max-height:42vh" }), err = h("div", { class: "small err" });
    let seen = -1;
    const draw = (d) => { const st = oc.st[d.status] || d.status;
      head.replaceChildren(h("div", { class: "p", id: "ocStatus", style: "font-weight:700" }, `${oc.track} #${d.no} · ${st}`),
        h("div", { class: "small", style: "margin:6px 0" }, ...(d.items || []).map((x) => h("div", { class: "line" }, h("span", { text: `${x[1]} × ${str(x[0], 120)}` }), h("b", { text: money(x[1] * x[2]) }))),
          h("div", { class: "line" }, h("b", { text: t.total }), h("b", { text: money(d.total) }))));
      if ((d.msgs || []).length === seen) return; seen = (d.msgs || []).length;
      msgs.replaceChildren(...(seen ? d.msgs.map((m) => h("div", { class: "m " + (m.by === "buyer" ? "me" : "bot") }, h("div", { class: "small muted", text: m.by === "buyer" ? oc.you : oc.store }), str(m.t, 500))) : [h("div", { class: "muted small", text: oc.none })]));
      msgs.scrollTop = msgs.scrollHeight; };
    const load = async () => { try { const d = await rpc("kw_shop_track", { p_id: o.id, p_tok: o.tok }); if (d) { err.textContent = ""; draw(d); } } catch { err.textContent = oc.fail; } };
    const input = h("input", { placeholder: oc.say, maxlength: 500, id: "ocIn", "aria-label": oc.say, enterkeyhint: "send" });
    const send = async () => { const v = input.value.trim(); if (!v) return; input.value = ""; try { await rpc("kw_shop_buyer_say", { p_id: o.id, p_tok: o.tok, p_text: v }); await load(); } catch { input.value = v; err.textContent = oc.fail; } };
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); send(); } });
    openDlg(`${oc.track} #${o.no}`, h("div", { class: "grid", style: "gap:10px;grid-template-columns:1fr" }, head, h("b", { class: "small", text: oc.chat }), msgs,
      h("div", { class: "row" }, input, h("button", { type: "button", class: "primary", id: "ocSend", onclick: send }, oc.send)), err, h("div", { class: "muted small", text: oc.keep })));
    clearInterval(trackTimer); load(); trackTimer = setInterval(() => { if (!$("#dlg").open || !document.getElementById("ocMsgs")) { clearInterval(trackTimer); return; } if (!document.hidden) load(); }, 5000);
  }
  function drawMine() {
    let b = document.getElementById("mineBtn"); const list = D && D.live ? myOrders().filter((o) => o.s === D.live) : [];
    if (!list.length) { if (b) b.remove(); return; }
    if (!b) { b = h("button", { type: "button", id: "mineBtn", class: "fab", style: "bottom:auto;top:12px;inset-inline-end:12px" }); document.body.append(b);
      b.addEventListener("click", () => { const l = myOrders().filter((o) => o.s === D.live).reverse();
        openDlg(oc.mine, h("div", { class: "grid", style: "gap:8px;grid-template-columns:1fr" }, ...(l.length ? l.map((o) => h("button", { type: "button", onclick: () => openTrack(o.id) }, `${oc.track} #${o.no} · ${new Date(o.at).toLocaleString(D.loc || "en-PH")}`)) : [h("div", { class: "muted", text: oc.noOrders })]))); }); }
    b.textContent = `${oc.mine} (${list.length})`;
  }
  function faqs() { return (Array.isArray(D.f) ? D.f : []).map((f) => ({ q: str(f.q, 200), a: str(f.a, 800), alt: Array.isArray(f.alt) ? f.alt.map((x) => str(x, 200)) : [], topic: str(f.topic, 20), intent: str(f.intent, 20) || undefined })).filter((f) => f.q && f.a); }
  // KELSON meaning model: a small neural network that runs on this phone (about 1 MB, loaded once when the chat opens)
  let ai = null; const loadAi = () => (window.KelsonMeaning ? KelsonMeaning.get("kelson-meaning.json").then((m) => { ai = m; }) : Promise.resolve());
  function openChat() { loadAi();
    const msgs = h("div", { class: "msgs", "aria-live": "polite" });
    const say = (who, node) => { msgs.append(h("div", { class: "m " + who }, node)); msgs.scrollTop = msgs.scrollHeight; };
    const F = faqs(), P = products();
    const reply = (q) => {
      say("me", q); const r = KelsonFAQ.answer(q, F, P, { ai });
      if (r.kind === "faq") say("bot", r.faq.a);
      else if (r.kind === "smalltalk") say("bot", r.intent === "thanks" ? t.tyBack : t.hiBack);
      else if (r.kind === "human") say("bot", h("div", { class: "grid", style: "gap:8px;grid-template-columns:1fr" }, h("div", { text: t.humanTxt }), contactLinks(`❓ ${t.qFrom} (${str(D.n, 80)}):\n${q}`)));
      else if (r.kind === "product") say("bot", h("div", {}, h("div", { text: t.yes + ":" }), r.products.map((p) => h("div", { class: "line", style: "gap:12px" }, h("span", { text: p.n }), h("b", { text: money(p.p) })))));
      else say("bot", h("div", { class: "grid", style: "gap:8px;grid-template-columns:1fr" }, h("div", { text: r.reason === "product" ? t.noProduct : t.notSure }), h("b", { class: "small", text: t.askOwner + ":" }), contactLinks(`❓ ${t.qFrom} (${str(D.n, 80)}):\n${q}`)));
    };
    say("bot", t.chatHi);
    const ex = F.slice(0, 4).map((f) => h("button", { type: "button", class: "chip", onclick: () => reply(f.q) }, f.q));
    const input = h("input", { placeholder: t.type, maxlength: 300, "aria-label": t.type, enterkeyhint: "send" });
    const send = () => { const q = input.value.trim(); if (!q) return; input.value = ""; reply(q); input.focus(); };
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); send(); } });
    openDlg(t.chatTitle, h("div", { class: "grid", style: "gap:10px;grid-template-columns:1fr" }, msgs, ex.length ? h("div", { class: "small muted", text: t.tryAsk }) : null, ex.length ? h("div", { class: "chips", style: "flex-wrap:wrap" }, ex) : null, h("div", { class: "row" }, input, h("button", { type: "button", class: "primary", onclick: send }, t.send))));
    setTimeout(() => input.focus(), 50);
  }
  $("#dclose").addEventListener("click", () => $("#dlg").close());
  $("#orderBtn").addEventListener("click", openOrder);
  $("#askBtn").addEventListener("click", openChat);
  const HUB = { url: "https://njzuhthfvlaapzgzosbu.supabase.co", key: "sb_publishable_MQSK8Hrfm1-cY-r-ZJFvIw_jlE48Bvd" };
  async function live(slug) {
    $("#sname").textContent = "…";
    const r = await fetch(HUB.url + "/rest/v1/rpc/kw_shop_get", { method: "POST", headers: { apikey: HUB.key, "content-type": "application/json" }, body: JSON.stringify({ p_slug: slug }), cache: "no-store" });
    const j = r.ok ? await r.json() : null; if (!j || typeof j !== "object" || !Array.isArray(j.p)) throw new Error("no shop"); return j;
  }
  async function start() {
    // short link (owner, 2026-12-21): shop?<store-name> with no # reads the store's list from KELSON online (public read, nothing sent about the visitor)
    // …/nena-store (Cloudflare or GitHub serve this page as 404.html for a name that isn't a file) or …/shop?nena-store
    const seg = decodeURIComponent(location.pathname.split("/").filter(Boolean).pop() || "");
    const q0 = decodeURIComponent(location.search.slice(1).split("&")[0] || ""); // Facebook and others add ?fbclid=…: a part with "=" is never the store name
    const slug = ((q0.includes("=") ? "" : q0) || (/\.html?$/i.test(seg) || seg === "shop" ? "" : seg)).toLowerCase();
    try { if (location.hash.length < 3 && /^[a-z0-9][a-z0-9-]{1,39}$/.test(slug)) D = await live(slug); else D = await decode(location.hash); }
    catch { $("#sname").textContent = "Online shop"; $("#main").replaceChildren(h("p", { class: "empty err", text: T.en.bad + " · " + T.tl.bad })); return; }
    lang = T[D.lg] ? D.lg : "en"; t = T[lang]; document.documentElement.lang = lang; if (lang === "ur") document.documentElement.dir = "rtl";
    oc = OC[lang] || OC.en; cart.clear(); render(); drawMine();
  }
  window.addEventListener("hashchange", start);
  start();
})();
