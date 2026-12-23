#!/usr/bin/env python3
"""KELSON app knowledge (owner, 2026-12-23): every icon and system in the KELSON POS features guide, plus the owner's
1 question x 10 answers and 100 questions. Each entry: subject, trigger words (English + Tagalog), the question in English
and Tagalog, other wordings, answers in English and Tagalog. The chat matches by words, not word order, so a shuffled or
Tagalog question still finds its entry; KELSON AI (Gemma 4) gets the best entries as facts with every app question.
Run: python3 data/kelson-faq/build_faq.py  ->  data/kelson-faq/app-faq.json"""
import json, os
E = []
def add(s, t, q, tl, a, atl, alt=()):
    E.append({"id": "F%03d" % (len(E) + 1), "s": s, "t": t.split(), "q": q, "tl": tl, "alt": list(alt),
              "a": a if isinstance(a, list) else [a], "atl": atl if isinstance(atl, list) else [atl]})

# ---- Part 1: one question, 10 answers ----
add("offline", "offline internet signal wifi data airplane walang net online",
    "Can KELSON POS work without an internet connection?", "Gumagana ba ang KELSON POS kahit walang internet?",
    ["Yes. It sells, counts stock and makes reports with no signal.",
     "Yes. Scanning, sales and reports keep working even in airplane mode.",
     "Yes. On capable phones, KELSON AI downloads once over Wi-Fi and then works offline.",
     "Yes. The helper chat answers core store questions (prices, stock, expiry, permits, tips) offline.",
     "Yes. The helper's voices work offline once downloaded.",
     "Yes. Find by photo matches products on the phone without sending anything out.",
     "Yes. Store data lives on the device, so the counter keeps working with no connection.",
     "Yes. Cashiers can still sell and track balances on the device when the network drops.",
     "Yes. You don't need live internet to check stock or make basic store reports.",
     "Yes. The internet isn't needed for core POS work; syncing, updates and some online features need it."],
    ["Oo. Nakakabenta, nakakabilang ng stock at nakakagawa ng report kahit walang signal.",
     "Oo. Gumagana pa rin ang scan, benta at report kahit naka-airplane mode.",
     "Oo. Sa malakas na phone, isang beses lang i-download ang KELSON AI sa Wi-Fi, tapos gumagana na offline.",
     "Oo. Sinasagot ng helper chat ang mga tanong sa tindahan (presyo, stock, expiry, permit, tips) kahit offline.",
     "Oo. Gumagana offline ang boses ng helper kapag na-download na.",
     "Oo. Sa phone mismo hinahanap ang produkto sa litrato; walang pinapadala.",
     "Oo. Nasa device ang data ng tindahan, kaya tuloy ang tinda kahit walang koneksyon.",
     "Oo. Puwede pa ring magbenta at mag-lista ng utang sa device kahit nawalan ng network.",
     "Oo. Hindi kailangan ng internet para tingnan ang stock o gumawa ng report.",
     "Oo. Hindi kailangan ng internet sa pangunahing gamit ng POS; ang sync, update at ilang online na feature lang ang kailangan nito."],
    ["does it need internet", "no signal can i still sell", "kailangan ba ng internet", "pwede ba offline", "walang load pwede pa rin"])

# ---- Part 2 + guide ----
A = add
A("about", "kelson pos what ano app", "What is KELSON POS?", "Ano ang KELSON POS?",
  "An all-in-one point of sale, inventory, credit book, reports and helpful assistant app for small stores in the Philippines and Indonesia.",
  "Isang app na may POS, imbentaryo, listahan ng utang, report at helper para sa maliliit na tindahan sa Pilipinas at Indonesia.", ["what does kelson do", "para saan ang kelson"])
A("about", "business type kind negosyo uri", "Which business types does KELSON support?", "Anong klaseng negosyo ang puwede sa KELSON?",
  "Sari-sari and grocery, fast food and canteen, coffee and milk tea, bakery and food stall, barber shop and salon.",
  "Sari-sari at grocery, fast food at karinderya, kape at milk tea, bakery at food stall, barberya at salon.", ["is it for restaurants", "pwede ba sa karinderya", "pwede sa barbershop"])
A("about", "currency peso rupiah pera", "What currencies are supported?", "Anong pera ang gamit?",
  "Philippine pesos and Indonesian rupiah.", "Piso ng Pilipinas at rupiah ng Indonesia.")
A("language", "language tagalog english bahasa wika lengguwahe", "What languages are supported?", "Anong wika ang puwede?",
  "English, Tagalog and Bahasa Indonesia. You choose the country first, then its language in Store settings.",
  "English, Tagalog at Bahasa Indonesia. Pipiliin muna ang bansa, tapos ang wika sa Store settings.", ["change language", "palitan ang wika", "country"])
