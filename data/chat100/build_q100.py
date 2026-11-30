import re,json,sys
t=open('q100_original.txt').read()
items=[];theme=None;cur=None
for ln in t.split('\n'):
    s=ln.strip(); m=re.match(r'^(\d{1,3})\.\s+(.*)$',s)
    if m and not s.startswith('*'):
        txt=m.group(2).strip()
        if txt.endswith('?'): cur={'q':txt,'theme':theme}; items.append(cur)
        else: theme=txt
        continue
    if s.startswith('* Core Idea:') and cur: cur['core']=s.split(':',1)[1].strip()
    elif s.startswith('* 10 Variations:') and cur: cur['vars']=[p.strip() for p in re.split(r'\(\d{1,2}\)\s*',s.split(':',1)[1]) if p.strip()]
items=[x for x in items if 'core' in x and len(x.get('vars',[]))==10]
for k,x in enumerate(items): x['n']=k+1
assert len(items)==100, len(items)
R=[(r"\bGCash,? (or|and|/) Maya\b","e-wallets"),(r"\bMaya,? (or|and|/) GCash\b","e-wallets"),(r"\bGCash/Maya\b","e-wallets"),(r"\bGCash\b","e-wallet"),(r"\bMaya\b","e-wallet"),
   (r"\bFacebook Messenger\b","chat apps"),(r"\bMessenger\b","chat app"),(r"\bViber\b","chat app"),(r"\bFacebook\b","social media"),(r"\bTikTok\b","social media"),
   (r"\bGoogle Maps\b","online maps"),(r"\bAlfamart\b","convenience chains"),(r"\bPuregold\b","big supermarkets"),(r"\bS&R\b","wholesale clubs"),(r"\bLanders\b","wholesale clubs"),
   (r"\bMeralco\b","electric company")]
FIX=[("Instant coffee sachets like Kopiko and Nescafe move fastest.","Instant coffee sachets move fastest."),
("Instant coffee sachets like Kopiko and Nescafe move fastest","Instant coffee sachets move fastest"),
("like Tang and Nestea","of juice and iced tea"),("Isotonic energy drinks like Gatorade and Cobra","Sports and energy drinks"),
("like big supermarkets or Dali","such as big supermarkets"),("like wholesale clubs or wholesale clubs","such as wholesale clubs"),
("Having a separate e-wallet account for store e-wallet transactions","Having a separate e-wallet account just for the store"),
("Apps like Lista send automatic SMS or chat app reminders","Record-keeping apps can send automatic SMS or chat reminders"),
("like e-wallet, e-wallet, and e-load","like e-wallet services and e-load"),("for e-wallet, E-Load, Ice, and Cold Drinks","for E-Wallet, E-Load, Ice and Cold Drinks"),
("monthly electric company bill","monthly electricity bill"),("Do you accept e-wallet, e-wallet, or other digital payments?","Do you accept e-wallets or other digital payments?"),
("e-wallets QR","e-wallet QR"),("via e-wallet QR code","via an e-wallet QR code"),("Google Sheets or Excel on my phone","A simple spreadsheet on my phone"),
("chat app groups connect me","Chat groups connect me"),("Messenger groups connect me","Chat groups connect me"),("chat apps groups connect me","Chat groups connect me"),
("social media neighborhood groups, chat app updates","Neighborhood social media groups, chat updates"),
("via chat app","via a chat app"),("on chat app","on a chat app"),("polite chat app summary","polite chat summary"),("text or chat app note","text or chat note"),
("text/chat app","text/chat"),("polite chat app or SMS","polite chat or SMS"),("like Dali and convenience chains","and convenience chains"),
("like Dali, O!Save, or convenience chains?","and convenience chains?"),("e-wallets cash-in","e-wallet cash-in"),("e-load and e-wallet wallets","e-load and e-wallet balances"),
("social media Stories","social media stories"),
# law: tobacco (Indonesia bans single sticks; some PH cities too), debts, e-wallet agents
("Cigarettes per stick remain our top daily cash earner.","Cigarettes stay a top daily seller where local rules allow them (never to minors; Indonesia bans selling single sticks)."),
("Cigarettes sold per stick earn noticeably more than selling by the full pack.","Ice, ice candy and repacked basics give some of the best margin per piece."),
("Full packs of cigarettes earn very little compared to loose sticks.","Low-margin staples still bring the customers who then buy higher-margin items."),
("Loose cigarette sticks are priced higher per stick than buying an entire pack.","Every price is posted clearly so buyers know what they pay."),
("Selling per stick for higher margin, keeping packs out of reach, and enforcing strict no-minor rules govern tobacco sales.","Follow the local rules (some cities and all of Indonesia ban selling single sticks), keep packs out of reach, and never sell to minors."),
("Sometimes asking them to help with small store errands offsets minor debts.","Agreeing on a small, fair payment plan they can manage settles minor debts without hard feelings."),
("E-load and cash-in/cash-out yield high-margin service fees with zero spoilage and drive repeat store visits.","E-load and cash-in/cash-out earn service fees with no spoilage and bring repeat visits; offer cash-in/cash-out only as an authorized agent of the e-wallet company."),
("E-wallet cash-in and cash-out typically earn ₱10 to ₱20 per ₱1,000 transaction.","Cash-in and cash-out fees follow the rates of the e-wallet company you are an authorized agent for."),
("Stocking trusted basics like paracetamol, ibuprofen, antacids, cold tabs, and bandages.","Stocking only the household remedies the FDA allows outside drugstores (such as paracetamol and antacids), plus bandages."),
("Carrying basic household remedies in blister packs, checking expiry dates, and storing cool/dry ensures safe convenience.","Carrying only FDA-allowed household remedies in their blister packs, checking expiry dates, and storing them cool and dry keeps neighbors safe."),
("Buying single sticks or packs helps customers control their daily consumption.","Buying small packs helps customers control their daily spending."),
("a single sachet or stick instead of whole packs","a single sachet instead of whole packs"),("single sachets, sticks, and repacked scoops","single sachets and repacked scoops"),
("Selling loose sticks earns substantially higher profit per pack than selling sealed boxes.","Tobacco prices are posted and the same for every adult buyer."),
("e-wallet cash-in and cash-out typically earn ₱10 to ₱20 per ₱1,000 transaction.","Cash-in and cash-out fees follow the rates of the e-wallet company you are an authorized agent for.")]
def clean(v):
    for a,b in FIX: v=v.replace(a,b)
    for a,b in R: v=re.sub(a,b,v)
    for a,b in FIX: v=v.replace(a,b)
    return v[0].upper()+v[1:] if v and v[0].islower() else v
for x in items:
    x['q']=clean(x['q']); x['core']=clean(x['core']); x['vars']=[clean(v) for v in x['vars']]
items[0]['theme']=items[0]['theme'] or 'Best-Selling Products & Fast-Moving Items'
allt=' '.join(x['q']+x['core']+' '.join(x['vars']) for x in items)
left=re.findall(r"GCash|Maya\b|Messenger|Facebook|TikTok|Google|Alfamart|Puregold|S&R|Landers|Kopiko|Nescafe|Tang\b|Nestea|Gatorade|Cobra|Dali|O!Save|Lista|Meralco|Viber|e-wallet, e-wallet|per stick (for|earn)|loose sticks",allt)
print('left:',left)
json.dump(items,open('q100.json','w'),ensure_ascii=False,indent=0); print('ok',len(items))
