#!/usr/bin/env python3
"""KELSON business knowledge (owner, 2026-12-23: "build a full knowledge professional advance marketing, finance, accounting, sales,
logistics, data analysis, data science, advance business, advance risk management … self learning … if phone can't handle put it super admin").
Small, checked, public know-how for small stores, in English, Tagalog (Taglish triggers too) and Bahasa Indonesia. It lives ON THE PHONE
(offline, matched by words like the app FAQ). Deeper or store-specific questions go to the Super Admin desktop's Gemma 4 (online) and the
answer comes back to the app. General guidance only: not legal, tax or financial advice; rules differ by place.
Run: python3 data/kelson-faq/build_bizkb.py  ->  data/kelson-faq/biz-kb.json"""
import json, os

E = []
def B(topic, t, q, qtl, qid, a, atl, aid, alt=()):
    E.append({"id": "B%03d" % (len(E) + 1), "s": topic, "t": t.split(), "q": q, "tl": qtl, "qid": qid, "alt": list(alt),
              "a": [a], "atl": [atl], "aid": [aid]})

T = "marketing"
B(T, "marketing customers attract more customer dagdag suki pelanggan tambah", "How do I get more customers?", "Paano dumami ang customer ko?", "Bagaimana cara menambah pelanggan?",
  "Know who buys (nearby families, workers, students), stock what they ask for, keep the store bright and clean, and give regulars a reason to return: fair prices on everyday items, credit for trusted suki, and a friendly greeting.",
  "Alamin kung sino ang bumibili (pamilya, trabahador, estudyante), itinda ang hinahanap nila, panatilihing maliwanag at malinis ang tindahan, at bigyan ng dahilan bumalik ang suki: patas na presyo sa pang-araw-araw, utang sa mapagkakatiwalaan, at magiliw na bati.",
  "Kenali pembeli Anda (keluarga, pekerja, pelajar), sediakan yang mereka cari, jaga toko terang dan bersih, dan beri alasan pelanggan kembali: harga wajar untuk kebutuhan harian, utang untuk pelanggan terpercaya, dan sapaan ramah.",
  ["paano dumami ang bumibili", "attract customers", "cara biar toko ramai"])
B(T, "4p marketing mix product price place promotion", "What is the marketing mix (4 Ps)?", "Ano ang 4 P ng marketing?", "Apa itu bauran pemasaran (4P)?",
  "Product (what you sell), Price (what you charge), Place (where and when you sell: location, hours, delivery) and Promotion (how people hear about you). Change one at a time and watch sales for 2 weeks.",
  "Product (paninda), Price (presyo), Place (saan at kailan: lokasyon, oras, delivery) at Promotion (paano nalalaman ng tao). Isa-isang baguhin at bantayan ang benta nang 2 linggo.",
  "Produk (yang dijual), Harga, Tempat (lokasi, jam buka, antar) dan Promosi (cara orang tahu toko Anda). Ubah satu per satu dan amati penjualan 2 minggu.")
B(T, "promo promotion sale discount bundle paandar promosi diskon", "What promotions work for a small store?", "Anong promo ang epektibo sa maliit na tindahan?", "Promosi apa yang cocok untuk toko kecil?",
  "Bundles (\"3 for\" or coffee + bread), payday specials on the 15th and 30th, a free small item for a big basket, and a loyalty card (10 stamps = 1 free). Never sell below cost by accident: check the profit first.",
  "Bundle (\"3 for\" o kape + tinapay), payday promo tuwing 15 at 30, libreng maliit na item sa malaking bili, at loyalty card (10 tatak = 1 libre). Huwag ibenta nang lugi: tingnan muna ang tubo.",
  "Paket (\"3 harga\" atau kopi + roti), promo gajian, bonus barang kecil untuk belanja besar, dan kartu langganan (10 cap = 1 gratis). Jangan jual di bawah modal: cek laba dulu.")
B(T, "social media facebook post online marketing page tiktok", "How should I use social media for my store?", "Paano gamitin ang social media para sa tindahan?", "Bagaimana memakai media sosial untuk toko?",
  "Post 3 times a week: new stock with the price, a daily special, and your hours. Use real photos, answer messages fast, and keep customer names and photos private unless they agree.",
  "Mag-post 3 beses kada linggo: bagong stock na may presyo, special ng araw, at oras ng tindahan. Totoong litrato, mabilis sumagot sa mensahe, at huwag ipakita ang pangalan o litrato ng customer nang walang pahintulot.",
  "Posting 3 kali seminggu: stok baru dengan harga, menu spesial, dan jam buka. Pakai foto asli, balas pesan cepat, dan jangan tampilkan nama atau foto pelanggan tanpa izin.")
B(T, "customer segment target market who buys segmentation", "What is a target market?", "Ano ang target market?", "Apa itu target pasar?",
  "The group you serve best, for example night-shift workers, schoolchildren or nearby households. Pick 1–2 groups and fit your stock, hours and prices to them.",
  "Ang grupong pinakamahusay mong napagsisilbihan, halimbawa night-shift workers, estudyante o mga kapitbahay. Pumili ng 1–2 grupo at iangkop ang paninda, oras at presyo sa kanila.",
  "Kelompok yang paling cocok Anda layani, misalnya pekerja shift malam, anak sekolah atau warga sekitar. Pilih 1–2 kelompok dan sesuaikan stok, jam dan harga.")
B(T, "competitor competition kalaban kakumpitensya pesaing katabi", "How do I compete with the store next door?", "Paano makipagsabayan sa katabing tindahan?", "Bagaimana bersaing dengan toko sebelah?",
  "Don't only cut prices. Win on what they lack: longer hours, items they don't carry, cold drinks, faster service, cleaner shelves, trusted credit and remembering customers' usual orders.",
  "Huwag lang magbaba ng presyo. Manalo sa wala sa kanila: mas mahabang oras, paninda na wala sila, malamig na inumin, mabilis na serbisyo, malinis na estante, maayos na utang at pagtanda sa karaniwang bili ng suki.",
  "Jangan hanya banting harga. Unggul di yang mereka tidak punya: jam lebih panjang, barang yang tidak mereka jual, minuman dingin, layanan cepat, rak bersih, utang terpercaya dan ingat pesanan langganan.")
B(T, "brand branding store name logo signage karatula", "Why does branding matter for a small store?", "Bakit mahalaga ang branding sa maliit na tindahan?", "Kenapa merek penting untuk toko kecil?",
  "A clear name, a readable sign and a consistent look make you easy to remember and recommend. Keep the same name on your sign, receipts and posts.",
  "Ang malinaw na pangalan, nababasang karatula at iisang itsura ay nagpapadaling tandaan at irekomenda ka. Iisang pangalan sa karatula, resibo at post.",
  "Nama jelas, papan nama terbaca dan tampilan konsisten membuat toko mudah diingat dan direkomendasikan. Pakai nama yang sama di papan, struk dan postingan.")