A("privacy", "privacy law data ra10173 pdp batas", "Which data privacy laws does KELSON follow?", "Anong batas sa privacy ang sinusunod ng KELSON?",
  "The Philippines' Data Privacy Act (RA 10173) and Indonesia's UU PDP.", "Ang Data Privacy Act ng Pilipinas (RA 10173) at UU PDP ng Indonesia.")
A("editions", "edition ways run version device klase", "In how many ways can I run KELSON?", "Ilang paraan para gamitin ang KELSON?",
  "Four: the phone app, the web app, the POS terminal and KELSON for Windows. There's also a separate KELSON Demo app.",
  "Apat: phone app, web app, POS terminal at KELSON para sa Windows. May hiwalay ding KELSON Demo app.")
A("editions", "android phone app tablet install download", "What is the KELSON app for Android?", "Ano ang KELSON app sa Android?",
  "The store app for phones and tablets. It updates its screens by itself, without reinstalling.", "Ang app ng tindahan para sa phone at tablet. Kusa itong nag-a-update, hindi na kailangang i-install ulit.",
  ["where to download", "saan i-download", "apk"])
A("editions", "web browser computer laptop app", "What is the KELSON web app?", "Ano ang KELSON web app?",
  "The same app in a browser. It installs on a computer and opens in the desktop layout with a side menu.", "Parehong app sa browser. Nai-install sa computer at bumubukas sa desktop na may menu sa gilid.")
A("editions", "terminal counter pos locked kaha", "What is the KELSON POS terminal?", "Ano ang KELSON POS terminal?",
  "The same app locked to the POS for the counter. A manager unlocks it.", "Parehong app na naka-lock sa POS para sa counter. Manager ang nag-a-unlock.")
A("editions", "windows desktop icon setup exe computer", "What is KELSON for Windows?", "Ano ang KELSON para sa Windows?",
  "A setup file that puts KELSON and KELSON POS icons on the Desktop and Start menu. Each opens in its own window.",
  "Setup file na naglalagay ng KELSON at KELSON POS na icon sa Desktop at Start menu. Bawat isa ay bumubukas sa sariling window.")
A("editions", "demo sample try practice subukan", "What is KELSON Demo?", "Ano ang KELSON Demo?",
  "A separate demo app with a filled sample store (95 products) and 4 branches, for trying everything. It never mixes with a real store.",
  "Hiwalay na demo app na may sample na tindahan (95 produkto) at 4 na branch para masubukan lahat. Hindi ito humahalo sa totoong tindahan.")
A("updates", "update new version upgrade bagong", "When do app updates install?", "Kailan nag-a-update ang app?",
  "By themselves, when the cashier is idle, never in the middle of a sale.", "Kusa, kapag walang ginagawa ang kahera; hindi kailanman habang may benta.")
A("branches", "branch branches multiple sangay tindahan", "Can I have more than one branch?", "Puwede ba ang maraming branch?",
  "Yes. The main store adds branches, and each keeps its own products, PIN, menu or services. Tap Branch.",
  "Oo. Ang main store ang nagdadagdag ng branch, at bawat isa ay may sariling produkto, PIN, menu o serbisyo. I-tap ang Branch.", ["add branch", "magdagdag ng branch"])
A("branches", "branch kind type different coffee barber salon", "Can branches be different kinds of business?", "Puwede bang iba-iba ang klase ng branch?",
  "Yes: a new sari-sari store, coffee shop, burger shop, barber shop or salon. They're never mixed.",
  "Oo: bagong sari-sari, coffee shop, burger shop, barberya o salon. Hindi sila naghahalo.")
A("branches", "edit store rename change kind archive palitan", "What happens to old goods when I change a store's kind?", "Ano ang mangyayari sa lumang paninda kapag pinalitan ang klase ng tindahan?",
  "They're archived, never deleted, and come back if the store returns to its old kind. Use Branch → ✏️ Edit store.",
  "Itinatabi lang, hindi binubura, at babalik kapag ibinalik ang dating klase. Gamitin ang Branch → ✏️ Edit store.")
A("security", "owner qr card pin forgot branch", "What is the Owner QR?", "Ano ang Owner QR?",
  "A printable ID-size card that opens any branch like the owner PIN and resets forgotten PINs. Find it in Store settings → QR codes.",
  "ID-size na card na puwedeng i-print; nabubuksan nito ang kahit anong branch tulad ng owner PIN at nare-reset ang nakalimutang PIN. Nasa Store settings → QR codes.")
