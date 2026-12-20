#!/bin/sh
# rebuild the stubbed test pages from the current app file
P=$(dirname "$0"); cd "$P" && node mkphone.js "$P" >/dev/null && python3 - <<'PY'
for name in ("phone-test.html", "merchant-test.html"):
    s = open(name, encoding="utf-8").read()
    # older suites don't expect the low-stock demo pop-up; suites that test it set kw-demoalerts=1 themselves
    s = s.replace("<script>", "<script>try{if(!sessionStorage.getItem('kw-device-test'))window.__kwCloudStoreForTests=true;if(localStorage.getItem('kw-demoalerts')===null)localStorage.setItem('kw-demoalerts','0');if(localStorage.getItem('kw-stockalert3')===null)localStorage.setItem('kw-stockalert3','0');if(localStorage.getItem('kw-reminders3')===null)localStorage.setItem('kw-reminders3','0');if(localStorage.getItem('kw-expalert')===null)localStorage.setItem('kw-expalert','0')}catch(e){}if(!window.__kwPhotoApi)window.__kwPhotoApi={getJson:async()=>{throw new Error('offline test')}};\n", 1)
    open(name, "w", encoding="utf-8").write(s)
s = open("phone-test.html", encoding="utf-8").read()
i = s.index("s.set(k,v);})()</script>") + len("s.set(k,v);})()")
inj = ";(()=>{const s=window.__store;try{const d=sessionStorage.getItem('stubdump');if(d)for(const [k,v] of JSON.parse(d))s.set(k,v);}catch(e){}addEventListener('pagehide',()=>{try{sessionStorage.setItem('stubdump',JSON.stringify([...s.entries()]))}catch(e){}});})()"
open("lock-test.html", "w", encoding="utf-8").write(s[:i] + inj + s[i:])
PY