B(T, "loyalty retention repeat customer bumalik suki keep", "How do I keep customers coming back?", "Paano bumalik-balik ang customer?", "Bagaimana agar pelanggan kembali?",
  "Keeping a customer costs less than finding a new one. Remember names and usual orders, keep favourites in stock, thank them, and fix complaints the same day.",
  "Mas mura ang panatilihin ang customer kaysa maghanap ng bago. Tandaan ang pangalan at karaniwang bili, laging may stock ang paborito, magpasalamat, at ayusin ang reklamo sa parehong araw.",
  "Mempertahankan pelanggan lebih murah daripada mencari yang baru. Ingat nama dan pesanan biasanya, stok barang favorit, ucapkan terima kasih, dan selesaikan keluhan hari itu juga.")

T = "finance"
B(T, "cash flow pera pasok labas arus kas money in out", "What is cash flow?", "Ano ang cash flow?", "Apa itu arus kas?",
  "The money coming in (sales, credit paid) minus the money going out (stock, rent, bills, wages) over a period. A store can show a profit and still run out of cash if too much is tied up in stock or credit.",
  "Ang perang pumapasok (benta, bayad sa utang) bawas ang lumalabas (stock, upa, bayarin, sahod) sa isang panahon. Puwedeng may tubo pero naubusan ng pera kung masyadong marami ang nakatali sa stock o utang.",
  "Uang masuk (penjualan, utang dibayar) dikurangi uang keluar (stok, sewa, tagihan, gaji) dalam satu periode. Toko bisa untung tapi kehabisan uang kalau terlalu banyak tertahan di stok atau utang.")
B(T, "capital puhunan modal start how much need", "How much capital do I need to start?", "Magkano ang puhunan para magsimula?", "Berapa modal untuk mulai?",
  "Add up first stock (fast sellers only), shelves and a fridge if needed, permits, and 1–2 months of rent and bills as a cushion. Start small, then reinvest profit into what sells.",
  "Pagsamahin ang unang stock (mabenta lang), estante at ref kung kailangan, permit, at 1–2 buwang upa at bayarin bilang reserba. Magsimula nang maliit, saka ibalik ang tubo sa mabenta.",
  "Jumlahkan stok awal (yang laku saja), rak dan kulkas bila perlu, izin, dan sewa serta tagihan 1–2 bulan sebagai cadangan. Mulai kecil, lalu putar laba ke barang yang laku.",
  ["how to build sari sari store business", "paano magtayo ng sari sari store", "cara buka warung"])
B(T, "budget budgeting gastos plan anggaran", "How do I make a simple budget?", "Paano gumawa ng simpleng budget?", "Bagaimana membuat anggaran sederhana?",
  "List expected sales for the month, then fixed costs (rent, power, wages), then stock buying. Keep owner pay separate, and save a fixed amount each week for emergencies.",
  "Ilista ang inaasahang benta sa buwan, saka ang fixed na gastos (upa, kuryente, sahod), saka pambili ng stock. Hiwalay ang sweldo ng may-ari, at mag-ipon ng takdang halaga kada linggo para sa emergency.",
  "Catat perkiraan penjualan sebulan, lalu biaya tetap (sewa, listrik, gaji), lalu belanja stok. Pisahkan gaji pemilik, dan sisihkan jumlah tetap tiap minggu untuk darurat.")
B(T, "separate personal business money hiwalay pera sendiri pisah", "Should I separate my personal and store money?", "Dapat bang ihiwalay ang personal at pera ng tindahan?", "Perlukah memisahkan uang pribadi dan toko?",
  "Yes. Pay yourself a fixed salary from the store and never take stock or cash without recording it. Mixing them hides losses and makes it impossible to know the real profit.",
  "Oo. Bigyan ang sarili ng takdang sahod mula sa tindahan at huwag kumuha ng paninda o pera nang hindi nililista. Kapag pinaghalo, natatago ang lugi at hindi malalaman ang totoong tubo.",
  "Ya. Gaji diri sendiri jumlah tetap dari toko dan jangan ambil barang atau uang tanpa dicatat. Kalau tercampur, rugi tersembunyi dan laba sebenarnya tidak terlihat.")
B(T, "break even point breakeven balik puhunan titik impas", "What is the break-even point?", "Ano ang break-even point?", "Apa itu titik impas?",
  "The sales you need to cover all costs. Break-even sales = fixed costs ÷ gross margin %. Example: ₱15,000 monthly fixed costs at a 20% margin needs ₱75,000 in sales a month.",
  "Ang benta na kailangan para mabayaran lahat ng gastos. Break-even = fixed na gastos ÷ gross margin %. Halimbawa: ₱15,000 kada buwan sa 20% margin = ₱75,000 na benta kada buwan.",
  "Penjualan yang dibutuhkan untuk menutup semua biaya. Titik impas = biaya tetap ÷ margin kotor %. Contoh: biaya tetap 3 juta sebulan dengan margin 20% perlu penjualan 15 juta sebulan.")
B(T, "roi return investment sulit balik kembali modal", "What is return on investment (ROI)?", "Ano ang ROI?", "Apa itu ROI?",
  "ROI = (gain − cost) ÷ cost. A ₱20,000 fridge that adds ₱2,500 profit a month pays back in 8 months, and earns 50% in its first year after paying back.",
  "ROI = (kita − gastos) ÷ gastos. Ang ₱20,000 na ref na nagdadagdag ng ₱2,500 tubo kada buwan ay bawi sa 8 buwan.",
  "ROI = (hasil − biaya) ÷ biaya. Kulkas 4 juta yang menambah laba 500 ribu sebulan balik modal dalam 8 bulan.")
B(T, "loan borrow utang bank lending 5-6 pinjam kredit", "Should I borrow money for my store?", "Dapat ba akong mangutang para sa tindahan?", "Perlukah meminjam uang untuk toko?",
  "Only for something that earns more than the loan costs (stock that sells fast, a fridge). Compare the full yearly cost, read the terms, avoid lenders with daily interest or threats, and use licensed lenders only.",
  "Para lang sa bagay na kikita nang higit sa gastos ng utang (mabilis maubos na stock, ref). Ikumpara ang buong taunang gastos, basahin ang kondisyon, iwasan ang 5-6 at nananakot, at sa lisensyadong nagpapautang lang.",
  "Hanya untuk yang menghasilkan lebih dari biaya pinjaman (stok cepat laku, kulkas). Bandingkan biaya setahun penuh, baca syaratnya, hindari bunga harian atau penagih yang mengancam, dan pakai lembaga berizin saja.")
B(T, "working capital kapital tumatakbo modal kerja", "What is working capital?", "Ano ang working capital?", "Apa itu modal kerja?",
  "The money that keeps the store running day to day: cash + stock + credit owed to you − what you owe suppliers. Too little means empty shelves; too much sitting in slow stock means idle money.",
  "Ang perang nagpapatakbo sa araw-araw: cash + stock + utang sa iyo − utang mo sa supplier. Kapag kulang, walang laman ang estante; kapag sobra sa matumal na stock, natutulog ang pera.",
  "Uang untuk operasional harian: kas + stok + piutang − utang ke pemasok. Terlalu sedikit membuat rak kosong; terlalu banyak di stok lambat membuat uang menganggur.")