A("backup", "backup restore branch device ibalik", "What happens when I restore a backup on a device that already has a store?", "Ano ang nangyayari kapag nag-restore ng backup sa device na may tindahan na?",
  "The device's own store is kept as a new branch, and the backup becomes the main store. Nothing is deleted.",
  "Ang tindahan sa device ay nagiging bagong branch, at ang backup ang nagiging main store. Walang binubura.")
A("pos", "open pos day manager supervisor buksan", "How is the POS opened each day?", "Paano binubuksan ang POS araw-araw?",
  "A manager, supervisor or owner opens it with a PIN, a password or a staff QR card.", "Binubuksan ng manager, supervisor o may-ari gamit ang PIN, password o staff QR card.")
A("pos", "lock 🔒 pos device kandado", "What does 🔒 Lock do?", "Ano ang ginagawa ng 🔒 Lock?",
  "It locks the device to the POS: no Home or menu. Hold 🔒 for 1.5 seconds and approve to unlock.", "Ini-lo-lock ang device sa POS: walang Home o menu. Pindutin nang matagal ang 🔒 (1.5 segundo) at aprubahan para buksan.")
A("pos", "barcode scan scanner camera flashlight beep gs1", "How does barcode scanning work?", "Paano gumagana ang pag-scan ng barcode?",
  "With the phone's back camera (flashlight and beep) or a USB/Bluetooth scanner. It reads at an angle, far away and in shadow; GS1 codes also give expiry and batch.",
  "Gamit ang likod na camera ng phone (may flashlight at beep) o USB/Bluetooth scanner. Nababasa kahit pahilis, malayo o madilim; ang GS1 code ay may expiry at batch din.", ["scan button", "paano mag scan"])
A("pos", "photo find picture pack 📷 litrato hanap", "What is Find by photo in the POS?", "Ano ang Find by photo sa POS?",
  "Tap 📷 Photo, take a photo of a pack, and KELSON shows the 5 closest products. It's matched on the phone; nothing is sent.",
  "I-tap ang 📷 Photo, kunan ang pakete, at ipapakita ng KELSON ang 5 pinakamalapit na produkto. Sa phone ginagawa; walang pinapadala.")
A("pricing", "price level wholesale suki special regular presyo", "What price levels does KELSON support?", "Anong mga presyo ang mayroon?",
  "Regular, Wholesale, Suki price and Special price. A customer can have their own level, and the lowest price always wins.",
  "Regular, Wholesale, Suki price at Special price. Puwedeng may sariling presyo ang customer, at ang pinakamababa ang laging gamit.")
A("pricing", "size sizes sachet ml product laki", "How are sizes of one product handled?", "Paano ang iba't ibang laki ng isang produkto?",
  "They share one picture; a tap asks \"Which size?\", and each size keeps its own stock and price.", "Iisang litrato; pagka-tap, itatanong kung anong laki, at bawat laki ay may sariling stock at presyo.")
A("pos", "quantity kilo quarter half qty dami", "What quick quantity options are there?", "Anong mabilisang dami ang puwede?",
  "¼ ½ ¾ for goods sold by the kilo, +1 +5 +10 +20, or type the amount. Tap ⋯ on the sale line.", "¼ ½ ¾ para sa kilo, +1 +5 +10 +20, o i-type. I-tap ang ⋯ sa linya ng benta.")
A("pricing", "bulk bundle discount cost below presyo", "How do bulk prices and bundles work?", "Paano ang bulk price at bundle?",
  "Set \"10+ for ₱17.50\" or \"3 for ₱10\" on the product. KELSON works it out by itself and warns if a price is below your cost.",
  "Ilagay ang \"10+ ₱17.50\" o \"3 for ₱10\" sa produkto. Kusa itong kinukuwenta ng KELSON at nagbababala kung mas mababa sa puhunan.")
A("payments", "payment cash ewallet gcash credit bayad", "What payment methods are there?", "Anong paraan ng bayad ang puwede?",
  "Cash, e-wallet and credit (utang). Online shop orders are marked Paid ✅.", "Cash, e-wallet at utang. Ang order sa online shop ay minamarkahang Paid ✅.")
A("payments", "receipt official slip resibo", "Is the KELSON receipt an official receipt?", "Official receipt ba ang resibo ng KELSON?",
  "No. Every slip says \"Order slip · Not an official receipt\".", "Hindi. Nakasulat sa bawat slip ang \"Order slip · Not an official receipt\".")
