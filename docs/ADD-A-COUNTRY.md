# Adding a country to KELSON

Each country lives in one place in `demo/kwaderno-mvp.html`: the `COUNTRIES` table.
When a store picks a country at sign-up or in Store settings, the app takes everything from that entry.

## 1. Add the country entry

```js
XX: {
  name: "Country name", flag: "🏳️",
  cur: "Sym ", loc: "xx-XX", dec: 0,      // money symbol, number format, decimals (0 = none)
  lang: "xx",                              // the app switches to this language when the country is picked
  storeEg: "e.g. a typical store name",
  areas: ["Island group", "Province", "City", "Village"],   // Super Admin market levels
  addr: [                                  // sign-up address fields, in order
    ["su-prov", "Province", "", "select"],
    ["su-city", "City", "e.g. ..."],
    ["su-kec", "District", "e.g. ..."],
    ["su-brgy", "Village", "e.g. ..."],
  ],
},
```

Field ids are fixed, so the store profile saves them the same way for every country:
`su-prov` province, `su-city` city, `su-kec` sub-district, `su-brgy` village or barangay, `su-dist` district.

## 2. Local store words

Add a list to `LOCAL_WORDS` so the store never sees another country's words.
For example, Indonesia: utang → kasbon, puhunan → modal, sari-sari → warung, barangay → kelurahan.

## 3. Language

If the country has a new language, add a word map like `IDN` (English → that language) and add the code to `FROM_EN`.

## 4. Rules that are only for one country

Check anything that is set for one country only, for example the Senior/PWD discounts, which are Philippines only.

## 5. Test

Copy `indo.js` in the test harness: sign up in the new country and check that the address fields, money, local words and language are right.