T = "accounting"
B(T, "gross profit net profit tubo kita laba bersih kotor difference", "What is the difference between gross and net profit?", "Ano ang pinagkaiba ng gross at net profit?", "Apa beda laba kotor dan laba bersih?",
  "Gross profit = sales − cost of the goods sold. Net profit = gross profit − all expenses (rent, power, wages, transport). Net profit is what the store really earned.",
  "Gross profit = benta − puhunan ng naibentang paninda. Net profit = gross profit − lahat ng gastos (upa, kuryente, sahod, pamasahe). Ang net profit ang totoong kinita.",
  "Laba kotor = penjualan − harga pokok barang terjual. Laba bersih = laba kotor − semua biaya (sewa, listrik, gaji, ongkos). Laba bersih adalah yang benar-benar didapat.")
B(T, "markup margin patong presyo price markup percentage", "What is the difference between markup and margin?", "Ano ang pinagkaiba ng markup at margin?", "Apa beda markup dan margin?",
  "Markup is profit ÷ cost; margin is profit ÷ price. Cost ₱10, price ₱12: markup 20%, margin 16.7%. To get a 20% margin, price = cost ÷ 0.8 = ₱12.50.",
  "Markup = tubo ÷ puhunan; margin = tubo ÷ presyo. Puhunan ₱10, presyo ₱12: markup 20%, margin 16.7%. Para sa 20% margin, presyo = puhunan ÷ 0.8 = ₱12.50.",
  "Markup = laba ÷ modal; margin = laba ÷ harga jual. Modal 10.000, harga 12.000: markup 20%, margin 16,7%. Untuk margin 20%, harga = modal ÷ 0,8 = 12.500.")
B(T, "cogs cost of goods sold puhunan ng nabenta harga pokok", "What is cost of goods sold (COGS)?", "Ano ang cost of goods sold?", "Apa itu harga pokok penjualan?",
  "What the items you sold cost you to buy. COGS = opening stock + purchases − closing stock. KELSON works it out from each product's cost; keep costs up to date.",
  "Ang puhunan ng mga naibentang paninda. COGS = simulang stock + binili − natirang stock. Kinukuwenta ito ng KELSON mula sa puhunan ng bawat produkto; panatilihing tama ang puhunan.",
  "Biaya beli barang yang terjual. HPP = stok awal + pembelian − stok akhir. KELSON menghitungnya dari modal tiap produk; jaga data modal tetap benar.")
B(T, "bookkeeping record listahan record keeping pembukuan catat", "How should I keep records?", "Paano mag-record ng benta at gastos?", "Bagaimana pembukuan yang baik?",
  "Record every sale, purchase, expense and credit the same day, keep supplier receipts, and count stock monthly. KELSON records sales and stock for you; add expenses in Expenses.",
  "I-record ang bawat benta, binili, gastos at utang sa parehong araw, itago ang resibo ng supplier, at bilangin ang stock buwan-buwan. Nire-record ng KELSON ang benta at stock; ilagay ang gastos sa Expenses.",
  "Catat setiap penjualan, pembelian, biaya dan utang di hari yang sama, simpan nota pemasok, dan hitung stok tiap bulan. KELSON mencatat penjualan dan stok; masukkan biaya di Pengeluaran.")
B(T, "balance sheet assets liabilities equity neraca ari-arian", "What is a balance sheet?", "Ano ang balance sheet?", "Apa itu neraca?",
  "A snapshot of what the store owns (cash, stock, equipment, credit owed to you) and owes (supplier bills, loans). Assets − liabilities = the owner's equity.",
  "Larawan ng ari-arian ng tindahan (cash, stock, gamit, utang sa iyo) at utang nito (bayarin sa supplier, loan). Ari-arian − utang = equity ng may-ari.",
  "Gambaran harta toko (kas, stok, peralatan, piutang) dan kewajiban (tagihan pemasok, pinjaman). Aset − kewajiban = modal pemilik.")
B(T, "tax pay taxes income tax 250000 8% option buwis pajak register percentage tax", "How do I pay taxes for a small store?", "Paano magbayad ng buwis ang maliit na tindahan?", "Bagaimana bayar pajak untuk toko kecil?",
  "Philippines: register your business for taxes (Certificate of Registration), keep books, issue official receipts or invoices, and file on time. If your yearly taxable income is ₱250,000 or less, the income tax is 0%. Small sellers with gross sales up to ₱3 million often choose the 8% option (8% only on gross sales above ₱250,000) instead of the regular rates plus percentage tax; a micro business registered as a BMBE pays no income tax on its store income. KELSON's order slips are not official receipts; Reports → Income summary gives your quarter and year numbers. Indonesia: get an NPWP; small businesses may use the final 0.5% UMKM rate within its limits; ask the tax office. KELSON's order slips are not official receipts.",
  "Pilipinas: iparehistro ang negosyo para sa buwis (Certificate of Registration), mag-libro, maglabas ng official receipt o invoice, at mag-file sa tamang oras. Kung ₱250,000 pababa ang taxable income sa isang taon, 0% ang income tax. Madalas pinipili ng maliliit (gross sales hanggang ₱3 milyon) ang 8% (sa gross sales na lampas ₱250,000 lang) kaysa regular na rate at percentage tax; ang micro business na rehistradong BMBE ay walang income tax sa kita ng tindahan. Hindi official receipt ang order slip ng KELSON; nasa Reports → Buod ng kita ang numero mo bawat quarter at taon.",
  "Indonesia: buat NPWP; usaha kecil bisa memakai PPh final 0,5% UMKM sesuai batasnya; tanyakan ke kantor pajak. Order slip KELSON bukan struk resmi. Filipina: daftarkan usaha untuk pajak; penghasilan kena pajak sampai ₱250.000 setahun 0%, dan usaha mikro BMBE bebas pajak penghasilan.",
  ["how to pay tax", "paano magbayad ng tax", "cara bayar pajak warung"])
B(T, "depreciation equipment wear fridge penyusutan bawas halaga", "What is depreciation?", "Ano ang depreciation?", "Apa itu penyusutan?",
  "Spreading the cost of equipment over its useful life. A ₱24,000 fridge that lasts 4 years costs about ₱500 a month; count it so your profit isn't overstated.",
  "Paghahati ng halaga ng gamit sa tagal ng gamit nito. Ang ₱24,000 na ref na tatagal ng 4 na taon ay mga ₱500 kada buwan; isama ito para hindi sobra ang tingin sa tubo.",
  "Membagi harga peralatan sepanjang umur pakainya. Kulkas 4,8 juta yang tahan 4 tahun sekitar 100 ribu sebulan; hitung agar laba tidak terlihat lebih besar.")