A("pos", "cashier shift kahera receipt", "Are the cashier and shift printed on receipts?", "Nakalagay ba ang kahera at shift sa resibo?",
  "Yes, on every sale and receipt.", "Oo, sa bawat benta at resibo.")
A("food", "dine takeout sari cooked food luto", "How does a sari-sari store turn on Dine-in / Takeout?", "Paano bubuksan ang Dine-in / Takeout sa sari-sari?",
  "Turn on Settings → Business type → \"Also sells cooked food\".", "Buksan ang Settings → Business type → \"Also sells cooked food\".")
A("food", "menu choices addons canteen burger coffee milk", "What ready food menus are there?", "Anong handang menu ang mayroon?",
  "Filipino canteen, burger, coffee, milk tea, bakery and food stall, with choices and add-ons.", "Karinderya, burger, kape, milk tea, bakery at food stall, may pagpipilian at add-on.")
A("kitchen", "kitchen screen order status kusina", "What are the kitchen screen's order steps?", "Ano ang mga hakbang sa kitchen screen?",
  "New → Start → Done → Served.", "New → Start → Done → Served.")
A("kitchen", "kitchen items made order kusina", "Which items go to the kitchen screen?", "Aling items ang napupunta sa kusina?",
  "Only made-to-order items. Canned goods and bottled drinks are handed over at the counter.", "Yung niluluto lang. Ang de-lata at bote ay inaabot na sa counter.")
A("kitchen", "callout call ready voice tawag", "How do call-outs work?", "Paano gumagana ang call-out?",
  "When the kitchen taps Done, the phone's voice says \"Order K12 for Ana, ready for pick-up!\" and repeats every 15 seconds.",
  "Kapag pinindot ng kusina ang Done, sasabihin ng phone \"Order K12 for Ana, ready for pick-up!\" at uulitin tuwing 15 segundo.")
A("kiosk", "kiosk self order customer number", "What can customers do on the self-order kiosk?", "Ano ang magagawa ng customer sa self-order kiosk?",
  "Choose Dine-in or Takeout, pick food with choices and add-ons, get a number and pay at the counter. It has 🙋 Assist me and ♿ big mode.",
  "Pumili ng Dine-in o Takeout, pumili ng pagkain at add-on, kumuha ng numero at magbayad sa counter. May 🙋 Assist me at ♿ big mode.")
A("kiosk", "senior pwd discount kiosk", "How are Senior and PWD discounts handled on the kiosk?", "Paano ang discount ng Senior at PWD sa kiosk?",
  "The kiosk sends them to the counter, where the ID is checked and the discount given (Philippines).", "Pinapapunta sila ng kiosk sa counter para ma-check ang ID at maibigay ang discount (Pilipinas).")
A("kitchen", "tv mode screen hdmi cast logo", "What is TV mode?", "Ano ang TV mode?",
  "Kitchen → 📺 TV: big text, full screen, through screen cast, the TV's browser or HDMI, with your own kitchen name and logo.",
  "Kitchen → 📺 TV: malaking letra, full screen, gamit ang screen cast, browser ng TV o HDMI, may sariling pangalan at logo.")
A("services", "barber salon service stock haircut serbisyo", "How are barber shops and salons different?", "Paano naiiba ang barberya at salon?",
  "They sell services: no stock count and no kitchen.", "Serbisyo ang binebenta: walang bilang ng stock at walang kusina.")
A("services", "incentive staff commission percent barber salon", "What are the default staff incentives?", "Magkano ang default na incentive ng staff?",
  "20% for barbers and 15% for salons. Checkout asks \"Who did it?\".", "20% sa barbero at 15% sa salon. Itatanong sa checkout kung sino ang gumawa.")
A("stock", "stock tiles low out instock imbentaryo", "What stock tiles are in Products & stock?", "Anong mga tile ang nasa Products & stock?",
  "All, In stock, Low and Out.", "All, In stock, Low at Out.")
A("stock", "sort stock list order ayos", "How can the stock list be sorted?", "Paano aayusin ang listahan ng stock?",
  "A–Z, Fast moving, or Stock low → high.", "A–Z, Fast moving, o Stock low → high.")
A("stock", "quick add photo product 📸 dagdag", "What does 📸 Quick add do?", "Ano ang 📸 Quick add?",
  "Snap a photo and the product is saved at once. It warns if it looks like one you already have.", "Kunan ng litrato at agad nase-save ang produkto. Nagbababala kung kamukha ng meron na.")
