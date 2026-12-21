// Forecast backtest (no browser, no internet): takes the forecast code out of demo/kwaderno-mvp.html and checks it on simulated
// stores (40 products, Poisson daily sales; flat, weekday, payday ×1.4 and trend cases). The way each store would pick (steady /
// trend / average, chosen on the fortnight before) is scored on 2 weeks it never saw, against the plain 30-day average.
// Run: node scripts/forecast/backtest.js [seed]   — lower "off by" is better.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../../demo/kwaderno-mvp.html'), 'utf8');
const a = html.indexOf('  function fcPayday'), b = html.indexOf('  let fcMemo = null;');
const { forecastDemand, FC_MODES } = new Function('const DAYMS = 864e5;\n' + html.slice(a, b) + '\nreturn { forecastDemand, FC_MODES };')();
let seed = +process.argv[2] || 123; const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
const pois=(l)=>{let L=Math.exp(-l),k=0,p=1;do{k++;p*=rnd()}while(p>L);return k-1;};
const DAY=864e5;
function store(nP, days, o){ const sales=[]; const today=new Date(); today.setHours(0,0,0,0);
  const rates=[...Array(nP)].map(()=>0.2+rnd()*6), wk=[0.8,0.9,0.95,1,1.05,1.25,1.3], tr=[...Array(nP)].map(()=>o.trend?(rnd()<.3?(rnd()<.5?0.985:1.015):1):1);
  for(let i=days;i>=1;i--){const d=new Date(today);d.setDate(d.getDate()-i);const n=d.getDate(),last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
    const pay=(n===15||n===16||n===last||n===1)?(o.pay||1):1; const lines=[];
    for(let p=0;p<nP;p++){const q=pois(rates[p]*(o.wk?wk[d.getDay()]:1)*pay*Math.pow(tr[p],days-i));if(q)lines.push({productId:'p'+p,qty:q});}
    sales.push({at:new Date(d.getTime()+12*36e5).toISOString(),lines});}
  return sales;}
const MODES = FC_MODES;
function predict(before,cut,m){ if(m.avg){const c30=new Date(cut-30*DAY),s=new Map();for(const x of before){if(new Date(x.at)<c30)continue;for(const l of x.lines)s.set(l.productId,(s.get(l.productId)||0)+l.qty);}return new Map([...s].map(([k,v])=>[k,v/30*14]));}
  const f=forecastDemand(before,{today:cut,country:'PH',...m});return new Map(f.items.map(x=>[x.productId,x.total]));}
function err(sales,cut,end,m){const before=sales.filter(s=>new Date(s.at)<cut),p=predict(before,cut,m),act=new Map();
 for(const s of sales){const t=new Date(s.at);if(t<cut||t>=end)continue;for(const l of s.lines)act.set(l.productId,(act.get(l.productId)||0)+l.qty);}
 let e=0,a=0;for(const [id,v] of act){a+=v;e+=Math.abs((p.get(id)||0)-v);}return e/a;}
const cases=[['flat',{}],['weekday',{wk:1}],['wk+pay',{wk:1,pay:1.4}],['wk+pay+trend',{wk:1,pay:1.4,trend:1}],['trend only',{trend:1}]];
const t=new Date();t.setHours(0,0,0,0);const end=+t, cut=new Date(end-14*DAY), cut2=new Date(end-28*DAY);
console.log('case'.padEnd(14)+'avg30'.padStart(8)+'fixed hl21'.padStart(12)+'auto-pick'.padStart(11));
for(const [n,o] of cases){let A=0,F=0,P=0,N=40;for(let r=0;r<N;r++){const s=store(40,84,o);
  // choose with data before the hidden fortnight only: train < cut2, check on [cut2,cut)
  const known=s.filter(x=>new Date(x.at)<cut);const errs=MODES.map(m=>err(known,cut2,cut,m));const best=MODES[errs.indexOf(Math.min(...errs))];
  A+=err(s,cut,end,{avg:true});F+=err(s,cut,end,MODES[0]);P+=err(s,cut,end,best);}
 console.log(n.padEnd(14)+(A/N*100).toFixed(1).padStart(8)+(F/N*100).toFixed(1).padStart(12)+(P/N*100).toFixed(1).padStart(11));}