T = "sales"
B(T, "increase sales grow benta lakas dagdag naikkan penjualan", "How do I increase my sales?", "Paano palakihin ang benta?", "Bagaimana menaikkan penjualan?",
  "Sales = customers × items per visit × price. Get more visits (hours, location, promos), sell more per visit (bundles, put add-ons near the counter, suggest a drink with snacks), and keep best sellers always in stock.",
  "Benta = customer × dami ng bili kada punta × presyo. Dagdagan ang punta (oras, lokasyon, promo), dagdagan ang bili (bundle, add-on malapit sa counter, alok ng inumin sa merienda), at laging may stock ang mabenta.",
  "Penjualan = pelanggan × jumlah beli per kunjungan × harga. Tambah kunjungan (jam, lokasi, promo), tambah belanja (paket, barang tambahan dekat kasir, tawarkan minuman), dan stok barang laris selalu ada.",
  ["how do we grow sales", "matumal ang benta paano", "cara jualan laris"])
B(T, "upsell cross sell suggest offer add on alok tawarkan", "What are upselling and cross-selling?", "Ano ang upselling at cross-selling?", "Apa itu upselling dan cross-selling?",
  "Upselling offers a bigger size or better version; cross-selling offers a related item (coffee with bread, battery with a flashlight). One friendly suggestion per sale is enough.",
  "Ang upselling ay alok ng mas malaki o mas magandang bersyon; ang cross-selling ay kaugnay na item (kape sa tinapay, baterya sa flashlight). Isang magiliw na alok kada benta ay sapat.",
  "Upselling menawarkan ukuran lebih besar atau versi lebih baik; cross-selling menawarkan barang terkait (kopi dengan roti). Satu tawaran ramah per transaksi sudah cukup.")
B(T, "average basket transaction value ticket size rata-rata belanja", "What is the average basket and why track it?", "Ano ang average basket?", "Apa itu rata-rata belanja per transaksi?",
  "Sales ÷ number of sales. If it rises, customers buy more per visit; if it falls, check prices, stock-outs and placement. Reports shows sales and the number of sales.",
  "Benta ÷ bilang ng benta. Kapag tumaas, mas marami ang bili kada punta; kapag bumaba, tingnan ang presyo, ubos na stock at ayos ng paninda.",
  "Penjualan ÷ jumlah transaksi. Kalau naik, pelanggan belanja lebih banyak; kalau turun, cek harga, stok kosong dan penataan barang.")
B(T, "pricing price strategy presyo set price harga tetapkan", "How should I set my prices?", "Paano magtakda ng presyo?", "Bagaimana menentukan harga?",
  "Start from cost plus the margin you need, then check nearby prices and how much people need it. Keep everyday basics close to the market price; earn more on convenience items, cold drinks and small packs.",
  "Magsimula sa puhunan plus ang margin na kailangan, saka tingnan ang presyo sa paligid at gaano kailangan ng tao. Malapit sa presyo ng palengke ang pang-araw-araw; mas malaki ang tubo sa convenience, malamig na inumin at tingi.",
  "Mulai dari modal ditambah margin yang perlu, lalu cek harga sekitar dan seberapa dibutuhkan. Kebutuhan pokok dekat harga pasar; ambil laba lebih di barang praktis, minuman dingin dan kemasan kecil.")
B(T, "merchandising display shelf arrange ayos estante tata letak rak", "How should I arrange my shelves?", "Paano ayusin ang estante?", "Bagaimana menata rak?",
  "Best sellers at eye level, impulse items (candy, snacks) near the counter, related items together, labels and prices visible, and oldest stock in front (first in, first out).",
  "Mabenta sa tapat ng mata, impulse items (kendi, chichirya) malapit sa counter, magkakaugnay na magkakatabi, kita ang presyo, at nauuna ang lumang stock (first in, first out).",
  "Barang laris setinggi mata, barang impulsif (permen, camilan) dekat kasir, barang terkait berdekatan, harga terlihat, dan stok lama di depan (masuk duluan keluar duluan).")
B(T, "customer service complaint reklamo serbisyo keluhan pelayanan", "How do I handle a complaint?", "Paano harapin ang reklamo?", "Bagaimana menangani keluhan?",
  "Listen fully, say sorry for the trouble, fix it fast (replace, refund or credit), and note what caused it so it doesn't happen again. A well-handled complaint often makes a loyal customer.",
  "Makinig nang buo, humingi ng paumanhin, ayusin agad (palit, refund o credit), at itala ang sanhi para hindi maulit. Ang maayos na pag-ayos ng reklamo ay madalas nagiging tapat na suki.",
  "Dengarkan sampai selesai, minta maaf, selesaikan cepat (ganti, uang kembali atau potongan), dan catat penyebabnya agar tidak terulang. Keluhan yang ditangani baik sering membuat pelanggan setia.")
B(T, "credit utang customer policy collect singil piutang tagih", "How do I manage customer credit (utang)?", "Paano pamahalaan ang utang ng customer?", "Bagaimana mengelola utang pelanggan?",
  "Give credit only to trusted regulars, set a limit per person, write every amount down (KELSON Credit), agree a payday to pay, and stop new credit when a balance is overdue. Remind politely and privately.",
  "Magpautang lang sa mapagkakatiwalaang suki, may limit kada tao, ilista lahat (KELSON Credit), magkasundo sa araw ng bayad, at itigil ang bagong utang kapag lampas na. Magpaalala nang magalang at pribado.",
  "Beri utang hanya ke langganan terpercaya, tetapkan batas per orang, catat semua (KELSON Utang), sepakati hari bayar, dan hentikan utang baru kalau sudah lewat. Ingatkan dengan sopan dan pribadi.")

T = "logistics"
B(T, "inventory stock management imbentaryo persediaan kelola", "What is good inventory management?", "Ano ang mahusay na pamamahala ng stock?", "Apa manajemen stok yang baik?",
  "Enough of what sells, little of what doesn't. Track stock daily, reorder fast sellers before they run out, return or discount slow items, and count everything monthly to catch losses.",
  "Sapat sa mabenta, kaunti sa matumal. Bantayan ang stock araw-araw, mag-order ng mabenta bago maubos, ibalik o i-discount ang matumal, at bilangin lahat buwan-buwan para mahuli ang nawawala.",
  "Cukup untuk yang laku, sedikit untuk yang tidak. Pantau stok harian, pesan ulang barang laris sebelum habis, retur atau diskon barang lambat, dan hitung semua tiap bulan.")
B(T, "reorder point when to order kailan mag order titik pesan ulang", "When should I reorder?", "Kailan dapat mag-order ulit?", "Kapan harus pesan ulang?",
  "Reorder point = daily sales × days until delivery + safety stock. Selling 6 a day with 3-day delivery and 6 as safety: reorder at 24. KELSON's forecast suggests orders from your own sales.",
  "Reorder point = benta kada araw × araw bago dumating + safety stock. 6 kada araw, 3 araw ang delivery, 6 na reserba: mag-order sa 24. Nagmumungkahi ang forecast ng KELSON mula sa sarili mong benta.",
  "Titik pesan ulang = penjualan harian × hari pengiriman + stok pengaman. Laku 6 sehari, kirim 3 hari, cadangan 6: pesan saat sisa 24. Prakiraan KELSON memberi saran dari penjualan Anda.")