A("stock", "fill in names prices costs profit ✏️", "What does ✏️ Fill in do?", "Ano ang ✏️ Fill in?",
  "Enter names, prices and costs in one list, with the profit shown at once.", "Ilagay ang pangalan, presyo at puhunan sa isang listahan; agad lumalabas ang tubo.")
A("stock", "name box ai guess 🏷️ pangalan", "What is the 🏷️ Name box?", "Ano ang 🏷️ Name box?",
  "KELSON AI on the phone suggests a name from the pack photo; it's only a guess until you tap Save.", "Nagmumungkahi ang KELSON AI ng pangalan mula sa litrato; hula lang ito hanggang i-tap mo ang Save.")
A("alerts", "alert low stock expiry notification silent abiso", "Are low-stock and expiry alerts on by default?", "Naka-on ba agad ang abiso sa low stock at expiry?",
  "No. They're off until the owner turns them on in Settings, and silent unless you tap 🔊.", "Hindi. Naka-off hanggang buksan ng may-ari sa Settings, at tahimik maliban kung i-tap ang 🔊.")
A("scanner", "shelf scan photo count brand estante", "What does Shelf Scan do?", "Ano ang Shelf Scan?",
  "Take a shelf photo and KELSON names the brands and estimates counts. The counts are only an estimate; you count and correct them.",
  "Kunan ang estante at sasabihin ng KELSON ang brand at tantyang bilang. Tantya lang ang bilang; ikaw ang magbibilang at magtatama.")
A("scanner", "receipt scan supplier stockin resibo", "What does Receipt Scan do?", "Ano ang Receipt Scan?",
  "It reads a supplier receipt and sends the lines to stock-in for you to check, and checks the total.", "Binabasa ang resibo ng supplier at ipinapasa sa stock-in para i-check mo, kasama ang total.")
A("scanner", "bills scan power water internet bill bayarin", "What does Bills Scan do?", "Ano ang Bills Scan?",
  "It reads power, water and internet bills (company, account no., amount, due date) into the bill form.", "Binabasa ang bill ng kuryente, tubig at internet (kumpanya, account no., halaga, due date) papunta sa bill form.")
A("scanner", "text scan notes notebook handwriting sulat", "What does Text Scan do?", "Ano ang Text Scan?",
  "It reads notes and notebooks into text to copy. It's still being improved for handwriting.", "Binabasa ang notes at kuwaderno para makopya. Pinapahusay pa ito sa sulat-kamay.")
A("scanner", "scan saved automatic check confirm", "Are scans saved automatically?", "Awtomatiko bang nase-save ang scan?",
  "No. Nothing is saved without your check.", "Hindi. Walang nase-save nang hindi mo tinitingnan.")
A("scanner", "learn correct wrong edit ✅ ❌ ✏️ turo", "How does KELSON learn from scan fixes?", "Paano natututo ang KELSON sa mga pagtatama?",
  "After every scan tap ✅ Correct, ❌ Wrong or ✏️ Edit; KELSON learns from your fixes on your phone.", "Pagkatapos ng scan, i-tap ang ✅ Correct, ❌ Wrong o ✏️ Edit; natututo ang KELSON sa phone mo.")
A("reports", "report today everyone ulat ngayon", "Which report can everyone see?", "Aling report ang nakikita ng lahat?",
  "Today's report.", "Ang report ngayong araw.")
A("reports", "report pin owner week month year", "Which reports need the owner PIN?", "Aling report ang kailangan ng owner PIN?",
  "7 days, 30 days and 1 year.", "7 araw, 30 araw at 1 taon.")
A("reports", "export csv download excel report", "Can reports be exported?", "Puwede bang i-download ang report?",
  "Yes. Reports → Download CSV.", "Oo. Reports → Download CSV.")
A("reports", "profit loss lines sales net gross expenses", "What lines are in the profit and loss?", "Ano ang laman ng profit and loss?",
  "Sales, Net sales, Cost of goods sold, Gross profit, Total expenses and Net profit.", "Sales, Net sales, Cost of goods sold, Gross profit, Total expenses at Net profit.")
A("reports", "forecast next weeks payday 📈 hula", "What does the Next 2 weeks forecast show?", "Ano ang Next 2 weeks forecast?",
  "Expected sales per day, products that will run out and a suggested order, using paydays and weekdays.", "Inaasahang benta bawat araw, mauubos na produkto at mungkahing order, kasama ang sahod at araw ng linggo.")
A("reports", "supplier order message sms send", "Does KELSON send supplier orders by itself?", "Kusa bang nagpapadala ng order sa supplier ang KELSON?",
  "No. It makes a ready message to copy, share or SMS. Nothing is sent by itself.", "Hindi. Gumagawa ito ng mensahe na puwedeng kopyahin o i-SMS. Walang kusang pinapadala.")
