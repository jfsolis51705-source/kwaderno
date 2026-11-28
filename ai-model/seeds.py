# Training examples for the KELSON meaning model: what customers ask a small store, coffee shop, online shop or service.
# English, Tagalog / Taglish, Urdu script and Roman Urdu. {P} = a product, {T} = a time, {D} = a day.
SEEDS = {
 "hours": [
  "what time do you open", "what time do you close", "what are your opening hours", "are you open today", "are you open now", "open ba kayo ngayon",
  "until what time are you open", "store hours please", "when do you open tomorrow", "are you open on {D}", "open pa kayo", "bukas ba kayo bukas",
  "anong oras kayo nagbubukas", "anong oras kayo nagsasara", "hanggang anong oras kayo", "sarado ba kayo ngayon", "bukas po ba kayo sa {D}",
  "is the shop open at {T}", "do you open early", "late na ba kayo nagsasara", "open 24 hours ba kayo", "what time is closing",
  "dukan kab khulti hai", "aap kab tak khule hain", "kya abhi dukan khuli hai", "kal kitne baje kholenge", "{D} ko khule hain",
  "دکان کب کھلتی ہے", "آپ کب تک کھلے ہیں", "کیا ابھی دکان کھلی ہے", "کل کتنے بجے کھولیں گے", "اوقات کیا ہیں", "are you closed on holidays",
 ],
 "location": [
  "where are you located", "where is your store", "what is your address", "how do i get there", "send me your location", "pin location please",
  "saan kayo", "saan po ang tindahan nyo", "saan banda kayo", "ano address nyo", "malapit ba kayo sa {L}", "may landmark ba",
  "where is the shop near {L}", "do you have a map", "which street are you on", "paano pumunta dyan", "saan ang branch nyo",
  "aap kahan hain", "dukan kahan hai", "apna pata bhej dein", "location bhejo", "{L} ke paas ho kya",
  "آپ کہاں ہیں", "دکان کہاں ہے", "اپنا پتہ بھیج دیں", "لوکیشن بھیجیں", "do you have another branch",
 ],
 "delivery": [
  "do you deliver", "can you deliver to {L}", "how much is the delivery fee", "is delivery free", "how long is delivery", "can you send it to my house",
  "nagdedeliver ba kayo", "may delivery po ba", "pwede ipadeliver", "magkano delivery fee", "libre ba delivery", "ilang minuto bago dumating",
  "pwede pahatid sa bahay", "hanggang saan kayo nagdedeliver", "do you ship nationwide", "same day delivery ba", "can a rider pick it up",
  "home delivery hai", "delivery kitne ki hai", "ghar pe bhej sakte ho", "{L} mein delivery karte ho", "kitni der mein pohnchega",
  "ہوم ڈیلیوری ہے", "ڈیلیوری کتنے کی ہے", "گھر پر بھیج سکتے ہیں", "کتنی دیر میں پہنچے گا", "do you do cash on delivery shipping",
 ],
 "payment": [
  "how can i pay", "do you accept e-wallet", "can i pay by bank transfer", "do you accept card", "cash only ba", "payment methods please",
  "paano magbayad", "pwede ba e-wallet", "tumatanggap ba kayo ng card", "pwede bank transfer", "cash lang ba", "pwede ba cod",
  "can i pay when it arrives", "what is your account number", "send me your payment details", "pwede ba magbayad pagdating",
  "payment kaise karoon", "card chalta hai", "online payment le lete ho", "mobile wallet chalega", "cash on delivery hai",
  "ادائیگی کیسے کروں", "کارڈ چلتا ہے", "آن لائن ادائیگی ہو سکتی ہے", "صرف نقد", "can i pay half now half later",
 ],
 "credit": [
  "can i pay later", "can i take it on credit", "pwede pautang", "pwede ba utang muna", "pwede ilista muna", "bayaran ko sa sweldo",
  "can i pay next week", "do you allow credit", "pwede ba hulugan", "installment ba", "pautang naman po", "isulat mo muna sa utang ko",
  "udhaar mil sakta hai", "baad mein paise de doon", "khata likh lo", "agle mahine de doonga", "ادھار مل سکتا ہے", "بعد میں پیسے دے دوں",
  "کھاتے میں لکھ لیں", "how much is my balance", "magkano na utang ko", "mera kitna udhaar hai", "میرا کتنا ادھار ہے",
 ],
 "price": [
  "how much is {P}", "magkano {P}", "magkano po ang {P}", "price of {P}", "what is the price", "how much per piece",
  "{P} how much", "hm {P}", "magkano isa", "magkano kilo", "presyo ng {P}", "ilan ang presyo", "what does {P} cost",
  "{P} kitne ka hai", "{P} ki qeemat kya hai", "kitne ka hai", "rate kya hai", "{P} کتنے کا ہے", "{P} کی قیمت کیا ہے", "قیمت کیا ہے",
  "is {P} expensive", "magkano lahat", "total how much", "price list please",
 ],
 "availability": [
  "do you have {P}", "is {P} available", "may {P} ba kayo", "meron ba kayong {P}", "available pa ba {P}", "in stock ba {P}",
  "may stock pa ba", "wala na ba {P}", "kailan darating ang {P}", "do you sell {P}", "nagbebenta ba kayo ng {P}", "is it still available",
  "{P} hai", "{P} milega", "{P} available hai", "kya aap ke paas {P} hai", "stock mein hai", "{P} ہے", "کیا {P} ملے گا", "{P} دستیاب ہے",
  "when will {P} be back", "sold out na ba", "may bagong stock ba",
 ],
 "order": [
  "how do i order", "i want to order", "can i order {P}", "pa order po", "pabili po ng {P}", "order ko 2 {P}", "paano umorder",
  "can i reserve {P}", "pa reserve po", "i'd like to buy {P}", "pwede ba mag pre order", "kukunin ko mamaya", "can you set aside {P} for me",
  "order kaise karoon", "mujhe {P} chahiye", "2 {P} bhej do", "{P} order karna hai", "آرڈر کیسے کروں", "مجھے {P} چاہیے", "{P} آرڈر کرنا ہے",
  "how to place an order", "add to my order",
 ],
 "booking": [
  "can i book an appointment", "do you take reservations", "can i reserve a table", "pa book po ng schedule", "available ba kayo bukas ng {T}",
  "pwede ba magpa appointment", "can i book a haircut", "is there a slot at {T}", "walk in ba or appointment", "pa reserve ng table for 4",
  "appointment mil sakti hai", "kal {T} ka time de do", "table book karni hai", "اپائنٹمنٹ مل سکتی ہے", "ٹیبل بک کرنی ہے", "کل کا ٹائم دے دیں",
  "how long is the waiting time", "do i need to book ahead",
 ],
 "contact": [
  "what is your number", "how can i contact you", "can i call you", "do you have viber", "ano number nyo", "pwede ba tumawag",
  "paano kayo makokontak", "may facebook page ba kayo", "give me your phone number", "what is your email",
  "aap ka number kya hai", "raabta kaise karoon", "call kar sakta hoon", "آپ کا نمبر کیا ہے", "رابطہ کیسے کروں", "فون کر سکتا ہوں",
 ],
 "menu": [
  "what do you sell", "what is on the menu", "can i see the menu", "ano tinda nyo", "ano meron kayo", "anong paninda nyo",
  "what services do you offer", "do you have a price list", "what flavors do you have", "anong flavors meron", "ano ang bestseller nyo",
  "what do you recommend", "ano masarap dito", "list of products please", "aap kya bechte hain", "menu dikhao", "kya kya milta hai",
  "آپ کیا بیچتے ہیں", "مینو دکھائیں", "کیا کیا ملتا ہے", "what's your best seller", "do you have new items",
 ],
 "returns": [
  "can i return this", "do you accept returns", "can i exchange it", "the item is damaged", "may sira yung nabili ko", "pwede ba ipapalit",
  "refund please", "expired yung binigay nyo", "wrong item ang dumating", "is there a warranty", "may warranty ba",
  "wapas ho sakta hai", "badal sakte hain", "kharab nikla", "واپس ہو سکتا ہے", "بدل سکتے ہیں", "خراب نکلا", "paisay wapas karo",
 ],
 "discount": [
  "do you have a discount", "any promo today", "may discount ba", "pwede tawad", "last price na", "may sale ba kayo",
  "discount for senior", "may freebie ba", "buy 1 take 1 ba", "can you lower the price", "any voucher",
  "discount milega", "kam kar do", "koi offer hai", "رعایت ملے گی", "کم کر دیں", "کوئی آفر ہے", "best price kya hogi",
 ],
 "wholesale": [
  "do you sell wholesale", "price for bulk orders", "can i buy by the box", "pakyawan ba", "magkano per case", "bulk order for office",
  "do you supply to stores", "reseller price please", "per dozen magkano", "wholesale rate kya hai", "carton ka rate", "thok mein milega",
  "ہول سیل ریٹ کیا ہے", "کارٹن کا ریٹ", "تھوک میں ملے گا", "can i order 100 pieces",
 ],
 "wifi": [
  "do you have wifi", "what is the wifi password", "may wifi ba kayo", "ano password ng wifi", "is there internet here", "free wifi ba",
  "wifi hai", "wifi ka password kya hai", "وائی فائی ہے", "وائی فائی کا پاس ورڈ", "can i charge my phone here", "may saksakan ba",
 ],
 "parking": [
  "do you have parking", "where can i park", "may parking ba", "saan pwede mag park", "is parking free", "parking hai", "gaari kahan khari karoon",
  "پارکنگ ہے", "گاڑی کہاں کھڑی کروں", "is there motorcycle parking",
 ],
 "dine_in": [
  "can we eat there", "is dine in available", "pwede kumain dyan", "may upuan ba", "do you have aircon", "is it pet friendly", "pwede ba aso",
  "how many seats do you have", "can we stay and study", "baith ke kha sakte hain", "andar baithne ki jagah hai", "اندر بیٹھنے کی جگہ ہے",
  "kids friendly ba", "may cr ba", "do you have a restroom",
 ],
 "greeting": [
  "hi", "hello", "good morning", "good evening", "hello po", "magandang umaga", "magandang hapon", "kumusta", "hey there", "yo",
  "assalam o alaikum", "salam", "aoa", "السلام علیکم", "سلام", "is anyone there", "may tao ba",
 ],
 "thanks": [
  "thank you", "thanks", "salamat", "salamat po", "maraming salamat", "ty", "thank u so much", "ok thanks", "sige salamat", "noted thanks",
  "shukriya", "bohat shukriya", "jazakallah", "شکریہ", "بہت شکریہ", "great thanks",
 ],
 "human": [
  "can i talk to the owner", "i want to talk to a person", "real person please", "pakausap sa may ari", "tao po ba to", "is this a bot",
  "i have a complaint", "may reklamo ako", "you charged me wrong", "mali ang sukli", "i was overcharged", "connect me to staff",
  "malik se baat karni hai", "kisi insaan se baat karao", "shikayat hai", "مالک سے بات کرنی ہے", "شکایت ہے", "انسان سے بات کرائیں",
  "this is urgent", "call me back please",
 ],
}
FILL = {
 "P": ["coke", "coca cola", "rice", "bigas", "sugar", "asukal", "eggs", "itlog", "iced latte", "spanish latte", "ensaymada", "bread", "pandesal", "noodles",
       "pancit canton", "sardines", "tuna", "shampoo", "soap", "load", "cooking oil", "mantika", "milk", "gatas", "coffee", "kape", "cake", "haircut",
       "atta", "chawal", "cheeni", "doodh", "chai patti", "tapal", "biryani masala", "anday", "ghee", "چینی", "دودھ", "چاول", "آٹا", "انڈے", "shirt", "dress", "phone case"],
 "T": ["7am", "8 am", "10", "3pm", "6:30", "9 pm", "noon", "tanghali", "mamayang gabi", "subah 9 baje", "shaam 5 baje", "صبح", "شام"],
 "D": ["sunday", "linggo", "saturday", "sabado", "monday", "lunes", "holiday", "pasko", "friday", "jumma", "eid", "جمعہ", "اتوار"],
 "L": ["the market", "palengke", "the church", "simbahan", "school", "barangay hall", "mall", "gulberg", "model town", "masjid", "bazaar", "بازار", "مسجد"],
}
MORE = {
 "hours": ["are you still open", "what days are you open", "do you open on weekends", "open na po ba", "nagbukas na ba kayo", "what time can i come", "abhi khule ho", "itwar ko band hota hai", "dukan kitne baje band hoti hai", "سٹور کتنے بجے بند ہوتا ہے", "closed ba kayo today", "is the store closed"],
 "location": ["how do i find you", "what's the exact address", "anong street kayo", "saang barangay kayo", "near what landmark", "dukan kis jagah pe hai", "kahan aana hai", "address bata do", "share your location", "کس جگہ آنا ہے", "how far are you", "directions to your shop"],
 "delivery": ["how long will it take to arrive", "when will my order arrive", "do you deliver outside the city", "may shipping fee ba", "ilang araw ang shipping", "kailan darating order ko", "parcel kab tak aayega", "kitne din lagenge", "delivery charges kya hain", "کتنے دن لگیں گے", "can you drop it off", "ihahatid nyo ba"],
 "payment": ["do you take bank cards", "pwede ba bayad online", "how do i send payment", "saan ko ipapadala bayad", "can i pay with my phone wallet", "qr payment ba", "phone wallet chalega", "account number bhej do", "bank mein paise bhej doon", "اکاؤنٹ نمبر بھیج دیں", "is payment on delivery ok", "do you need advance payment"],
 "credit": ["pay you on friday", "can i owe you", "pwede bukas na bayad", "bayad ko next week", "utang muna ako", "pa-lista po", "credit lena hai", "tankhwah pe de doonga", "kal paise de doonga", "تنخواہ پر دے دوں گا", "do you have a tab system", "can i pay in installments"],
 "order": ["i want to get 2 of those", "pa-order ako", "kunin ko yung 1 kilo", "reserve mo ako ng 2", "i'll take three please", "add 2 more", "mujhe do packet chahiye", "teen kilo de do", "ek order laga do", "دو پیکٹ دے دیں", "please prepare my order", "for pickup later"],
 "contact": ["how can i message you", "do you have whatsapp", "saan kayo pwedeng i-text", "may cellphone number ba kayo", "contact number please", "whatsapp number do", "phone number bataien", "رابطہ نمبر", "who can i talk to about orders", "email address please"],
 "menu": ["what can i buy here", "what products do you have", "ano mga available", "anong klase ng kape meron", "show me your items", "kya kya available hai", "aap ke paas kya kya hai", "کون سی چیزیں ہیں", "what services are there", "what's popular here", "ano mabenta dito", "do you have a catalog"],
 "returns": ["the product is defective", "may problema yung item", "it doesn't work", "di gumagana", "wrong size can i change", "pwede ibalik", "ye chal nahi raha", "galat cheez aa gayi", "غلط چیز آ گئی", "missing item in my order", "kulang yung order ko", "can i get my money back"],
 "discount": ["is there a promo code", "can i get it cheaper", "pwede pa bawasan", "may tawad pa ba", "any deals", "senior discount ba", "kuch discount do", "rate kam karo", "قیمت کم کریں", "student discount", "free shipping promo", "buy more save more"],
 "wholesale": ["price if i buy many", "bulk price please", "magkano pag marami", "pang negosyo price", "reseller po ako", "do you supply sari sari stores", "zyada lene pe rate", "dukan ke liye maal chahiye", "زیادہ لینے پر ریٹ", "case price", "per box price", "can i be a distributor"],
 "wifi": ["internet available", "may signal ba dyan", "wifi name", "can i work on my laptop there", "laptop charge kar sakte", "is there a power outlet"],
 "parking": ["can i park in front", "may parking space ba", "parking for motorcycles", "gaari park ho jayegi", "bike parking hai", "is it easy to park"],
 "dine_in": ["can i stay inside", "may tables ba", "pwede mag dine in", "is it air conditioned", "malamig ba dyan", "can we hang out there", "family seating hai", "andar baith sakte hain", "اے سی ہے", "is there a comfort room", "can i bring kids"],
 "booking": ["can i schedule a visit", "pwede magpa schedule", "available slot today", "can i come at 4pm for a service", "do you accept walk ins", "time slot chahiye", "booking ho sakti hai", "بکنگ ہو سکتی ہے", "reserve a seat for tonight", "pa book ng table"],
 "greeting": ["good afternoon", "hi po", "hello there", "magandang gabi", "assalamualaikum", "hello ji", "heyyy", "anyone here"],
 "thanks": ["thanks a lot", "salamat ha", "ok po salamat", "thank you so much po", "shukria bhai", "meherbani", "appreciate it", "thanks noted"],
 "human": ["i want a human", "can someone call me", "need to talk to the manager", "pakausap naman sa tao", "may problema sa sukli", "you charged me twice", "doble ang singil", "manager se baat karao", "paise zyada kaat liye", "زیادہ پیسے کاٹ لیے", "i want to complain", "i'm not happy with the service"],
 "price": ["what's the cost", "how much each", "price per kilo", "magkano per piraso", "how much for one", "ek kitne ka", "kilo kitne ka", "ایک کتنے کا", "price please", "magkano na ngayon"],
 "availability": ["do you still have some", "is there stock", "available na ba ulit", "may natira pa ba", "kya stock aa gaya", "abhi milega", "ابھی ملے گا", "do you carry this brand", "may ganito ba kayo", "is it in stock today"],
}
for k, v in MORE.items(): SEEDS[k] = SEEDS[k] + v