B(T, "safety stock buffer reserba cadangan stok pengaman", "What is safety stock?", "Ano ang safety stock?", "Apa itu stok pengaman?",
  "Extra units kept for busy days and late deliveries. A simple rule: about the square root of expected demand over the reorder period, more for items customers can't do without.",
  "Dagdag na stock para sa abalang araw at late na delivery. Simpleng tuntunin: mga square root ng inaasahang benta sa panahon ng pag-order, mas marami sa hindi puwedeng mawala.",
  "Stok tambahan untuk hari ramai dan kiriman terlambat. Aturan sederhana: sekitar akar kuadrat permintaan selama periode pesan, lebih banyak untuk barang wajib.")
B(T, "fifo first in first out expiry rotation expired paso kadaluarsa", "What is FIFO and why use it?", "Ano ang FIFO?", "Apa itu FIFO?",
  "First in, first out: sell older stock first by putting new deliveries behind it. It cuts expired and damaged goods. Track expiry in Stock → Expiry.",
  "First in, first out: unahin ibenta ang lumang stock, ilagay sa likod ang bagong dating. Nababawasan ang expired at sira. Bantayan ang expiry sa Stock → Expiry.",
  "Masuk duluan keluar duluan: jual stok lama dulu dengan menaruh kiriman baru di belakang. Mengurangi barang kedaluwarsa. Pantau di Stok → Kedaluwarsa.")
B(T, "supplier negotiate price deal tawad supplier pemasok nego", "How do I get better prices from suppliers?", "Paano makakuha ng mas murang presyo sa supplier?", "Bagaimana dapat harga lebih baik dari pemasok?",
  "Compare 2–3 suppliers, buy fast sellers in bulk when cash allows, pay on time to earn terms, ask for free delivery or promos, and join other stores to buy together.",
  "Ikumpara ang 2–3 supplier, bumili nang bulto ng mabenta kung may pera, magbayad sa oras para makakuha ng terms, humingi ng libreng delivery o promo, at sumabay sa ibang tindahan sa pagbili.",
  "Bandingkan 2–3 pemasok, beli grosir barang laris kalau kas cukup, bayar tepat waktu agar dapat tempo, minta gratis ongkir atau promo, dan belanja bersama toko lain.")
B(T, "abc analysis classify items important pareto 80/20", "What is ABC analysis?", "Ano ang ABC analysis?", "Apa itu analisis ABC?",
  "Sort products by sales value: A = the top ~20% that bring ~80% of sales (never let them run out), B = middle, C = the many slow items (stock few). Reports → Top products helps.",
  "Ayusin ang produkto ayon sa halaga ng benta: A = ~20% na nagdadala ng ~80% ng benta (huwag maubusan), B = gitna, C = maraming matumal (kaunti lang ang stock). Makakatulong ang Reports → Top products.",
  "Urutkan produk menurut nilai penjualan: A = ~20% teratas yang membawa ~80% penjualan (jangan sampai habis), B = tengah, C = barang lambat (stok sedikit).")
B(T, "delivery transport route rider courier hatid antar", "How do I run deliveries well?", "Paano patakbuhin nang maayos ang delivery?", "Bagaimana mengatur pengantaran?",
  "Set a delivery area and minimum order, group orders by route, give a time window, charge a fee that covers the rider, and confirm payment before or at handover.",
  "Magtakda ng sakop at minimum na order, pagsamahin ang order ayon sa ruta, magbigay ng oras, maningil ng bayad na sapat sa rider, at kumpirmahin ang bayad bago o pag-abot.",
  "Tentukan area dan minimal pesanan, gabungkan pesanan per rute, beri rentang waktu, kenakan ongkos yang menutup kurir, dan pastikan pembayaran sebelum atau saat serah terima.")
B(T, "shrinkage loss missing theft nawawala susut hilang", "What is shrinkage and how do I reduce it?", "Ano ang shrinkage at paano bawasan?", "Apa itu penyusutan stok dan cara menguranginya?",
  "Stock lost to theft, damage, spoilage or recording mistakes. Count often, compare counted with recorded stock, keep valuables near the counter, and record every stock move.",
  "Stock na nawala sa nakaw, sira, nabulok o mali sa listahan. Madalas magbilang, ikumpara ang bilang sa naka-record, ilapit sa counter ang mahal, at i-record ang bawat galaw ng stock.",
  "Stok yang hilang karena pencurian, rusak, basi atau salah catat. Sering hitung, bandingkan hitungan dengan catatan, taruh barang mahal dekat kasir, dan catat setiap pergerakan stok.")

T = "data"
B(T, "data analysis analyze sales report read numbers analisis", "How do I analyze my sales data?", "Paano suriin ang datos ng benta?", "Bagaimana menganalisis data penjualan?",
  "Ask one question at a time: what sells most, when, and with what profit? Compare this week with last week, look at best and worst items, busiest hours and paydays, then act on one finding.",
  "Isang tanong muna: ano ang pinakamabenta, kailan, at gaano ang tubo? Ikumpara ang linggong ito sa nakaraan, tingnan ang pinakamabenta at pinakamatumal, abalang oras at payday, saka kumilos sa isang natuklasan.",
  "Satu pertanyaan sekali: apa yang paling laku, kapan, dan berapa labanya? Bandingkan minggu ini dengan minggu lalu, lihat barang terlaris dan terlambat, jam sibuk dan hari gajian, lalu bertindak.")
B(T, "kpi key performance indicator metrics measure sukatan", "Which numbers (KPIs) should a store track?", "Anong numero ang dapat bantayan?", "Angka apa yang harus dipantau toko?",
  "Daily sales, gross margin %, average basket, stock-outs of best sellers, credit overdue, and net profit each month. Track a few well instead of many badly.",
  "Benta kada araw, gross margin %, average basket, ubos na mabenta, overdue na utang, at net profit kada buwan. Ilan lang pero maayos na binabantayan.",
  "Penjualan harian, margin kotor %, rata-rata belanja, barang laris yang habis, utang lewat tempo, dan laba bersih bulanan. Pantau sedikit tapi rutin.")
B(T, "trend seasonality pattern payday weekday season musim pola", "What are trends and seasonality?", "Ano ang trend at seasonality?", "Apa itu tren dan musiman?",
  "A trend is a steady rise or fall over weeks; seasonality repeats (weekends, paydays, school opening, holidays). Plan stock for the repeating peaks and watch whether the trend is up or down.",
  "Ang trend ay tuloy-tuloy na pagtaas o pagbaba sa mga linggo; ang seasonality ay umuulit (weekend, payday, pasukan, pista). Maghanda ng stock sa umuulit na taas at bantayan kung paakyat o pababa.",
  "Tren adalah naik atau turun stabil beberapa minggu; musiman berulang (akhir pekan, gajian, masuk sekolah, hari raya). Siapkan stok untuk puncak berulang dan amati arah tren.")