A("reports", "top products best seller 🏆 mabenta", "What does 🏆 Top products show?", "Ano ang 🏆 Top products?",
  "The top 5 by units, money or profit, plus goods with stock but no sales.", "Top 5 ayon sa dami, pera o tubo, pati paninda na hindi nabebenta.")
A("reports", "busiest hours hour 🕐 oras", "What does 🕐 Busiest hours show?", "Ano ang 🕐 Busiest hours?",
  "Sales by hour, the busiest and quietest hours, and a plain tip.", "Benta bawat oras, pinakamatao at pinakatahimik na oras, at isang payo.")
A("reports", "channel online live store 📣", "Which channels are compared in Sales by channel?", "Anong channel ang kinukumpara?",
  "Store, online shop and live sale.", "Tindahan, online shop at live sale.")
A("credit", "utang credit customer privacy name", "How is customer credit (utang) kept private?", "Paano pinoprotektahan ang listahan ng utang?",
  "Customer names stay with the owner and are never shared. Tap Credit to see each customer's balance.", "Sa may-ari lang ang pangalan ng customer at hindi ibinabahagi. I-tap ang Credit para makita ang balanse.")
A("live", "live sale mine hold stock 🔴", "How does 🔴 Live sale hold stock?", "Paano nire-reserve ng 🔴 Live sale ang stock?",
  "Live sale is set aside for a later version (Next). It isn't in the app now.", "Nakatabi muna ang Live sale para sa susunod na bersyon (Next). Wala ito sa app ngayon.")
A("live", "live tools timer card buyers", "What other tools are in Live sale?", "Ano pa ang nasa Live sale?",
  "Live sale is set aside for a later version (Next). It isn't in the app now.", "Nakatabi muna ang Live sale para sa susunod na bersyon (Next). Wala ito sa app ngayon.")
A("online", "online shop link delivery cod qr bank", "What's in the online shop link?", "Ano ang laman ng online shop link?",
  "Your store's name, a ready post, delivery choices, cash on delivery, your QR Ph picture and bank accounts; orders come by Messenger, WhatsApp or SMS. It's \"Coming soon\" in the store app.",
  "Pangalan ng tindahan, handang post, delivery, COD, QR Ph at bank account; dumarating ang order sa Messenger, WhatsApp o SMS. \"Coming soon\" pa sa store app.")
A("online", "payment verify check online order", "Does KELSON check payments for online orders?", "Chine-check ba ng KELSON ang bayad sa online order?",
  "No. KELSON doesn't check payments; the store checks them.", "Hindi. Ang tindahan ang nagche-check ng bayad.")
A("live", "what say script lines 💡", "What is 💡 What to say?", "Ano ang 💡 What to say?",
  "Part of Live sale, which is set aside for a later version (Next). It isn't in the app now.", "Bahagi ng Live sale, na nakatabi muna para sa susunod na bersyon (Next). Wala ito sa app ngayon.")
A("points", "points shelf photo earn puntos", "How do I earn points?", "Paano kumita ng puntos?",
  "Home → 📸 Shelf photos: 10 points for every photo KELSON approves.", "Home → 📸 Shelf photos: 10 puntos sa bawat litrato na aprubado ng KELSON.")
A("voice", "voice assistant hold mic 🎤 boses", "How do I use the voice assistant?", "Paano gamitin ang voice assistant?",
  "Hold the helper button for 2 seconds and speak. It answers aloud, turn by turn.", "Pindutin nang 2 segundo ang helper button at magsalita. Sasagot ito nang malakas.")
A("helper", "helper unsure team ask later balikan", "What happens when the helper isn't sure?", "Ano ang nangyayari kapag hindi sigurado ang helper?",
  "It can ask KELSON's team (only the question, with names and numbers removed) and reply later in the chat.", "Puwede nitong itanong sa KELSON team (ang tanong lang, walang pangalan at numero) at babalikan ka sa chat.")
A("privacy", "remove names emails numbers support send", "What is removed before a question is sent?", "Ano ang tinatanggal bago ipadala ang tanong?",
  "Names, emails and long numbers.", "Mga pangalan, email at mahahabang numero.")
A("security", "fingerprint face lock pin pattern phone", "How does the phone's lock work with KELSON?", "Paano gumagana ang lock ng phone sa KELSON?",
  "Fingerprint, face, PIN or pattern are checked by the phone itself; KELSON never sees or keeps them.", "Ang phone mismo ang nagche-check ng fingerprint, mukha, PIN o pattern; hindi ito nakikita o tinatago ng KELSON.")
A("security", "recovery qr password forgot card", "What is the Recovery QR?", "Ano ang Recovery QR?",
  "A printable card (or JPEG photo) for a forgotten password. It works once.", "Card na puwedeng i-print (o JPEG) para sa nakalimutang password. Isang beses lang gumagana.")
A("security", "logout log out session clear", "What does a full log out clear?", "Ano ang nawawala sa buong log out?",
  "Unlocked PINs, the POS lock and the opened POS. Nothing is deleted.", "Ang mga bukas na PIN, POS lock at bukas na POS. Walang binubura.")
A("security", "staff qr card code hash", "How are staff QR card codes stored?", "Paano tinatago ang code ng staff QR card?",
  "Only salted hashes are saved; the codes are shown once.", "Salted hash lang ang naka-save; isang beses lang ipinapakita ang code.")
A("backup", "backup encrypted safe ligtas", "Are backups encrypted?", "Naka-encrypt ba ang backup?",
  "Yes.", "Oo.")
A("privacy", "ads sell data advertising", "Does KELSON sell store data or show ads?", "Nagbebenta ba ng data o may ads ang KELSON?",
  "No.", "Hindi.")
A("privacy", "online photo reading off settings", "Can online photo reading be turned off?", "Puwede bang i-off ang online na pagbasa ng litrato?",
  "Yes, in Settings.", "Oo, sa Settings.")
A("devices", "cheap phone slow light lag mabagal", "How does KELSON work on cheap phones?", "Paano sa murang phone?",
  "It checks how strong the phone is and turns off heavy effects on light devices.", "Tinitingnan nito ang lakas ng phone at pinapatay ang mabibigat na effect sa mahinang device.")
A("next", "next soon coming planned future", "What isn't built yet?", "Ano ang hindi pa tapos?",
  "Next: streaming the live sale from the app, tracking links per online order, DataMatrix on the scanner website, and a smarter photo find and shelf check for cheap phones.",
  "Susunod: live streaming mula sa app, tracking link bawat online order, DataMatrix sa scanner website, at mas matalinong photo find at shelf check sa murang phone.")
A("pricing", "hide peso amount home privacy", "Can I hide the peso amounts on Home?", "Puwede bang itago ang halaga sa Home?",
  "Yes, tap \"Hide ₱\".", "Oo, i-tap ang \"Hide ₱\".")
A("reports", "sales today cash ewallet credit breakdown", "What's under Sales today?", "Ano ang nasa Sales today?",
  "Profit, number of sales, spending, and the split between cash, e-wallet and credit.", "Tubo, bilang ng benta, gastos, at hati ng cash, e-wallet at utang.")
A("menu", "menu side rail home pos stock scan credit reports branch", "What's in the side menu?", "Ano ang nasa menu sa gilid?",
  "Home, POS, Stock, Scan, Credit, Reports and Branch, plus shortcuts like Stock in, Expiry, Bills, Attendance and Smart tips.",
  "Home, POS, Stock, Scan, Credit, Reports at Branch, pati Stock in, Expiry, Bills, Attendance at Smart tips.")
A("pos", "custom item sale manual", "Can I add a custom item during a sale?", "Puwede bang magdagdag ng custom item?",
  "Yes, tap Custom item in the POS.", "Oo, i-tap ang Custom item sa POS.")
A("pos", "bills hold open tab", "Can I keep open bills in the POS?", "Puwede bang mag-iwan ng bukas na bill?",
  "Yes, the Bills button shows the open bills.", "Oo, nasa Bills button ang mga bukas na bill.")
A("stock", "expiry batch gs1 track petsa", "How do I track expiry dates and batches?", "Paano sundan ang expiry at batch?",
  "Stock → Expiry; scanning the GS1 code on a pack fills them in.", "Stock → Expiry; ang pag-scan ng GS1 code ang magpupuno nito.")
A("reports", "sales history recent past", "Can I see past sales?", "Puwede bang makita ang mga nakaraang benta?",
  "Yes, in Recent sales on Home and in Reports.", "Oo, sa Recent sales sa Home at sa Reports.")
A("reports", "expenses cogs net profit gastos", "Are expenses kept apart from the cost of goods?", "Hiwalay ba ang gastos sa puhunan ng paninda?",
  "Yes. Reports shows Cost of goods sold, Total expenses and Net profit after expenses.", "Oo. Makikita sa Reports ang Cost of goods sold, Total expenses at Net profit.")