B(T, "average mean median outlier compute statistics rata-rata", "Why use the median instead of the average?", "Bakit median sa halip na average?", "Kenapa median, bukan rata-rata?",
  "One unusual day (a party order) pulls the average up; the median, the middle value, isn't fooled. Use the median of daily sales to plan normal days.",
  "Isang di-pangkaraniwang araw (malaking order) ay nagpapataas sa average; hindi naloloko ang median, ang gitnang halaga. Gamitin ang median ng benta kada araw sa normal na araw.",
  "Satu hari tidak biasa (pesanan besar) menaikkan rata-rata; median, nilai tengah, tidak terpengaruh. Pakai median penjualan harian untuk hari normal.")
B(T, "chart graph visualize dashboard grafik tsart", "How do I read a sales chart?", "Paano basahin ang chart ng benta?", "Bagaimana membaca grafik penjualan?",
  "Look at the direction first (up, flat, down), then the peaks (which days or hours) and the dips. Compare the same weekday across weeks, not a Monday with a Saturday.",
  "Tingnan muna ang direksyon (taas, patag, baba), saka ang mga taas (aling araw o oras) at baba. Ikumpara ang parehong araw sa ibang linggo, hindi Lunes sa Sabado.",
  "Lihat arah dulu (naik, datar, turun), lalu puncak (hari atau jam) dan lembah. Bandingkan hari yang sama antar minggu, bukan Senin dengan Sabtu.")
B(T, "data quality clean wrong record mali datos kualitas data", "Why does data quality matter?", "Bakit mahalaga ang tamang datos?", "Kenapa kualitas data penting?",
  "Wrong costs, missing sales or uncounted stock give wrong reports and bad decisions. Fix product costs, record every sale and count stock regularly: good data first, analysis second.",
  "Ang maling puhunan, nawawalang benta o hindi nabilang na stock ay nagbibigay ng maling report at maling desisyon. Ayusin ang puhunan, i-record lahat ng benta, regular na magbilang: tamang datos muna.",
  "Modal salah, penjualan tidak tercatat atau stok tidak dihitung membuat laporan dan keputusan salah. Perbaiki modal, catat semua penjualan, hitung stok rutin: data benar dulu.")

T = "datascience"
B(T, "forecast forecasting predict demand hula ramal prediksi", "How does demand forecasting work?", "Paano gumagana ang forecast ng benta?", "Bagaimana cara kerja prakiraan permintaan?",
  "It learns the recent selling pace, the weekday pattern and payday effects from your own sales, then projects the next days. KELSON tests itself on your last 2 weeks and shows how far off it was.",
  "Natututunan nito ang bilis ng benta, pattern ng araw at epekto ng payday mula sa sarili mong benta, saka hinuhulaan ang susunod na araw. Sinusubok ng KELSON ang sarili sa huling 2 linggo at ipinapakita kung gaano kalayo.",
  "Belajar dari kecepatan penjualan terbaru, pola hari dan efek gajian dari penjualan Anda, lalu memproyeksikan hari berikutnya. KELSON menguji diri pada 2 minggu terakhir dan menunjukkan selisihnya.")
B(T, "machine learning ai model learn algorithm pagkatuto pembelajaran mesin", "What is machine learning, simply?", "Ano ang machine learning sa simpleng salita?", "Apa itu machine learning secara sederhana?",
  "A computer finding patterns in past examples to guess new cases, like learning that rice sells more on paydays. It needs enough clean data and is checked on examples it hasn't seen.",
  "Computer na naghahanap ng pattern sa mga nakaraang halimbawa para hulaan ang bago, gaya ng pagkatuto na mas mabenta ang bigas tuwing payday. Kailangan ng sapat at malinis na datos at sinusubok sa hindi pa nakikita.",
  "Komputer mencari pola dari contoh lalu menebak kasus baru, seperti belajar beras lebih laku saat gajian. Butuh data cukup dan bersih, dan diuji pada contoh yang belum pernah dilihat.")
B(T, "correlation causation relationship related ugnayan korelasi", "Does correlation mean one thing causes another?", "Kapag sabay tumaas, ibig bang sabihin sanhi?", "Apakah korelasi berarti sebab-akibat?",
  "No. Ice and fans both sell more in hot weather; one doesn't cause the other. Test a change (price, placement) on purpose and compare before and after to see real effects.",
  "Hindi. Sabay mabenta ang yelo at bentilador sa init; hindi isa ang sanhi ng isa. Subukan ang isang pagbabago (presyo, puwesto) at ikumpara ang bago at pagkatapos.",
  "Tidak. Es dan kipas sama-sama laku saat panas; yang satu bukan penyebab yang lain. Uji satu perubahan (harga, letak) dan bandingkan sebelum dan sesudah.")
B(T, "ab test experiment try compare test eksperimen subukan", "How do I test if a change works (A/B test)?", "Paano subukan kung epektibo ang pagbabago?", "Bagaimana menguji apakah perubahan berhasil?",
  "Change one thing, keep everything else the same, run it for at least 2 full weeks, and compare with the 2 weeks before (same weekdays, paydays). Keep it only if the gain is clear.",
  "Isang bagay lang ang baguhin, pareho ang iba, patakbuhin nang 2 buong linggo, at ikumpara sa naunang 2 linggo (parehong araw, payday). Ituloy lang kung malinaw ang pagbuti.",
  "Ubah satu hal, yang lain tetap, jalankan minimal 2 minggu penuh, dan bandingkan dengan 2 minggu sebelumnya. Lanjutkan hanya jika peningkatannya jelas.")
B(T, "overfitting sample size enough data kulang datos sampel", "How much data do I need before trusting a pattern?", "Gaano karaming datos bago paniwalaan ang pattern?", "Berapa banyak data sebelum percaya pola?",
  "At least several weeks, ideally a few months, so weekdays and paydays repeat. A pattern seen in 3 days is often luck. KELSON's forecast waits for 2 weeks of sales.",
  "Ilang linggo man lang, mas mabuti ilang buwan, para umulit ang mga araw at payday. Ang pattern sa 3 araw ay madalas swerte lang. Naghihintay ang forecast ng KELSON ng 2 linggong benta.",
  "Minimal beberapa minggu, idealnya beberapa bulan, agar hari dan gajian berulang. Pola dari 3 hari sering kebetulan. Prakiraan KELSON menunggu 2 minggu penjualan.")
B(T, "customer segmentation cluster group buyers rfm grupo", "What is customer segmentation?", "Ano ang customer segmentation?", "Apa itu segmentasi pelanggan?",
  "Grouping customers by behaviour, for example how recently, how often and how much they buy (RFM). Treat each group differently: thank the best, invite back the ones who stopped coming.",
  "Pagpapangkat ng customer ayon sa gawi, halimbawa gaano kadalas, kailan huli at gaano kalaki ang bili (RFM). Iba-iba ang trato: pasalamatan ang pinakamahusay, anyayahang bumalik ang tumigil.",
  "Mengelompokkan pelanggan menurut perilaku, misalnya kapan terakhir, seberapa sering dan seberapa besar belanja (RFM). Perlakukan berbeda: hargai yang terbaik, ajak kembali yang berhenti.")

T = "strategy"
B(T, "business plan planning plano rencana bisnis", "What goes into a simple business plan?", "Ano ang laman ng simpleng business plan?", "Apa isi rencana bisnis sederhana?",
  "Who you serve, what you sell, where and when, your prices, start-up costs, monthly costs, expected sales, break-even, and the main risks with what you'll do about them. One or two pages is enough.",
  "Sino ang pagsisilbihan, ano ang itinda, saan at kailan, presyo, puhunan, buwanang gastos, inaasahang benta, break-even, at pangunahing panganib at ang gagawin mo. Isa o dalawang pahina ay sapat.",
  "Siapa pelanggan, apa yang dijual, di mana dan kapan, harga, modal awal, biaya bulanan, perkiraan penjualan, titik impas, dan risiko utama serta penanganannya. Satu atau dua halaman cukup.")
B(T, "swot strengths weaknesses opportunities threats analysis", "What is a SWOT analysis?", "Ano ang SWOT analysis?", "Apa itu analisis SWOT?",
  "Strengths and Weaknesses (inside your store), Opportunities and Threats (outside: new houses nearby, a new mall, price rises). Use strengths to grab opportunities and fix weaknesses that threats would hit.",
  "Strengths at Weaknesses (sa loob ng tindahan), Opportunities at Threats (sa labas: bagong bahay sa malapit, bagong mall, taas-presyo). Gamitin ang lakas sa oportunidad at ayusin ang kahinaang tatamaan ng banta.",
  "Kekuatan dan Kelemahan (di dalam toko), Peluang dan Ancaman (di luar: perumahan baru, mal baru, kenaikan harga). Pakai kekuatan untuk ambil peluang dan perbaiki kelemahan yang rawan ancaman.")
B(T, "expand branch growth scale open another palaki sangay cabang", "When should I open a branch?", "Kailan dapat magbukas ng branch?", "Kapan sebaiknya buka cabang?",
  "When the first store makes steady net profit for 6+ months, runs well without you there all day, and you have trusted staff and savings for the new place's first months. KELSON keeps each branch's stock and sales apart.",
  "Kapag ang unang tindahan ay may tuloy-tuloy na net profit nang 6+ buwan, tumatakbo kahit wala ka buong araw, at may mapagkakatiwalaang tauhan at ipon para sa unang buwan ng bago. Hiwalay ang stock at benta ng bawat branch sa KELSON.",
  "Saat toko pertama untung bersih stabil 6+ bulan, berjalan baik tanpa Anda seharian, dan ada staf terpercaya serta tabungan untuk bulan-bulan awal. KELSON memisahkan stok dan penjualan tiap cabang.")
B(T, "value proposition why buy unique difference kaibahan nilai", "What is a value proposition?", "Ano ang value proposition?", "Apa itu proposisi nilai?",
  "The one clear reason people should buy from you: \"open until midnight\", \"always cold drinks\", \"fresh bread every morning\". Say it on your sign and live up to it every day.",
  "Ang isang malinaw na dahilan para bumili sa iyo: \"bukas hanggang hatinggabi\", \"laging malamig\", \"bagong tinapay tuwing umaga\". Sabihin sa karatula at tuparin araw-araw.",
  "Satu alasan jelas kenapa orang beli di Anda: \"buka sampai tengah malam\", \"minuman selalu dingin\", \"roti segar tiap pagi\". Tulis di papan dan tepati setiap hari.")
B(T, "staff hiring employee manage team tauhan karyawan", "How do I manage staff well?", "Paano pamahalaan ang tauhan?", "Bagaimana mengelola karyawan?",
  "Hire for honesty, train with written steps, give each person their own login, check the cash count at every shift change, pay on time, and praise good work. Follow labour law on wages and benefits.",
  "Pumili ng tapat, turuan gamit ang nakasulat na hakbang, bigyan ng sariling login, bilangin ang kaha sa bawat palit-shift, magpasahod sa oras, at purihin ang mahusay. Sundin ang batas sa sahod at benepisyo.",
  "Rekrut yang jujur, latih dengan langkah tertulis, beri login masing-masing, cocokkan kas tiap ganti shift, gaji tepat waktu, dan puji kerja baik. Ikuti aturan upah dan tunjangan.")
B(T, "goals targets smart objective plan layunin target", "How do I set good business goals?", "Paano magtakda ng magandang layunin?", "Bagaimana menetapkan target usaha?",
  "Make them specific and measurable with a date: \"raise average daily sales from ₱3,000 to ₱3,500 by the end of next month\". Pick 1–3 goals and check them weekly.",
  "Tiyak at nasusukat na may petsa: \"itaas ang benta kada araw mula ₱3,000 hanggang ₱3,500 sa katapusan ng susunod na buwan\". Pumili ng 1–3 at tingnan linggo-linggo.",
  "Buat spesifik dan terukur dengan tanggal: \"naikkan penjualan harian dari 600 ribu ke 700 ribu akhir bulan depan\". Pilih 1–3 target dan cek tiap minggu.")

T = "risk"
B(T, "risk management manage risks panganib risiko kelola", "What is risk management for a small store?", "Ano ang risk management sa maliit na tindahan?", "Apa itu manajemen risiko untuk toko kecil?",
  "List what could hurt the store (theft, fire, floods, bad credit, a supplier stopping, illness, price jumps), rate each by how likely and how bad, then reduce, insure, share or accept it. Review every 3 months.",
  "Ilista ang puwedeng makasira (nakaw, sunog, baha, hindi nabayarang utang, tumigil na supplier, sakit, taas-presyo), i-rate kung gaano kalamang at kalala, saka bawasan, i-insure, ibahagi o tanggapin. Balikan tuwing 3 buwan.",
  "Daftar yang bisa merugikan toko (pencurian, kebakaran, banjir, utang macet, pemasok berhenti, sakit, harga naik), nilai kemungkinan dan dampaknya, lalu kurangi, asuransikan, bagi atau terima. Tinjau tiap 3 bulan.")
B(T, "emergency fund savings ipon pondo dana darurat", "How big should my emergency fund be?", "Gaano kalaki ang emergency fund?", "Berapa besar dana darurat?",
  "Aim for 1–3 months of fixed costs (rent, power, wages, loan payments), kept apart from daily cash. Build it with a small fixed amount every week.",
  "Layunin ang 1–3 buwan ng fixed na gastos (upa, kuryente, sahod, hulog), hiwalay sa pang-araw-araw na pera. Ipunin sa maliit na takdang halaga kada linggo.",
  "Targetkan 1–3 bulan biaya tetap (sewa, listrik, gaji, cicilan), terpisah dari kas harian. Kumpulkan dengan jumlah kecil tetap tiap minggu.")