A("stock", "supplier orders restock list", "Can I manage supplier orders?", "Puwede bang mag-ayos ng order sa supplier?",
  "Yes: Orders and the Restock list in Stock, and the forecast's supplier order message.", "Oo: Orders at Restock list sa Stock, at ang supplier order sa forecast.")
A("staff", "attendance staff time in", "Is there an attendance feature?", "May attendance ba?",
  "Yes, Attendance is in the shortcuts.", "Oo, nasa shortcuts ang Attendance.")
A("helper", "permit business tips questions ask", "Does the helper answer permit questions?", "Sumasagot ba ang helper tungkol sa permit?",
  "Yes: prices, stock, expiry, permits and business tips.", "Oo: presyo, stock, expiry, permit at business tips.")
A("helper", "what can you do abilities", "Can the helper list what it can do?", "Kaya bang sabihin ng helper ang kaya niya?",
  "Yes, ask \"What can you do?\".", "Oo, itanong ang \"What can you do?\".")
A("devices", "big screen tablet computer layout", "How does it look on big screens?", "Paano sa malaking screen?",
  "Big screens get the side-menu layout.", "May menu sa gilid ang malalaking screen.")
A("privacy", "data stored where device", "Where is store data kept?", "Saan nakatago ang data ng tindahan?",
  "On the device itself; backups are encrypted.", "Sa device mismo; naka-encrypt ang backup.")
A("helper", "ai phone download wifi offline kelson", "What is KELSON AI on the phone?", "Ano ang KELSON AI sa phone?",
  "On capable phones it downloads once on Wi-Fi and then works with no internet.", "Sa malakas na phone, isang beses i-download sa Wi-Fi tapos gumagana kahit walang internet.")
A("helper", "support chat team talk 💬", "How do I talk to KELSON support?", "Paano kausapin ang KELSON support?",
  "Chat ＋ → Talk to KELSON support. Names, emails and long numbers are removed before sending.", "Chat ＋ → Talk to KELSON support. Tinatanggal ang pangalan, email at mahabang numero bago ipadala.")
A("voice", "voices tagalog filipino indonesian natural", "What voices does the helper use?", "Anong boses ang gamit ng helper?",
  "English, Filipino and Indonesian voices from the phone itself, free and offline once downloaded.", "Boses na English, Filipino at Indonesian mula sa phone, libre at offline kapag na-download.")
A("kitchen", "pos or kitchen device job choose", "How does a device become the POS or the kitchen?", "Paano magiging POS o kusina ang device?",
  "Each device chooses 🧾 POS or 👨‍🍳 Kitchen when the store opens; the kitchen device locks to the kitchen screen.", "Pipili ang bawat device ng 🧾 POS o 👨‍🍳 Kitchen pagbukas; naka-lock sa kitchen screen ang kusina.")
A("pos", "store hours shifts cashier open", "Can I set store hours and shifts?", "Puwede bang itakda ang oras at shift?",
  "Yes: store hours, shifts and who may open the POS, from the bar at the top of the POS.", "Oo: oras ng tindahan, shift at kung sino ang puwedeng magbukas ng POS, sa bar sa itaas ng POS.")
A("stock", "demo store sample products 🧪", "What is the 🧪 Demo store?", "Ano ang 🧪 Demo store?",
  "95 sample products with sales for learning the app, in the Demo app only.", "95 sample na produkto na may benta para matutunan ang app, sa Demo app lang.")
A("branches", "which store choose login switch", "How do I switch stores?", "Paano lumipat ng tindahan?",
  "After log-in, \"Which store?\" lists your stores. Once one is open, log out to switch.", "Pagka-log in, ililista ng \"Which store?\" ang mga tindahan. Kapag may bukas na, mag-log out para lumipat.")
A("online", "order chat customer accept ready pos", "How do online orders work?", "Paano ang online order?",
  "Customers place an order and chat with the store; the store accepts it, marks it ready and loads it into the POS.", "Mag-o-order at makikipag-chat ang customer; tatanggapin ng tindahan, imamarkang ready at ilalagay sa POS.")

from faq_id import ID as _ID  # Bahasa Indonesia (owner, 2026-12-23)
for _x in E:
    if _x["id"] in _ID: _x["qid"], _x["aid"] = _ID[_x["id"]][0], [_ID[_x["id"]][1]]
assert all("qid" in _x for _x in E), "every entry needs Bahasa Indonesia"
out = {"v": 2, "about": "KELSON app knowledge (owner, 2026-12-23). Public facts about the app only.", "items": E}
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "app-faq.json")
json.dump(out, open(p, "w"), ensure_ascii=False, separators=(",", ":"))
print(len(E), "entries ->", p)