B(T, "insurance insure fire flood typhoon sunog baha asuransi", "Should a small store get insurance?", "Dapat bang mag-insurance ang maliit na tindahan?", "Perlukah toko kecil asuransi?",
  "If a fire, flood or typhoon could wipe out your stock and equipment, compare simple property or micro-insurance from licensed insurers. Keep photos and receipts of equipment and stock lists for claims.",
  "Kung kayang ubusin ng sunog, baha o bagyo ang stock at gamit, ikumpara ang simpleng property o micro-insurance mula sa lisensyadong insurer. Itago ang litrato at resibo ng gamit at listahan ng stock para sa claim.",
  "Kalau kebakaran, banjir atau badai bisa menghabiskan stok dan alat, bandingkan asuransi properti atau mikro dari perusahaan berizin. Simpan foto, nota alat dan daftar stok untuk klaim.")
B(T, "fraud theft scam staff cash short nakaw panloloko penipuan", "How do I prevent theft and fraud?", "Paano maiwasan ang nakaw at panloloko?", "Bagaimana mencegah pencurian dan penipuan?",
  "Count cash at every shift change, record every sale, give each staff member their own login, check voids and discounts, count stock often, and never share PINs or passwords. Check payment screenshots in your own e-wallet or bank app.",
  "Bilangin ang kaha sa bawat palit-shift, i-record ang bawat benta, sariling login ang bawat tauhan, tingnan ang void at discount, madalas magbilang ng stock, at huwag ibigay ang PIN o password. Tingnan ang bayad sa sarili mong e-wallet o bank app, hindi lang sa screenshot.",
  "Hitung kas tiap ganti shift, catat setiap penjualan, login sendiri untuk tiap staf, periksa pembatalan dan diskon, sering hitung stok, dan jangan bagikan PIN atau sandi. Cek pembayaran di aplikasi e-wallet atau bank sendiri.")
B(T, "credit risk bad debt default unpaid utang hindi bayad macet", "How do I reduce bad credit (unpaid utang)?", "Paano bawasan ang hindi nababayarang utang?", "Bagaimana mengurangi utang macet?",
  "Set limits, give credit only to people with a payment history, keep credit under about 10–15% of monthly sales, collect on paydays, and stop new credit until old balances are paid.",
  "Maglagay ng limit, magpautang lang sa may record ng pagbabayad, panatilihin ang utang sa mga 10–15% ng buwanang benta, maningil tuwing payday, at itigil ang bagong utang hanggang bayad ang luma.",
  "Tetapkan batas, beri utang hanya ke yang punya riwayat bayar, jaga total utang sekitar 10–15% penjualan bulanan, tagih saat gajian, dan stop utang baru sampai yang lama lunas.")
B(T, "supplier risk single source backup shortage kulang supply pemasok cadangan", "What if my supplier stops delivering?", "Paano kung tumigil ang supplier?", "Bagaimana jika pemasok berhenti mengirim?",
  "Keep at least one backup supplier for your top items, know the nearest wholesaler, hold a little safety stock of essentials, and keep supplier phone numbers outside the app too.",
  "Magkaroon ng kahit isang backup supplier sa pinakamabenta, alamin ang pinakamalapit na wholesaler, may kaunting safety stock ng pangunahing paninda, at itago rin ang numero ng supplier sa labas ng app.",
  "Punya minimal satu pemasok cadangan untuk barang utama, tahu grosir terdekat, simpan sedikit stok pengaman barang pokok, dan simpan nomor pemasok di luar aplikasi juga.")
B(T, "price increase inflation cost rising taas presyo inflasi kenaikan harga", "How do I handle rising supplier prices?", "Paano harapin ang pagtaas ng presyo ng supplier?", "Bagaimana menghadapi kenaikan harga pemasok?",
  "Update costs in KELSON as soon as they change so margins stay true, raise prices in small steps, buy a bit ahead when you know a rise is coming, and offer smaller packs to keep items affordable.",
  "I-update agad ang puhunan sa KELSON kapag nagbago para tama ang margin, unti-unting magtaas ng presyo, bumili nang kaunti nang maaga kung alam na tataas, at mag-alok ng mas maliit na pakete.",
  "Perbarui modal di KELSON begitu berubah agar margin tetap benar, naikkan harga bertahap, beli sedikit lebih awal kalau tahu harga akan naik, dan tawarkan kemasan lebih kecil.")
B(T, "backup data loss phone lost broken cybersecurity password data hilang", "How do I protect my store data?", "Paano protektahan ang datos ng tindahan?", "Bagaimana melindungi data toko?",
  "Turn on backups (they're encrypted), use a phone lock and an owner PIN, keep a recovery QR in a safe place, never share passwords, and sign out on shared devices.",
  "I-on ang backup (naka-encrypt), gumamit ng phone lock at owner PIN, itago sa ligtas ang recovery QR, huwag ibigay ang password, at mag-sign out sa shared na device.",
  "Nyalakan cadangan (terenkripsi), pakai kunci HP dan PIN pemilik, simpan QR pemulihan di tempat aman, jangan bagikan sandi, dan keluar dari perangkat bersama.")
B(T, "compliance permit law legal license batas izin hukum", "Which permits does a small store need?", "Anong permit ang kailangan ng maliit na tindahan?", "Izin apa yang perlu untuk toko kecil?",
  "Philippines: barangay clearance, Mayor's or Business Permit (renewed each January), tax registration of the business, and a sanitary permit for food; a free BMBE certificate from the DTI Negosyo Center removes the income tax on a micro store's income. Rules differ by city; ask your municipality. Indonesia: NIB through OSS, plus local permits. Rules differ by city; ask your local office.",
  "Pilipinas: barangay clearance, Mayor's o Business Permit (renew tuwing Enero), tax registration ng negosyo, at sanitary permit kung may pagkain; ang libreng BMBE certificate mula sa DTI Negosyo Center ay nag-aalis ng income tax sa kita ng micro na tindahan. Iba-iba bawat lungsod; magtanong sa munisipyo.",
  "Indonesia: NIB lewat OSS, ditambah izin daerah. Filipina: izin barangay, Business Permit, pendaftaran pajak usaha. Aturan beda tiap kota; tanyakan kantor setempat.")

from bizkb_more import R as _MORE, MORE_TOPICS
for _r in _MORE:
    B(_r[0], _r[1], _r[2], _r[3], _r[4], _r[5], _r[6], _r[7], _r[8] if len(_r) > 8 else ())
    if len(_r) > 9:
        E[-1]["need"] = _r[9]  # the entry matches only a question with one of these words

out = {"v": 3, "about": "KELSON business knowledge (owner, 2026-12-23): public, general know-how for small stores; not legal, tax or financial advice.",
       "topics": {"marketing": "Marketing", "finance": "Finance", "accounting": "Accounting", "sales": "Sales", "logistics": "Logistics & inventory",
                  "data": "Data analysis", "datascience": "Data science", "strategy": "Business strategy", "risk": "Risk management", **MORE_TOPICS},
       "items": E}
assert all(x["a"][0] and x["atl"][0] and x["aid"][0] and x["qid"] for x in E)
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "biz-kb.json")
json.dump(out, open(p, "w"), ensure_ascii=False, separators=(",", ":"))
print(len(E), "entries ->", p)
