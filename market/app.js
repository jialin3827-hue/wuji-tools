'use strict';
/* 舞吉股市大亨 v1.3 — single-player simulated trading. Virtual coins only. State: localStorage wuji_market_v1 */
const TIERS=[{id:'富家',e:'💎',m:10000000,us:300000,d:'高額起始資金，操作空間大'},{id:'千金',e:'👑',m:1000000,us:30000,d:'中額起始資金，均衡配置'},{id:'存款',e:'🐷',m:100000,us:3000,d:'基礎起始資金，適合入門'}];
const MK={tw:{name:'台股帳戶',cur:'TWD',short:'台股',unit:'可用資金（新台幣）'},us:{name:'美股帳戶',cur:'USD',short:'美股',unit:'可用資金（美元）'}};
const BOTS=[
 {id:'div',e:'🧓',n:'阿息',r:'高股息存股：開局平均買進高股息 ETF，之後抱著不動',tw:['0056','00878','00919'],us:['SCHD','VYM']},
 {id:'dip',e:'🐻',n:'小加',r:'跌了就加碼：開局買 3 成大盤 ETF，之後單日跌超過 1.5% 就再投入剩餘現金 2 成',tw:['0050'],us:['SPY']},
 {id:'dca',e:'🐢',n:'定定',r:'每月定期定額：開局和每月第一個交易日投入本金 1/12 到大盤 ETF',tw:['0050','006208'],us:['VOO','QQQ']},
 {id:'rnd',e:'🐒',n:'亂亂',r:'隨機亂買：每天擲骰子，隨便挑一檔買或賣',tw:['2330','2317','2454','2603','2881','2303','2002','3231','00878','0050'],us:['AAPL','NVDA','TSLA','AMZN','META','AMD','PLTR','KO','JPM','SPY']}];
const $=s=>document.querySelector(s);
let S=load(),D={tw:null,us:null},BARS={},UI={f:{q:'',from:'',to:'',side:''},open:null,tab:(['list','quote','port','ord','battle'].includes(location.hash.slice(1))?location.hash.slice(1):'list'),q:'',side:'B',type:'L',lot:'lot',px:'',qty:1,lbm:(load()||{}).acct||'tw',oh:'P',tier:'存款',mode:'ai'},chart=null;

function newAcct(m){return{cash:m,pos:{},realized:0,fees:0}}
function fresh(tier,mode){const t=TIERS.find(x=>x.id===tier);return{v:1,divs:[],cfg:S&&S.cfg||{},tier,init:t.m,initUs:t.us,mode,born:Date.now(),acct:S?S.acct:'tw',start:{tw:D.tw&&D.tw.asof,us:D.us&&D.us.asof},a:{tw:newAcct(t.m),us:newAcct(t.us)},orders:[],cur:{tw:'2330',us:'AAPL'},seq:1,track:{firstTrade:false,lastActiveDay:null}}}
function initOf(m){return m==='us'?(S&&S.initUs!=null?S.initUs:S.init):S.init}
function migrateMarket(s){if(!s)return s;if(s.initUs==null)s.initUs=s.init;return s}

/* ---------- formatting ---------- */
const nf=(v,d=0)=>(v==null||isNaN(v))?'—':Number(v).toLocaleString(window.LOC||'zh-TW',{minimumFractionDigits:d,maximumFractionDigits:d});
const pxf=(v,m)=>v==null?'—':m==='us'?nf(v,2):nf(v,v<10?2:v<1000?(v%1?2:0):0).replace(/^/,'');
const pf=(v,d=2)=>(v>0?'+':'')+nf(v*100,d)+'%';
const cls=v=>v>1e-9?'up':v<-1e-9?'dn':'fl';
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),2200)}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- market clock ---------- */
function tzp(tz,d=new Date()){const o={};new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(d).forEach(p=>o[p.type]=p.value);o.min=(+o.hour)*60+(+o.minute);o.wk=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(o.weekday);return o}
function nyOffset(){const n=new Date(),p=tzp('America/New_York',n);const u=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute);return Math.round((u-n.getTime())/3600000)}
function mstat(m){if(m==='tw'){const p=tzp('Asia/Taipei');const open=p.wk>=1&&p.wk<=5&&p.min>=540&&p.min<810;return{open,hrs:'台北 09:00–13:30'}}
 const p=tzp('America/New_York');const open=p.wk>=1&&p.wk<=5&&p.min>=570&&p.min<960;const off=nyOffset();const s=(9.5+8-off)%24,e=(16+8-off)%24;
 const f=h=>String(Math.floor(h)).padStart(2,'0')+':'+(h%1?'30':'00');return{open,hrs:`台北 ${f(s)}–${f(e)}（${off===-4?'夏令':'冬令'}）`}}

/* ---------- fees ---------- */
const isETF=(m,s)=>m==='tw'?/^00/.test(s):false;
/* Real-world cost rules (verified 2026-10-17; see note in 設定). TW: fee 0.1425% × 折扣, 無條件捨去, min NT$20 (整張) / 設定值 (零股);
   證交稅 sell only: 股票 0.3%, ETF 0.1%, 現股當沖 0.15% (至 2027-12-31), 債券 ETF 停徵 (至 2026-12-31). US: commission configurable;
   sells: SEC §31 $20.60/百萬 (2026-04-04 起), FINRA TAF per share with cap (2026-10-01~12-31 暫停為 0). */
const RT={sec:[['2026-04-04',20.6e-6],['2025-05-14',0],['0000',27.8e-6]],taf:[['2027-01-01',0.000232,11.61],['2026-10-01',0,0],['2026-01-01',0.000195,9.79],['0000',0.000166,8.30]],dtEnd:'2027-12-31',bondEnd:'2026-12-31',nhi:0.0211,nhiMin:20000,nhiCap:1e7,wh:0.30};
const cfg=()=>Object.assign({disc:1,oddMin:1,usComm:0},S&&S.cfg);
const isBond=s=>/^00\d+B$/.test(s);
const c2=v=>Math.ceil(v*100-1e-7)/100;
function costs(m,s,side,price,q,o={}){const d=o.date||(D[m]&&D[m].asof)||'2026-10-16',amt=price*q,c=cfg();
 if(m==='us'){const fee=+c.usComm||0;let sec=0,taf=0;if(side==='S'&&q>0){sec=c2(amt*RT.sec.find(r=>d>=r[0])[1]);const t=RT.taf.find(r=>d>=r[0]);taf=Math.min(t[2],c2(q*t[1]))}
  const reg=+(sec+taf).toFixed(2);return{amt,fee,tax:0,reg,sec,taf,net:side==='B'?amt+fee:amt-fee-reg,dtq:0,rate:0}}
 const fee=q>0?Math.max(q%1000===0?20:(+c.oddMin||0),Math.floor(amt*0.001425*c.disc)):0;let tax=0,dtq=0,rate=0;
 if(side==='S'){if(isBond(s)&&d<=RT.bondEnd)rate=0;else if(isETF(m,s))rate=0.001;else{rate=0.003;if(q%1000===0){dtq=Math.min(q,o.dtq||0);dtq-=dtq%1000}}
  tax=Math.floor(price*(q-dtq)*rate+price*dtq*(d<=RT.dtEnd?0.0015:0.003)+1e-7)}
 return{amt,fee,tax,reg:0,net:side==='B'?amt+fee:amt-fee-tax,dtq,rate}}
/* same-day (data date) whole-lot buys of the ticker not yet offset by a day-trade sell */
function dtAvail(m,s,d){let b=0,u=0;for(const o of S.orders)if(o.a===m&&o.s===s&&o.st==='F'&&o.fd===d){if(o.side==='B'&&o.q%1000===0)b+=o.q;if(o.side==='S')u+=o.dtq||0}return Math.max(0,b-u)}
function tick(m,p,s){if(m==='us')return .01;if(isETF(m,s))return p<50?.01:.05;return p<10?.01:p<50?.05:p<100?.1:p<500?.5:p<1000?1:5}
const rt=(v,t)=>Math.round(Math.round(v/t)*t*100)/100;

/* ---------- data ---------- */
async function getJSON(u){const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw new Error(u+' '+r.status);return r.json()}
async function loadSnap(){for(const m of['tw','us']){try{D[m]=await getJSON(`data/${m}.json`);D[m].map={};const A=D[m].asof;D[m].list.forEach(x=>{x.d=x.d||A;if(x.pc==null)x.pc=x.c;if(x.o==null){x.o=x.c;x.h=Math.max(x.c,x.pc);x.l=Math.min(x.c,x.pc);x.est=1}D[m].map[x.s]=x})}catch(e){D[m]=D[m]||{list:[],map:{},asof:null,updated:'讀取失敗'}}}try{IQ=await getJSON('data/tw_intraday.json')}catch(e){IQ=null}
 try{IDX.tw=await getJSON('data/tw_index.json')}catch(e){IDX.tw=IDX.tw||null}
 try{IDX.us=await getJSON('data/us_indices.json')}catch(e){IDX.us=IDX.us||null}}
let IQ=null;const IDX={tw:null,us:null};
/* 大盤列：依目前帳戶顯示台股加權 or 美股三大指數，更新時間一律台北時區 */
function idxFresh(m){const d=IDX[m];if(!d||!d.items||!d.items.length)return null;const st=mstat(m);const age=Date.now()-(d.t||0);const live=st.open&&age<20*60*1000;return{d,st,live,open:!!(st.open&&(d.open!==false||live))}}
function idxHtml(m){const f=idxFresh(m);if(!f)return'';const ts=Math.max(0,...f.d.items.map(x=>x.ts||0))||f.d.t||Date.now();
 const cells=f.d.items.map(x=>{const ch=x.pc?x.p-x.pc:0,cp=x.pc?ch/x.pc:0;return`<div class="ix"><span class="ixn">${esc(x.n)}</span><span class="ixp ${cls(ch)}">${(+x.p).toLocaleString(undefined,{maximumFractionDigits:2})}</span><span class="ixc ${cls(ch)}">${ch>0?'▲':ch<0?'▼':''}${pf(cp)}</span></div>`}).join('');
 return`<div class="ixbar"><div class="ixmeta"><span class="pill ${f.open?'open':''}">${f.open?'盤中':'已收盤'}</span><span>更新於 ${hm(ts)}（台北時間）</span></div><div class="ixrow">${cells}</div></div>`}
/* intraday (TW only): used only during market hours and when the quote is < 15 min old; else fall back to close data */
function iq(m,s){if(m!=='tw'||!IQ||!IQ.q||!mstat('tw').open)return null;const r=IQ.q[s];if(!r||Date.now()-r[1]>9e5)return null;return{p:r[0],ts:r[1],y:r[2]||null,mid:r[3]}}
const hm=t=>new Date(t).toLocaleTimeString(window.LOC||'zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false});
function lpx(m,x){const q=iq(m,x.s);return q?{p:q.p,pc:q.y||x.c,q}:{p:x.c,pc:x.pc,q:null}}
const FILES={};
async function file(m,s){const k=m+':'+s;if(!FILES[k]){try{FILES[k]=await getJSON(`data/${m}/${encodeURIComponent(s)}.json`)}catch(e){FILES[k]={bars:[]}}}return FILES[k]}
async function bars(m,s){const k=m+':'+s;if(!BARS[k]){const b=((await file(m,s)).bars||[]).slice(),x=D[m]&&D[m].map[s];if(x&&x.d&&(!b.length||b[b.length-1][0]<x.d))b.push([x.d,x.o,x.h,x.l,x.c,x.v]);BARS[k]=b}return BARS[k]}
const last=(m,s)=>{const x=D[m]&&D[m].map[s];if(!x)return null;const q=iq(m,s);return q?q.p:x.c};
const qname=(m,s)=>{const x=D[m]&&D[m].map[s];return x?x.n:s};

/* ---------- account math ---------- */
function reserved(m){let c=0;const sh={};for(const o of S.orders)if(o.a===m&&o.st==='P'){if(o.side==='B'){const p=o.type==='L'?o.px:(last(m,o.s)||0)*1.1;const k=costs(m,o.s,'B',p,o.q);c+=k.amt+k.fee}else sh[o.s]=(sh[o.s]||0)+o.q}return{c,sh}}
function value(m,a=S.a[m]){let mv=0,cost=0;for(const s in a.pos){const p=a.pos[s];mv+=p.q*(last(m,s)||p.t/p.q);cost+=p.t}return{mv,cost,tot:a.cash+mv}}
function fill(o,price,date){const m=o.a,a=S.a[m];const dtq=o.side==='S'&&m==='tw'?dtAvail(m,o.s,date):0;const k=costs(m,o.s,o.side,price,o.q,{date,dtq});let part,pl;
 if(o.side==='B'){if(a.cash<k.net){o.st='X';o.why='現金不足';return false}a.cash-=k.net;const p=a.pos[o.s]||(a.pos[o.s]={q:0,t:0});p.q+=o.q;p.t+=k.net}
 else{const p=a.pos[o.s];if(!p||p.q<o.q){o.st='X';o.why='庫存不足';return false}{const tv=value(m).tot;o.conc=tv>0?p.q*price/tv:0;o.hpct=p.t>0?null:null}part=p.t*o.q/p.q;pl=k.net-part;a.cash+=k.net;a.realized+=pl;p.q-=o.q;p.t-=part;if(p.q<=0)delete a.pos[o.s]}
 a.fees+=k.fee+k.tax+k.reg;Object.assign(o,{st:'F',fpx:price,amt:k.amt,fee:k.fee,tax:k.tax,reg:k.reg,sec:k.sec,taf:k.taf,net:k.net,dtq:k.dtq,rate:k.rate,cost:part,pl,disc:m==='tw'?cfg().disc:undefined,fd:date,fts:Date.now(),cv:2});if(o.side==='S')REVQ.push(o);return true}
/* ---------- dividends: credited on ex-date to shares held before ex-date (from fills) ---------- */
let TWDIV=null;
async function loadDiv(){try{TWDIV=(await getJSON('../budget/data/dividends.json')).list||[]}catch(e){TWDIV=TWDIV||[]}}
/* 持股重播（依日期）：成交、配股、分割都照時間順序套用；分割只作用在分割日前已持有的股數 */
function heldBefore(m,s,ex,incl){const ev=[],ok=d=>incl?d<=ex:d<ex;
 for(const o of S.orders)if(o.a===m&&o.s===s&&o.st==='F'&&ok(o.fd))ev.push([o.fd,1,o.side==='B'?o.q:-o.q]);
 for(const d of S.divs)if(d.a===m&&d.s===s&&ok(d.ex))ev.push([d.ex,1,d.sh||0]);
 for(const p of S.splits||[])if(p.a===m&&p.s===s&&ok(p.d))ev.push([p.d,0,p.r]);
 ev.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]);let q=0;for(const e of ev)q=e[1]?q+e[2]:splitQ(q,e[2]);return q}
async function processDivs(){let n=0;for(const m of['tw','us']){const asof=D[m]&&D[m].asof,start=S.start[m];if(!asof)continue;
 const syms=[...new Set(S.orders.filter(o=>o.a===m&&o.st==='F').map(o=>o.s))];
 for(const s of syms){const ev=m==='tw'?(TWDIV||[]).filter(x=>x.code===s).map(x=>({ex:x.ex,cash:x.cash||0,stock:x.stock||0})):((await file(m,s)).divs||[]).map(x=>({ex:x[0],cash:x[1],stock:0}));
  for(const e of ev.sort((a,b)=>a.ex<b.ex?-1:1)){if(e.ex>asof||(start&&e.ex<=start)||S.divs.some(d=>d.a===m&&d.s===s&&d.ex===e.ex))continue;const q=heldBefore(m,s,e.ex);if(q<=0)continue;
   const a=S.a[m];let r;if(m==='tw'){const cash=Math.floor(q*e.cash),sh=Math.floor(q*e.stock+1e-6),base=cash+sh*10;const nhi=base>=RT.nhiMin?Math.round(Math.min(base,RT.nhiCap)*RT.nhi):0;
    r={a:m,s,ex:e.ex,q,ps:e.cash,ratio:e.stock,cash,sh,nhi,wh:0,net:cash-nhi};if(sh){const p=a.pos[s]||(a.pos[s]={q:0,t:0});p.q+=sh}}
   else{const g=Math.round(q*e.cash*100)/100,wh=Math.round(g*RT.wh*100)/100;r={a:m,s,ex:e.ex,q,ps:e.cash,cash:g,sh:0,nhi:0,wh,net:+(g-wh).toFixed(2)}}
   a.cash+=r.net;a.divs=(a.divs||0)+r.net;r.ts=Date.now();S.divs.push(r);n++}}}
 if(n){save();toast(`收到 ${n} 筆股利（模擬）`)}}
/* ---------- 分割／反分割／面額變更（FinMind 免費資料 TaiwanStockSplitPrice）：存檔持股自動換算、走勢用還原價 ---------- */
let SPL=null;const SPK='wuji_splits_v1',ADK='wuji_adj_v1_';
const FMU='https://api.finmindtrade.com/api/v4/data?dataset=';
function shareRatio(f){const r=1/f,n=r>=1?Math.round(r):Math.round(f);if(r>=1)return n>0&&Math.abs(r/n-1)<.03?n:r;return n>0&&Math.abs(f/n-1)<.03?1/n:r}
const splitQ=(q,r)=>q>0?Math.floor(q*r+1e-6):q;
async function loadSplits(){let c=null;try{c=JSON.parse(localStorage.getItem(SPK))}catch(e){}if(c&&Date.now()-c.t<12*36e5){SPL=c.d;return}
 try{const j=await getJSON(FMU+'TaiwanStockSplitPrice&start_date=2020-01-01');if(!j||j.status!==200||!Array.isArray(j.data))throw 0;const d={};
  for(const x of j.data){const f=+x.after_price/+x.before_price;if(!(f>0&&isFinite(f)))continue;(d[x.stock_id]=d[x.stock_id]||[]).push({d:x.date,f,r:shareRatio(f),pa:+x.after_price})}
  for(const k in d)d[k].sort((a,b)=>a.d<b.d?-1:1);SPL=d;try{localStorage.setItem(SPK,JSON.stringify({t:Date.now(),d}))}catch(e){}}catch(e){SPL=c?c.d:null}}
const splitsOf=(m,s)=>m==='tw'&&SPL?(SPL[s]||[]):[];
/* 存檔遷移：每個分割事件只處理一次（S.splits 記錄＝版本旗標），持股數 ×比例、總成本不變（每股成本 ÷比例）；反分割的零股按參考價折現 */
function processSplits(){if(!SPL||!S)return 0;S.splits=S.splits||[];S.splitv=1;let n=0;const m='tw',a=S.a[m],asof=D[m]&&D[m].asof;if(!asof)return 0;
 const syms=new Set([...Object.keys(a.pos),...S.orders.filter(o=>o.a===m).map(o=>o.s)]);
 for(const s of syms)for(const e of splitsOf(m,s)){if(e.d>asof||S.splits.some(x=>x.a===m&&x.s===s&&x.d===e.d))continue;
  for(const o of S.orders)if(o.a===m&&o.s===s&&o.st==='P'&&o.dd<e.d){o.q=splitQ(o.q,e.r);if(o.type==='L')o.px=+(o.px/e.r).toFixed(2);o.spl=e.d}
  const qb=heldBefore(m,s,e.d),rec={a:m,s,d:e.d,r:e.r,qb,qa:qb,cash:0,ts:Date.now()};
  if(qb>0){const exact=qb*e.r,qa=splitQ(qb,e.r),frac=exact-qa;rec.qa=qa;const p=a.pos[s]||(a.pos[s]={q:0,t:0}),t0=p.t,q0=p.q;
   rec.before={q:q0,t:+t0.toFixed(2)};p.q=q0-qb+qa;
   if(frac>1e-6&&e.pa>0){const cash=Math.round(frac*e.pa);rec.cash=cash;a.cash+=cash;const cut=t0*frac/(p.q+frac);p.t=t0-cut}
   if(p.q<=0)delete a.pos[s];rec.after={q:p.q||0,t:+(p.t||0).toFixed(2)};n++}
  S.splits.push(rec)}
 if(n){save();toast(`有 ${n} 檔持股因分割自動調整股數`)}return n}
/* 還原價（只用於走勢圖與量能）：分割＋除權息＋減資，往回乘因子；量能 ÷因子 */
async function adjEvents(m,s){if(m!=='tw')return{ev:[],full:true};const ev=splitsOf(m,s).map(e=>[e.d,e.f]);const k=ADK+s;let c=null;try{c=JSON.parse(localStorage.getItem(k))}catch(e){}
 if(!(c&&Date.now()-c.t<12*36e5)){try{const st='2024-01-01',x=[];
   const a=await getJSON(FMU+'TaiwanStockDividendResult&data_id='+encodeURIComponent(s)+'&start_date='+st);if(a.status!==200)throw 0;for(const r of a.data||[]){const f=+r.after_price/+r.before_price;if(f>0&&f<1.5)x.push([r.date,f])}
   const b=await getJSON(FMU+'TaiwanStockCapitalReductionReferencePrice&data_id='+encodeURIComponent(s)+'&start_date='+st);if(b.status!==200)throw 0;for(const r of b.data||[]){const f=+r.PostReductionReferencePrice/+r.ClosingPriceonTheLastTradingDay;if(f>0&&f<20)x.push([r.date,f])}
   c={t:Date.now(),d:x};try{localStorage.setItem(k,JSON.stringify(c))}catch(e){}}catch(e){c=c&&c.d?c:null}}
 return{ev:ev.concat(c?c.d:[]),full:!!c&&!!SPL}}
function applyAdj(b,ev){if(!ev.length)return b;const E=ev.slice().sort((x,y)=>x[0]<y[0]?1:-1),o=new Array(b.length);let f=1,k=0;
 for(let i=b.length-1;i>=0;i--){while(k<E.length&&E[k][0]>b[i][0]){f*=E[k][1];k++}const x=b[i];o[i]=[x[0],x[1]*f,x[2]*f,x[3]*f,x[4]*f,x[5]/f]}return o}
/* 還原後仍有異常單日跳動 → 資料不足：台股個股超過 ±11%（漲跌幅 10%）；ETF 含槓桿／海外標的無 10% 限制，只抓分割等級的跳動 */
function adjGap(m,s,b){if(m!=='tw')return null;const etf=/^00/.test(s),lo=etf?.6:.89,hi=etf?1.67:1.11;for(let i=1;i<b.length;i++){const r=b[i][4]/b[i-1][4];if(r<lo||r>hi)return b[i][0]}return null}
async function adjBars(m,s){const b=await bars(m,s),{ev}=await adjEvents(m,s);return applyAdj(b,ev)}
/* pending orders: matched against the first daily bar after the order's data date (next price update) */
async function processOrders(){let n=0;for(const o of S.orders){if(o.st!=='P')continue;const b=(await bars(o.a,o.s)).find(x=>x[0]>o.dd);if(!b)continue;const[d,op,hi,lo]=b;
 if(o.type==='M'){fill(o,op,d)&&n++}else if(o.side==='B'?lo<=o.px:hi>=o.px){fill(o,o.side==='B'?Math.min(o.px,op):Math.max(o.px,op),d)&&n++}else{o.st='E';o.why='當日未成交，已失效';o.fd=d}}
 if(n){save();toast(`有 ${n} 筆委託成交了`)}}

/* ---------- AI bots (deterministic replay from the shared start date) ---------- */
function rng(seed){let a=0;for(const c of seed)a=(a*31+c.charCodeAt(0))|0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
async function simBot(bot,m){const init=initOf(m),start=S.start[m];const a=newAcct(init);if(!start)return{a,v:init};const syms=bot[m],B={};for(const s of syms)B[s]=(await bars(m,s)).filter(x=>x[0]>=start);
 const dates=[...new Set(syms.flatMap(s=>B[s].map(x=>x[0])))].sort();const R=rng(bot.id+m+start);const px={};
 const buy=(s,cashAmt)=>{const p=px[s];if(!p)return;let q=Math.floor(cashAmt/p/1.002);if(q<1)return;let k=costs(m,s,'B',p,q);while(q>0&&k.amt+k.fee>a.cash){q--;k=costs(m,s,'B',p,q)}if(q<1)return;a.cash-=k.amt+k.fee;const P=a.pos[s]||(a.pos[s]={q:0,t:0});P.q+=q;P.t+=k.amt+k.fee};
 const sell=(s,q)=>{const P=a.pos[s],p=px[s];if(!P||!p)return;q=Math.min(q,P.q);const k=costs(m,s,'S',p,q);a.cash+=k.net;P.t-=P.t*q/P.q;P.q-=q;if(!P.q)delete a.pos[s]};
 let prevMonth=null,pd=start;dates.forEach((d,i)=>{const chg={};for(const s of syms)for(const e of splitsOf(m,s))if(e.d>pd&&e.d<=d){if(a.pos[s]){a.pos[s].q=splitQ(a.pos[s].q,e.r)}if(px[s])px[s]*=e.f}pd=d;for(const s of syms){const b=B[s].find(x=>x[0]===d);if(b){chg[s]=px[s]?b[4]/px[s]-1:0;px[s]=b[4]}}
  if(bot.id==='div'&&i===0)syms.forEach(s=>buy(s,init/syms.length*0.98));
  if(bot.id==='dip'){const s=syms[0];if(i===0)buy(s,init*0.3);else if(chg[s]<-0.015)buy(s,a.cash*0.2)}
  if(bot.id==='dca'){const mo=d.slice(0,7);if(mo!==prevMonth){syms.forEach(s=>buy(s,init/12/syms.length));prevMonth=mo}}
  if(bot.id==='rnd'){const r=R(),s=syms[Math.floor(R()*syms.length)];if(r<0.35)buy(s,a.cash*0.15);else if(r<0.55){const h=Object.keys(a.pos);if(h.length){const t=h[Math.floor(R()*h.length)];sell(t,Math.ceil(a.pos[t].q/2))}}}});
 let mv=0;for(const s in a.pos)mv+=a.pos[s].q*(last(m,s)||px[s]);return{a,v:a.cash+mv,days:dates.length}}

/* ---------- rendering ---------- */
function setBody(){document.body.classList.toggle('us',S&&S.acct==='us')}
function renderTop(){const m=S.acct,st=mstat(m),d=D[m]||{};
 $('#top').innerHTML=`<div class="hrow"><div class="logo">🪙 舞吉股市大亨</div><div class="sp"></div><button class="ibtn" onclick="menu()" aria-label="設定">⚙️</button></div><div class="seg tnav"><a href="crypto.html">₿ 虛擬幣</a><a href="backtest.html">📈 回測</a>${['tw','us'].map(x=>`<button class="${x===m?'on':''}" onclick="swAcct('${x}')">${MK[x].short}</button>`).join('')}</div>
 <div class="sub"><span class="pill ${st.open?'open':''}">${MK[m].short}${st.open?'盤中':'已收盤'}</span><span>${st.hrs}</span><span>資料日 ${d.asof||'—'}・更新 ${d.updated||'—'}</span>${m==='tw'&&st.open&&IQ&&Date.now()-IQ.t<9e5?`<span>盤中報價 ${hm(IQ.t)}</span>`:''}</div>${idxHtml(m)}`;
 document.documentElement.style.setProperty('--hh',$('#top').offsetHeight+'px')}
function renderNav(){const T=[['list','📋','行情'],['quote','📈','個股'],['port','💼','庫存'],['ord','🧾','明細'],['battle','🏆','對戰']];
 $('#nav').innerHTML=T.map(([k,i,t])=>`<button class="${UI.tab===k?'on':''}" onclick="go('${k}')"><i>${i}</i>${t}</button>`).join('')}
function go(t){if(t==='battle'&&UI.tab!=='battle')UI.lbm=S.acct;UI.tab=t;render();scrollTo(0,0)}
function swAcct(m){S.acct=m;save();UI.px='';UI.qty=1;UI.lot='lot';render()}
function render(){if(!S){startSheet();return}setBody();renderTop();renderNav();({list:vList,quote:vQuote,port:vPort,ord:vOrd,battle:vBattle})[UI.tab]();if(REVQ.length)setTimeout(showReview,300)}
const DISC='<div class="disc">模擬帳戶・非投資建議。價格為盤後／延遲資料；無真錢、無儲值、無獎品。</div>';


/* 今日焦點：從目前行情清單（熱門＋持有）挑 |漲跌幅| 最大者，說明只依頁面已有數據 */
function focusPool(m){return (D[m]&&D[m].list||[]).filter(x=>x.f||(S&&S.a[m]&&S.a[m].pos[x.s]))}
function focusPick(m){let best=null,abs=0;for(const x of focusPool(m)){const lp=lpx(m,x);if(!(lp.pc>0)||lp.p==null||isNaN(lp.p))continue;const cp=lp.p/lp.pc-1,a=Math.abs(cp);if(a>abs){abs=a;best={x,lp,cp,abs}}}return best}
function idxChg(m){const f=idxFresh(m);if(!f||!f.d.items||!f.d.items[0])return null;const x=f.d.items[0];if(!(x.pc>0)||x.p==null)return null;return{n:x.n,cp:(x.p-x.pc)/x.pc}}
function focusWhy(m,x,lp,cp,volMul){const bits=[];const pct=nf(Math.abs(cp*100),2);
 if(cp>1e-9)bits.push('今天漲 '+pct+'%');else if(cp<-1e-9)bits.push('今天跌 '+pct+'%');else bits.push('今天平盤');
 const ix=idxChg(m);if(ix){const d=(cp-ix.cp)*100,ad=nf(Math.abs(d),2),nm=/[A-Za-z0-9]/.test(ix.n)?' '+esc(ix.n)+' ':esc(ix.n);if(Math.abs(d)>=0.15){
  if(cp>=0&&ix.cp>=0)bits.push(d>0?`比${nm}多漲 ${ad} 個百分點`:`比${nm}少漲 ${ad} 個百分點`);
  else if(cp<=0&&ix.cp<=0)bits.push(d<0?`比${nm}多跌 ${ad} 個百分點`:`比${nm}少跌 ${ad} 個百分點`);
  else if(cp>0&&ix.cp<0)bits.push(`大盤（${nm}）下跌時它上漲`);
  else bits.push(`大盤（${nm}）上漲時它下跌`);}}
 if(m==='tw'){if(cp>=0.1-1e-9)bits.push('觸及漲停');else if(cp>=0.09)bits.push('接近漲停');else if(cp<=-(0.1-1e-9))bits.push('觸及跌停');else if(cp<=-0.09)bits.push('接近跌停')}
 if(volMul!=null&&volMul>=1.5)bits.push('成交量是平常的 '+(volMul>=10?nf(volMul,0):nf(volMul,1))+' 倍');
 return bits.join('，')+'。'}
function paintFocus(m,volMul){const el=$('#focus');if(!el)return;
 if(!D[m]||!D[m].list||!D[m].list.length){el.innerHTML='<div class="focus ph">行情載入中，焦點稍後出現</div>';return}
 const f=focusPick(m);
 if(!f||f.abs<0.001){el.innerHTML='<div class="focus ph">今日各檔漲跌幅都很小，暫無焦點</div>';return}
 const{x,lp,cp}=f,why=focusWhy(m,x,lp,cp,volMul);
 el.dataset.s=x.s;el.innerHTML=`<article class="focus ${cls(cp)}" aria-label="今日焦點"><div class="focus-hd"><span class="focus-tag">今日焦點</span><span class="sp"></span>${lp.q?`<span class="mu" style="font-size:11px">盤中 ${hm(lp.q.ts)}</span>`:''}</div>
 <div class="focus-body"><div class="focus-scan" aria-hidden="true"><i></i><i class="arc"></i><b class="${cls(cp)}">${pf(cp)}</b></div>
 <div class="focus-meta"><div class="nm">${esc(x.n)}</div><div class="cd">${esc(x.s)}${x.m?'・'+esc(x.m):''}</div><div class="px ${cls(cp)}">${pxf(lp.p,m)}</div></div></div>
 <p class="focus-why">${why}</p>
 <div class="focus-acts"><button type="button" class="buy" onclick="openFocusTrade('${x.s}')">模擬買進</button><button type="button" class="det" onclick="openQ('${x.s}')">看詳情</button></div>
 <div class="focus-disc">依行情數據自動判讀，非投資建議</div></article>`;
 if(volMul==null)enrichFocusVol(m,x)}
async function enrichFocusVol(m,x){try{const b=applyAdj(await bars(m,x.s),splitsOf(m,x.s).map(e=>[e.d,e.f]));const vs=(b||[]).filter(r=>r[0]!==x.d&&r[5]>0).slice(-20).map(r=>r[5]);if(vs.length<5||!(x.v>0))return;const avg=vs.reduce((a,c)=>a+c,0)/vs.length;if(!(avg>0))return;const mul=x.v/avg;const el=$('#focus');if(!el||el.dataset.s!==x.s||UI.tab!=='list'||S.acct!==m)return;if(mul>=1.5)paintFocus(m,mul)}catch(e){}}
function openFocusTrade(s){UI.side='B';openQ(s)}

function vList(){const m=S.acct;
 $('#view').innerHTML=`<div id="focus"></div><div class="srch"><input id="sq" placeholder="搜尋代號或名稱（${m==='tw'?'例：2330、台積':'例：AAPL、Apple'}）" value="${esc(UI.q)}" oninput="UI.q=this.value;vListRows()"></div><div class="lhead"><span>名稱／代號</span><span class="r">成交價</span><span class="r">漲跌幅</span></div><div id="rows"></div>
 <div class="note">未搜尋時顯示熱門標的；可搜尋全部 ${nf((D[m].list||[]).length)} 檔${m==='tw'?'上市櫃股票與 ETF':'美股與 ETF'}，依代號排列，不代表推薦或評等。${m==='tw'?'台股紅漲綠跌':'美股綠漲紅跌'}。資料來源：${esc(D[m].src||'—')}</div>${DISC}`;paintFocus(m);vListRows()}
function vListRows(){const m=S.acct,q=UI.q.trim().toLowerCase(),L=findSyms(m,q);
 $('#rows').innerHTML=L.length?L.map(x=>{const lp=lpx(m,x),c=lp.p/lp.pc-1;return`<div class="row" onclick="openQ('${x.s}')"><div><div class="nm">${esc(x.n)}</div><div class="cd">${x.s}${x.m?'・'+esc(x.m):''}${S.a[m].pos[x.s]?'・<span style="color:var(--ac)">持有</span>':''}</div></div><div class="r b ${cls(c)}">${pxf(lp.p,m)}${lp.q?'<br><small class="mu">盤中 '+hm(lp.q.ts)+'</small>':''}</div><div class="chg ${cls(c)}">${pf(c)}</div></div>`}).join(''):'<div class="empty">找不到符合的標的，請換個代號或名稱試試</div>'}
function findSyms(m,q){const A=D[m].list||[];if(!q)return A.filter(x=>x.f||S.a[m].pos[x.s]);const sc=x=>{const s=x.s.toLowerCase(),n=x.n.toLowerCase();return s===q?0:s.startsWith(q)?1:n.startsWith(q)?2:s.includes(q)?3:n.includes(q)?4:9};
 const R=[];for(const x of A){const v=sc(x);if(v<9)R.push([v,x.f?0:1,x])}R.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||(a[2].s<b[2].s?-1:1));return R.slice(0,60).map(r=>r[2])}
function openQ(s){S.cur[S.acct]=s;save();UI.px='';UI.qty=1;go('quote')}

async function vQuote(){const m=S.acct,s=S.cur[m],x=D[m].map[s];if(!x){$('#view').innerHTML='<div class="empty">尚無資料</div>';return}
 const lp=lpx(m,x),c=lp.p-lp.pc,cp=c/lp.pc;const lot=m==='tw'&&UI.lot==='lot';
 $('#view').innerHTML=`<div class="qh"><div class="t"><span class="nm">${esc(x.n)}</span><span class="mu">${s}${x.m?'・'+esc(x.m):''}</span></div>
 <div class="t"><span class="px ${cls(c)}">${pxf(lp.p,m)}</span><span class="b ${cls(c)}">${c>0?'▲':c<0?'▼':''}${pxf(Math.abs(c),m)}　${pf(cp)}</span>${lp.q?`<span class="mu">盤中 ${hm(lp.q.ts)}${lp.q.mid?'（買賣中價）':''}・延遲</span>`:''}</div>
 <div class="grid4"><div><span>開盤</span>${pxf(x.o,m)}</div><div><span>最高</span><b class="${cls(x.h-x.pc)}">${pxf(x.h,m)}</b></div><div><span>最低</span><b class="${cls(x.l-x.pc)}">${pxf(x.l,m)}</b></div><div><span>${m==='tw'?'成交量(張)':'成交量(股)'}</span>${nf(m==='tw'?x.v/1000:x.v)}</div>
 <div><span>昨收</span>${pxf(x.pc,m)}</div><div><span>資料日</span>${x.d}</div><div><span>幣別</span>${MK[m].cur}</div><div><span>持有</span>${nf((S.a[m].pos[s]||{}).q||0)} 股</div></div></div>
 <div class="lgd"><span>日K</span><b style="color:#FFD54A">MA5</b><b style="color:#60A5FA">MA20</b><b style="color:#C084FC">MA60</b><span class="sp"></span></div><div id="chart"></div>
 <div class="trade"><div class="book" id="book"></div><div class="op" id="op"></div></div>
 <div class="note">五檔為依收盤價產生的模擬掛單，非真實委買委賣。市價單：盤中以最新可得價格成交，收盤後排隊到下一次價格更新以開盤價成交；限價單：下一次價格更新觸及限價才成交，否則當日失效。${m==='tw'?'手續費 0.1425%（整張最低 20 元、零股最低 1 元），證交稅賣出 0.3%（ETF 0.1%、現股當沖 0.15%），手續費折扣可在 ⚙️ 設定，皆為模擬。':'美股佣金預設 0（可在 ⚙️ 設定），賣出另計 SEC 與 FINRA TAF 規費（模擬）。'}</div>${DISC}`;
 if(!UI.px)UI.px=String(x.c);renderBook(x);renderOp();
 const b=await adjBars(m,s);if(S.cur[m]!==s||UI.tab!=='quote')return;{const g=adjGap(m,s,b);if(g){const el=$('#chart');if(el)el.innerHTML='<div class="empty">此標的有分割／除權資料不足，暫不顯示走勢</div>';return}}if(b.length<60){const e=document.querySelector('.lgd .sp');if(e)e.outerHTML='<span class="sp"></span><span style="color:var(--ac)">歷史走勢補齊中（'+b.length+' 日）</span>'}drawChart(b,m)}
function renderBook(x){const m=S.acct,t=tick(m,x.c,x.s),R=rng(x.s+x.d),base=m==='tw'?(x.v/1000/300):(x.v/3000);const vol=()=>Math.max(1,Math.round(base*(0.3+R()*1.4)));
 const asks=[5,4,3,2,1].map(i=>[rt(x.c+t*i,t),vol()]),bids=[0,1,2,3,4].map(i=>[rt(x.c-t*i,t),vol()]);const mx=Math.max(...asks.map(a=>a[1]),...bids.map(a=>a[1]));
 const row=(p,v,k)=>`<div class="lv ${k}" onclick="UI.px='${p}';UI.type='L';renderOp()"><i style="width:${v/mx*100}%"></i><span class="${cls(p-x.pc)}">${pxf(p,m)}</span><span>${nf(v)}</span></div>`;
 $('#book').innerHTML=`<div class="h"><span>模擬五檔</span><span>${m==='tw'?'張':'股'}</span></div>${asks.map(a=>row(a[0],a[1],'a')).join('')}<div class="lvs ${cls(x.c-x.pc)}">${pxf(x.c,m)}</div>${bids.map(a=>row(a[0],a[1],'bd')).join('')}`}
function renderOp(){const m=S.acct,s=S.cur[m],x=D[m].map[s],a=S.a[m],rs=reserved(m),lot=m==='tw'&&UI.lot==='lot',mul=lot?1000:1;
 const p=UI.type==='M'?x.c:(+UI.px||0),q=Math.max(0,Math.floor(+UI.qty||0))*mul,k=costs(m,s,UI.side,p,q||1);const tot=UI.side==='B'?k.amt+k.fee:k.amt-k.fee-k.tax;
 const held=(a.pos[s]||{}).q||0,availSh=held-(rs.sh[s]||0),availC=a.cash-rs.c;const buy=UI.side==='B';
 $('#op').innerHTML=`<div class="seg bs"><button class="buy ${buy?'on':''}" onclick="UI.side='B';renderOp()">買進</button><button class="sell ${buy?'':'on'}" onclick="UI.side='S';renderOp()">賣出</button></div>
 <div class="seg"><button class="${UI.type==='L'?'on':''}" onclick="UI.type='L';renderOp()">限價</button><button class="${UI.type==='M'?'on':''}" onclick="UI.type='M';renderOp()">市價</button></div>
 ${m==='tw'?`<div class="seg"><button class="${lot?'on':''}" onclick="UI.lot='lot';UI.qty=1;renderOp()">整張</button><button class="${lot?'':'on'}" onclick="UI.lot='odd';UI.qty=100;renderOp()">零股</button></div>`:''}
 <div class="lbl">價格（${MK[m].cur}）</div><div class="stp"><button onclick="bump('px',-1)">−</button><input inputmode="decimal" ${UI.type==='M'?'disabled value="市價"':`value="${esc(UI.px)}"`} oninput="UI.px=this.value;est()"><button onclick="bump('px',1)">＋</button></div>
 <div class="lbl">數量（${lot?'張，1 張＝1000 股':m==='tw'?'股，1–999':'股'}）</div><div class="stp"><button onclick="bump('qty',-1)">−</button><input inputmode="numeric" value="${esc(UI.qty)}" oninput="UI.qty=this.value;est()"><button onclick="bump('qty',1)">＋</button></div>
 <div class="est" id="est"></div><button class="go ${buy?'':'sell'}" onclick="place()">${buy?'買進':'賣出'}委託</button>
 <div class="est" style="margin-top:4px">${buy?`可用現金 <b>${nf(availC)}</b>`:`可賣 <b>${nf(availSh)}</b> 股`}</div>`;est()}
function preview(){const m=S.acct,s=S.cur[m],x=D[m].map[s],lot=m==='tw'&&UI.lot==='lot',p=UI.type==='M'?x.c:(+UI.px||0),q=Math.max(0,Math.floor(+UI.qty||0))*(lot?1000:1);
 const dtq=UI.side==='S'&&m==='tw'?dtAvail(m,s,x.d):0;const k=costs(m,s,UI.side,p,q,{date:x.d,dtq});const pos=S.a[m].pos[s];k.pl=UI.side==='S'&&pos&&q<=pos.q?k.net-pos.t*q/pos.q:null;return{p,q,k}}
function breakdown(m,k,side,old){const d=m==='us'?2:0,c=cfg(),L=[['成交金額',nf(k.amt,d)]];
 if(m==='tw'){L.push([`手續費${k.disc!=null&&k.disc<1||(!old&&c.disc<1)?`（${+((k.disc??c.disc)*10).toFixed(2)} 折）`:''}`,nf(k.fee)]);if(side==='S')L.push([`證交稅（${k.dtq?`當沖 ${nf(k.dtq)} 股 0.15%${k.dtq<k.q?'＋':''}`:''}${k.dtq<k.q||!k.dtq?(k.rate===0?'債券ETF 免徵':(k.rate===0.001?'ETF 0.1%':'0.3%')):''}）`,nf(k.tax)])}
 else{L.push(['佣金',nf(k.fee,2)]);if(side==='S')L.push(['規費（SEC '+nf(k.sec||0,2)+'＋FINRA TAF '+nf(k.taf||0,2)+'）',nf(k.reg||0,2)])}
 L.push([side==='B'?'應付淨額':'應收淨額',`<b>${nf(k.net,d)}</b>`]);if(side==='S'&&k.pl!=null)L.push(['實現損益（扣除所有成本，均價含買進手續費）',`<b class="${cls(k.pl)}">${nf(k.pl,d)}</b>`]);
 return`<div class="bd">${L.map(([a,b])=>`<div><span>${a}</span><span>${b}</span></div>`).join('')}</div>`}
function est(){const e=$('#est');if(!e)return;const m=S.acct,{p,q,k}=preview();k.q=q;e.innerHTML=q&&p?`<div class="lbl">預估明細${UI.type==='M'?'（以最新價估算）':''}</div>${breakdown(m,k,UI.side)}`:'請輸入價格與數量'}
function bump(f,d){const m=S.acct,x=D[m].map[S.cur[m]];if(f==='px'){if(UI.type==='M')return;const p=+UI.px||x.c,t=tick(m,p,x.s);UI.px=String(rt(p+d*t,t))}else{const lot=m==='tw'&&UI.lot==='lot',st=lot||m==='us'?1:(UI.qty>=100?100:1);UI.qty=Math.max(1,Math.min(lot||m==='us'?99999:999,(+UI.qty||0)+d*st))}renderOp()}
async function place(){const m=S.acct,s=S.cur[m],x=D[m].map[s],a=S.a[m],lot=m==='tw'&&UI.lot==='lot';const n=Math.floor(+UI.qty||0),q=n*(lot?1000:1);
 if(n<1)return toast('數量要大於 0');if(m==='tw'&&!lot&&n>999)return toast('零股一次最多 999 股');const px=UI.type==='M'?null:+UI.px;if(UI.type==='L'&&!(px>0))return toast('請輸入限價');
 const rs=reserved(m),{k}=preview();if(UI.side==='B'){if(k.net>a.cash-rs.c)return toast('可用現金不足')}else if(q>((a.pos[s]||{}).q||0)-(rs.sh[s]||0))return toast('可賣股數不足');
 const st=mstat(m),d=m==='us'?2:0;const desc=`${UI.side==='B'?'買進':'賣出'} ${x.n}（${s}）\n${lot?n+' 張':q+' 股'}・${UI.type==='M'?'市價':'限價 '+px}\n成交金額 ${nf(k.amt,d)}\n${m==='tw'?'手續費 '+nf(k.fee)+(UI.side==='S'?'・證交稅 '+nf(k.tax):''):'佣金 '+nf(k.fee,2)+(UI.side==='S'?'・規費 '+nf(k.reg,2):'')}\n${UI.side==='B'?'預估應付':'預估應收'} ${nf(k.net,d)}${k.pl!=null?'\n預估實現損益 '+nf(k.pl,d):''}\n${st.open?'目前盤中':'目前已收盤，將排隊到下一次價格更新'}\n（模擬交易，虛擬幣；實際以成交價計算）`;
  if(!confirm(desc))return;const o={id:S.seq++,a:m,s,side:UI.side,type:UI.type,px,q,unit:lot?'張':'股',ts:Date.now(),dd:x.d,st:'P'};S.orders.unshift(o);
  if(st.open&&(UI.type==='M'||(UI.side==='B'?px>=x.c:px<=x.c))){fill(o,x.c,x.d)?toast('已成交 @ '+pxf(x.c,m)):toast('委託失敗：'+o.why)}else toast('委託已送出，等待下一次價格更新');
  if(!S.track)S.track={firstTrade:false,lastActiveDay:null};if(!S.track.firstTrade){S.track.firstTrade=true;track('first-trade');}
  save();renderOp()}
function ma(b,n){const o=[];let s=0;b.forEach((x,i)=>{s+=x[4];if(i>=n)s-=b[i-n][4];if(i>=n-1)o.push({time:x[0],value:+(s/n).toFixed(3)})});return o}
function drawChart(b,m){const el=$('#chart');if(!el||!window.LightweightCharts)return;el.innerHTML='';if(!b.length){el.innerHTML='<div class="empty">K 線資料累積中</div>';return}
 const up=m==='tw'?'#FF4D6A':'#2DD4A0',dn=m==='tw'?'#2DD4A0':'#FF4D6A';
 chart=LightweightCharts.createChart(el,{width:el.clientWidth,height:230,layout:{background:{color:'#0B0A24'},textColor:'#A9A6CF',fontSize:11},grid:{vertLines:{color:'rgba(245,200,76,.08)'},horzLines:{color:'rgba(245,200,76,.10)'}},rightPriceScale:{borderColor:'rgba(245,200,76,.3)'},timeScale:{borderColor:'rgba(245,200,76,.3)'},crosshair:{mode:0},localization:{locale:'zh-TW'}});
 const cs=chart.addCandlestickSeries({upColor:up,downColor:dn,wickUpColor:up,wickDownColor:dn,borderVisible:false});cs.priceScale().applyOptions({scaleMargins:{top:.06,bottom:.26}});
 cs.setData(b.map(x=>({time:x[0],open:x[1],high:x[2],low:x[3],close:x[4]})));
 const vs=chart.addHistogramSeries({priceScaleId:'v',priceFormat:{type:'volume'},lastValueVisible:false,priceLineVisible:false});chart.priceScale('v').applyOptions({scaleMargins:{top:.8,bottom:0}});
 vs.setData(b.map(x=>({time:x[0],value:x[5],color:(x[4]>=x[1]?up:dn)+'88'})));
 [[5,'#FFD54A'],[20,'#60A5FA'],[60,'#C084FC']].forEach(([n,c])=>chart.addLineSeries({color:c,lineWidth:1,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false}).setData(ma(b,n)));
 const n=b.length;chart.timeScale().setVisibleLogicalRange({from:Math.max(0,n-70),to:n+1})}

function vPort(){const m=S.acct,a=S.a[m],v=value(m),pl=v.mv-v.cost,cap0=initOf(m),ret=v.tot/cap0-1,ps=Object.entries(a.pos);
 $('#view').innerHTML=`<div class="card"><h3>${MK[m].name}・${MK[m].unit}</h3><div class="mu" style="font-size:11px">總資產</div><div class="big">${nf(v.tot,m==='us'?2:0)}</div><div class="${cls(ret)} b">總報酬 ${pf(ret)}（${nf(v.tot-cap0,m==='us'?2:0)}）</div>
 <div class="kv"><div><span>可用現金</span>${nf(a.cash-reserved(m).c,m==='us'?2:0)}</div><div><span>股票市值</span>${nf(v.mv,m==='us'?2:0)}</div><div><span>未實現損益</span><b class="${cls(pl)}">${nf(pl,0)}</b></div><div><span>已實現損益</span><b class="${cls(a.realized)}">${nf(a.realized,0)}</b></div><div><span>起始本金</span>${nf(cap0,m==='us'?2:0)}（${S.tier}）</div><div><span>累計手續費＋稅／規費</span>${nf(a.fees,m==='us'?2:0)}</div><div><span>累計股利（淨）</span>${nf(a.divs||0,m==='us'?2:0)}</div></div></div>
 <div class="pos mu" style="font-size:10px;padding:6px 12px"><span>名稱／股數</span><span class="r">成本均價／現價</span><span class="r">損益／報酬率</span></div>
 ${ps.length?ps.map(([s,p])=>{const lp=last(m,s),mv=p.q*lp,g=mv-p.t,r=g/p.t;return`<div class="pos" onclick="openQ('${s}')"><div><div class="nm">${esc(qname(m,s))}</div><div class="mu">${s}・${nf(p.q)} 股${m==='tw'&&p.q>=1000?`（${nf(p.q/1000,p.q%1000?3:0)} 張）`:''}</div></div><div class="r">${pxf(p.t/p.q,m)}<br><b>${pxf(lp,m)}</b></div><div class="r"><b class="${cls(g)}">${nf(g,m==='us'?2:0)}</b><br><span class="${cls(g)}">${pf(r)}</span></div></div>`}).join(''):'<div class="empty">還沒有庫存，去「行情」選一檔開始交易吧</div>'}
 <div class="note">成本均價含買進手續費。現價盤中為證交所延遲報價、其他時間為盤後價（資料日 ${D[m].asof||'—'}）。</div>${DISC}`}
const ST={P:'委託中',F:'已成交',C:'已取消',E:'已失效',X:'失敗'};
const odate=o=>o.fd||new Date(o.ts).toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'});
function fkey(o){return{amt:o.amt??o.fpx*o.q,fee:o.fee||0,tax:o.tax||0,reg:o.reg||0,sec:o.sec,taf:o.taf,net:o.net??(o.side==='B'?o.fpx*o.q+(o.fee||0):o.fpx*o.q-(o.fee||0)-(o.tax||0)),dtq:o.dtq||0,rate:o.rate??(isETF(o.a,o.s)?0.001:0.003),pl:o.pl,q:o.q,disc:o.disc}}
function vOrd(){const m=S.acct,F=UI.f,d=m==='us'?2:0;
 const head=`<div class="tabs2">${[['P','委託中'],['H','交易明細'],['D','股利紀錄']].map(([k,t])=>`<button class="${UI.oh===k?'on':''}" onclick="UI.oh='${k}';vOrd()">${t}</button>`).join('')}</div>`;
 if(UI.oh==='P'){const L=S.orders.filter(o=>o.a===m&&o.st==='P');$('#view').innerHTML=head+(L.length?L.map(o=>`<div class="ord"><span class="tag ${o.side}">${o.side==='B'?'買':'賣'}</span><div style="flex:1"><b>${esc(qname(m,o.s))}</b> <span class="mu">${o.s}</span><br><span class="mu">${o.type==='M'?'市價':'限價 '+pxf(o.px,m)}・${o.unit==='張'?nf(o.q/1000)+' 張':nf(o.q)+' 股'}・${new Date(o.ts).toLocaleString('zh-TW',{hour12:false,month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</span></div><button class="xbtn" onclick="cancelO(${o.id})">取消</button></div>`).join(''):'<div class="empty">目前沒有委託中的單</div>')+DISC;return}
 const filt=`<div class="flt"><div class="seg"><a href="crypto.html" style="text-decoration:none;color:var(--ac);font-weight:700;padding:4px 10px;white-space:nowrap;display:flex;align-items:center">₿ 虛擬幣</a><a href="backtest.html" style="text-decoration:none;color:var(--ac);font-weight:700;padding:4px 10px;white-space:nowrap;display:flex;align-items:center">📈 回測</a>${['tw','us'].map(x=>`<button class="${x===m?'on':''}" onclick="swAcct('${x}')">${MK[x].short}</button>`).join('')}</div>
 <input placeholder="代號/名稱" value="${esc(F.q)}" onchange="UI.f.q=this.value;vOrd()">${UI.oh==='H'?`<select onchange="UI.f.side=this.value;vOrd()"><option value="">買+賣</option><option value="B" ${F.side==='B'?'selected':''}>買進</option><option value="S" ${F.side==='S'?'selected':''}>賣出</option></select>`:''}
 <input type="date" value="${F.from}" onchange="UI.f.from=this.value;vOrd()"><span class="mu">～</span><input type="date" value="${F.to}" onchange="UI.f.to=this.value;vOrd()"></div>`;
 const okq=s=>!F.q||s.toLowerCase().includes(F.q.toLowerCase())||qname(m,s).toLowerCase().includes(F.q.toLowerCase()),okd=x=>(!F.from||x>=F.from)&&(!F.to||x<=F.to);
 const T=S.orders.filter(o=>o.a===m&&o.st!=='P'&&okq(o.s)&&okd(odate(o))&&(UI.oh!=='H'||!F.side||o.side===F.side));const V=S.divs.filter(x=>x.a===m&&okq(x.s)&&okd(x.ex));
 const sum={};const g=k=>sum[k]||(sum[k]={n:0,fee:0,tax:0,pl:0,div:0});
 T.filter(o=>o.st==='F').forEach(o=>{const k=fkey(o),r=g(odate(o).slice(0,7)),t=g('合計');[r,t].forEach(z=>{z.n++;z.fee+=k.fee;z.tax+=k.tax+k.reg;z.pl+=o.pl||0})});
 V.forEach(x=>[g(x.ex.slice(0,7)),g('合計')].forEach(z=>z.div+=x.net));
 const keys=Object.keys(sum).filter(k=>k!=='合計').sort().reverse();if(sum['合計'])keys.push('合計');
 const sumT=keys.length?`<div class="card"><h3>📊 月結／合計（${MK[m].short}，依篩選）</h3><table class="sm"><tr><th>月份</th><th>筆數</th><th>手續費</th><th>${m==='tw'?'證交稅':'規費'}</th><th>實現損益</th><th>股利淨額</th></tr>${keys.map(k=>{const z=sum[k];return`<tr class="${k==='合計'?'tot':''}"><td>${k}</td><td>${z.n}</td><td>${nf(z.fee,d)}</td><td>${nf(z.tax,d)}</td><td class="${cls(z.pl)}">${nf(z.pl,d)}</td><td>${nf(z.div,d)}</td></tr>`}).join('')}</table></div>`:'';
 if(UI.oh==='D'){$('#view').innerHTML=head+filt+sumT+(V.length?V.slice().reverse().map(x=>`<div class="ord" onclick="UI.open=UI.open==='d'+x.ex+x.s?null:'d'+x.ex+x.s;vOrd()"><span class="tag div">息</span><div style="flex:1"><b>${esc(qname(m,x.s))}</b> <span class="mu">${x.s}・除權息 ${x.ex}・${nf(x.q)} 股</span>
  ${UI.open==='d'+x.ex+x.s?`<div class="bd">${[['每股現金股利',nf(x.ps,4)],['現金股利',nf(x.cash,d)],...(x.sh?[['配股（每股 '+nf(x.ratio,4)+'）',nf(x.sh)+' 股']]:[]),...(m==='tw'?[['二代健保補充保費 2.11%'+(x.nhi?'':'（單次未達 2 萬免扣）'),nf(x.nhi)]]:[['美國股利預扣稅 30%',nf(x.wh,2)]]),['入帳淨額','<b>'+nf(x.net,d)+'</b>']].map(([a,b])=>`<div><span>${a}</span><span>${b}</span></div>`).join('')}</div>`:''}</div><b>${nf(x.net,d)}</b></div>`).join(''):'<div class="empty">還沒有股利紀錄</div>')+`<div class="note">${m==='tw'?'台股股利於除權息日以前一日持股入帳（實際發放日較晚）。二代健保：單次股利（現金＋股票股利按面額 10 元）達 2 萬元，全額 × 2.11%。未模擬匯費與股利所得稅（綜所稅），實際請依個人狀況申報。股利資料自 2026-10 起累積。':'美股股利於除息日入帳，依台灣居民適用 30% 預扣稅扣除。未模擬其他稅務。'}</div>`+DISC;return}
 $('#view').innerHTML=head+filt+sumT+(T.length?T.map(o=>{const k=fkey(o),op=UI.open===o.id;return`<div class="ord" onclick="UI.open=UI.open===${o.id}?null:${o.id};vOrd()"><span class="tag ${o.side}">${o.side==='B'?'買':'賣'}</span><div style="flex:1"><b>${esc(qname(m,o.s))}</b> <span class="mu">${o.s}</span>${o.st==='F'&&!o.cv?' <span class="old">舊版計算</span>':''}<br><span class="mu">${odate(o)}・${o.st==='F'?`${nf(o.q)} 股 @ ${pxf(o.fpx,m)}`:`${o.type==='M'?'市價':'限價 '+pxf(o.px,m)}・${nf(o.q)} 股`}</span>
 ${op&&o.st==='F'?breakdown(m,k,o.side,!o.cv)+(o.cv?'':'<div class="note" style="padding:4px 0">此筆為舊版計算（當時未記錄完整明細），金額依當時紀錄推算，不重算。</div>'):op&&o.why?`<div class="mu">${o.why}</div>`:''}</div>
 <div class="r">${o.st==='F'?`<b class="${o.side==='S'?'':'mu'}">${o.side==='B'?'−':'+'}${nf(k.net,d)}</b>${o.side==='S'&&o.pl!=null?`<br><span class="${cls(o.pl)}">${nf(o.pl,d)}</span>`:''}`:`<span class="mu">${ST[o.st]}</span>`}</div></div>`}).join(''):'<div class="empty">沒有符合條件的紀錄</div>')+'<div class="note">點一筆看完整明細。損益為模擬計算，非實際報稅依據。</div>'+DISC}
function cancelO(id){const o=S.orders.find(x=>x.id===id);if(o&&o.st==='P'&&confirm('取消這筆委託？')){o.st='C';save();vOrd();toast('已取消')}}

async function vBattle(){const m=UI.lbm;setTimeout(renderVS,0);
 $('#view').innerHTML=`<div class="tabs2"><button class="${m==='tw'?'on':''}" onclick="UI.lbm='tw';vBattle()">台股排行</button><button class="${m==='us'?'on':''}" onclick="UI.lbm='us';vBattle()">美股排行</button></div><div class="card" id="vsai"><div class="empty">AI 實況計算中…</div></div><div class="card" id="lb"><div class="empty">計算中…</div></div>
 <div class="card"><h3>👥 真人對戰（即將推出）</h3><div class="mu" style="font-size:12px">跟朋友即時比報酬率、每週排行賽，需要雲端後台，之後開放。</div><button class="sec" disabled style="opacity:.5">即將推出</button></div>
 <div class="note">AI 對手和你同一天、同樣本金出發，每天用真實收盤價依固定規則自動操作（策略僅為系統設定，不代表推薦）。排行依報酬率。</div>${DISC}`;
 if(S.mode!=='ai'){$('#lb').innerHTML=`<h3>🏆 對戰模式未開啟</h3><div class="mu" style="font-size:12px;margin-bottom:8px">你現在是單機模式。開啟後，4 位 AI 對手會從你開戶日（${S.start[m]||'—'}）一起出發。</div><button class="cta" onclick="S.mode='ai';save();vBattle()">開啟 AI 對戰</button>`;return}
 const rows=[{e:'🙋',n:'你',r:`${S.tier}・自行操作`,v:value(m).tot,me:1}];for(const b of BOTS){const r=await simBot(b,m);rows.push({e:b.e,n:b.n,r:b.r,v:r.v})}
 if(UI.tab!=='battle'||UI.lbm!==m)return;rows.forEach(x=>x.ret=x.v/initOf(m)-1);rows.sort((a,b)=>b.ret-a.ret);
 $('#lb').innerHTML=`<h3>🏆 ${MK[m].short}報酬率排行・起跑日 ${S.start[m]||'—'}</h3>${rows.map((x,i)=>`<div class="lb ${x.me?'me':''}"><div class="rk">${['🥇','🥈','🥉'][i]||i+1}</div><div><b>${x.e} ${x.n}</b><div class="rl">${x.r}</div></div><div class="r"><b class="${cls(x.ret)}">${pf(x.ret)}</b><div class="rl">${nf(x.v,0)}</div></div></div>`).join('')}`}


/* ---------- 跟 AI 對戰：對齊日期區間，比較玩家 vs「AI 操盤實況」 ---------- */
let AIL=null;
async function aiLive(){if(!AIL){try{AIL=await getJSON('data/ai_live.json')}catch(e){AIL={}}}return AIL}
function closeAt(b,d){let c=null;for(const x of b){if(x[0]>d)break;c=x[4]}return c}
async function valueAt(m,d){/* 用已成交委託重播到日期 d，以 d 當天（或之前最近）收盤價估值；現金股利不計，配股與分割依日期換算股數 */
 let cash=initOf(m);const q={};for(const o of S.orders){if(o.a!==m||o.st!=='F'||!(o.fd<=d))continue;if(o.side==='B')cash-=o.net;else cash+=o.net;q[o.s]=0}
 for(const p of S.splits||[])if(p.a===m&&p.d<=d)cash+=p.cash||0;for(const s in q)q[s]=heldBefore(m,s,d,true);
 let mv=0;for(const s in q){if(q[s]<=0)continue;const c=closeAt(await bars(m,s),d);mv+=q[s]*(c||0)}return cash+mv}
async function vsAI(m){const L=await aiLive(),A=L&&L[m];if(!A||!A.equity||!A.equity.length)return null;
 const E=A.equity,last=E[E.length-1];
 if(m==='crypto'){let W;try{W=JSON.parse(localStorage.getItem('wuji_crypto_v1'))}catch(e){}const start=A.start,t0=Date.parse(start+'T00:00:00Z');
  const base=(E.find(x=>x[0]>=start)||E[0])[1],ai=last[1]/base-1;
  const tr=(W&&W.trades||[]).filter(x=>x.ts>=t0);if(!tr.length)return{m,start,end:last[0],ai,me:null};
  const pos={};let inv=0,back=0;for(const x of tr){if(x.side==='B'){inv+=x.amt;pos[x.s]=(pos[x.s]||0)+x.q}else{back+=x.amt;pos[x.s]=(pos[x.s]||0)-x.q}}
  let mv=0;const ss=Object.keys(pos).filter(k=>pos[k]>1e-12&&k!=='GTR');
  if(ss.length){try{const r=await getJSON('https://api.binance.com/api/v3/ticker/price?symbols='+encodeURIComponent(JSON.stringify(ss.map(k=>k+'USDT'))));for(const x of r)mv+=pos[x.symbol.replace(/USDT$/,'')]*+x.price}catch(e){}}
  return{m,start,end:last[0],ai,me:inv>0?(mv+back)/inv-1:null,note:'以 AI 開始日後的虛擬幣交易計算'}}
 const ps=S.start[m],start=ps&&ps>A.start?ps:A.start,end=last[0];
 const b0=E.find(x=>x[0]>=start);if(!b0)return{m,start,end,ai:null,me:null};
 const ai=last[1]/b0[1]-1;const v0=start===ps?initOf(m):await valueAt(m,start),v1=await valueAt(m,end);
 return{m,start,end,ai,me:v0>0?v1/v0-1:null}}
const MKL={tw:'台股',us:'美股',crypto:'虛擬幣'};
function vsLine(r){if(!r)return'<div class="mu">AI 實況資料尚未產生</div>';
 if(r.me==null)return`<div class="vs"><div><b>${MKL[r.m]}</b><span class="rl">${r.start} → ${r.end}</span></div><div class="r"><span class="mu">你：尚無交易</span><br>AI <b class="${cls(r.ai)}">${pf(r.ai)}</b></div></div>`;
 const d=r.me-r.ai,lead=d>=0;return`<div class="vs"><div><b>${MKL[r.m]}</b><span class="rl">${r.start} → ${r.end}</span></div><div class="r">你 <b class="${cls(r.me)}">${pf(r.me)}</b> vs AI <b class="${cls(r.ai)}">${pf(r.ai)}</b><br><span class="${lead?'lead':'lag'}">${lead?'領先':'落後'} ${nf(Math.abs(d)*100,1)}%</span></div></div>`}
let VS=[];
async function renderVS(){const el=$('#vsai');if(!el)return;VS=[];for(const m of['tw','us','crypto']){try{VS.push(await vsAI(m))}catch(e){VS.push(null)}}
 if(!$('#vsai'))return;el.innerHTML=`<h3>🤖 你 vs AI 操盤實況</h3>${VS.map(vsLine).join('')}<div class="note" style="padding:6px 0 0">區間從「你的起跑日」與「AI 開始日」較晚者算到 AI 最新資料日，雙方同一區間比較。台股、美股以收盤價估值，不含股利。</div><a href="backtest.html?m=ai&amp;mk=tw" style="display:inline-block;margin:6px 0;color:var(--ac);font-weight:800;text-decoration:none">📊 先看 AI 歷史回測</a><button class="cta" onclick="shareCard()">📤 分享戰績</button>`}
const SITE='jialin3827-hue.github.io/wuji-tools/market/';
function loadImg(u){return new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=u})}
async function shareCard(){const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
 x.fillStyle='#F3F5FF';x.fillRect(0,0,W,H);const hg=x.createLinearGradient(0,0,W,0);hg.addColorStop(0,'#6D5EF6');hg.addColorStop(1,'#3B9BFF');x.fillStyle=hg;x.fillRect(0,0,W,280);
 const F='"PingFang TC","Noto Sans TC",system-ui,sans-serif';const logo=await loadImg('assets/icon-192.png');
 if(logo)x.drawImage(logo,72,72,128,128);x.fillStyle='#ffffff';x.font='800 64px '+F;x.fillText('舞吉股市大亨',228,130);x.fillStyle='rgba(255,255,255,.9)';x.font='36px '+F;x.fillText('我 vs AI 操盤實況',228,182);
 let y=320;for(const r of VS){if(!r)continue;x.fillStyle='#ffffff';x.shadowColor='rgba(70,80,180,.14)';x.shadowBlur=24;x.shadowOffsetY=8;x.beginPath();x.roundRect?x.roundRect(60,y,W-120,220,28):x.rect(60,y,W-120,220);x.fill();x.shadowColor='transparent';x.shadowBlur=0;x.shadowOffsetY=0;
  x.fillStyle='#1A1F3C';x.font='700 48px '+F;x.fillText(MKL[r.m],100,y+72);x.fillStyle='#4A5270';x.font='30px '+F;x.fillText(r.start+' → '+r.end,100,y+120);
  const col=v=>v>0?'#E11D48':v<0?'#059669':'#4A5270';x.textAlign='right';x.font='700 44px '+F;
  if(r.me==null){x.fillStyle='#4A5270';x.fillText('你：尚無交易',W-100,y+72)}else{x.fillStyle=col(r.me);x.fillText('你 '+pf(r.me),W-100,y+72)}
  x.fillStyle=col(r.ai);x.fillText('AI '+pf(r.ai),W-100,y+130);
  if(r.me!=null){const d=r.me-r.ai;x.fillStyle=d>=0?'#5B5CFF':'#4A5270';x.font='700 36px '+F;x.fillText((d>=0?'領先 ':'落後 ')+nf(Math.abs(d)*100,1)+'%',W-100,y+186)}x.textAlign='left';y+=250}
 x.fillStyle='#4A5270';x.font='30px '+F;x.fillText('模擬帳戶・僅供學習，非投資建議',72,H-130);x.fillStyle='#5B5CFF';x.font='700 34px '+F;x.fillText(SITE,72,H-76);
 const blob=await new Promise(r=>c.toBlob(r,'image/png'));const f=new File([blob],'wuji-battle.png',{type:'image/png'});
 try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'舞吉模擬帳戶戰績',text:'我 vs AI 操盤實況 https://'+SITE});return}}catch(e){if(e&&e.name==='AbortError')return}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='wuji-battle.png';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);toast('已下載戰績圖')}

/* ---------- 交易覆盤卡：賣出後依簡單規則給行為提醒（只描述行為，不給買賣建議） ---------- */
const REVQ=[];const RVK='wuji_review_off';
async function reviewOf(o){const m=o.a,tips=[];const buys=S.orders.filter(b=>b.a===m&&b.s===o.s&&b.side==='B'&&b.st==='F'&&(b.fts||0)<=(o.fts||Date.now())).sort((a,b)=>(b.fts||0)-(a.fts||0));const lb=buys[0];
 const ret=o.cost>0?o.pl/o.cost:0;
 if(lb&&o.pl>0&&(lb.fd===o.fd||((o.fts||0)-(lb.fts||0))<864e5))tips.push(['⏱️','持有不到 1 天就停利','這筆從買進到賣出不到一天就獲利了結。可以回想一下：賣出是依照事先訂好的計畫，還是看到小賺就想先落袋？把理由記下來，之後比較會更清楚自己的習慣。']);
 if(lb){try{const b=(await bars(m,o.s)).find(x=>x[0]===lb.fd);if(b&&b[2]>b[3]&&lb.fpx>=b[2]-(b[2]-b[3])*0.1)tips.push(['📈','在當日高點附近買進（追高）','買進價格接近當天最高價。追高本身不是錯，但值得留意：是看到價格急漲才進場，還是早就規劃好的價位？'])}catch(e){}}
 if(ret<=-0.10)tips.push(['🧯','虧損超過 10% 才賣出','這筆賣出時虧損約 '+nf(Math.abs(ret)*100,1)+'%。很多人會在買進前先想好「最多能接受虧多少」，這樣比較不會被情緒推著走。']);
 if((o.conc||0)>=0.4)tips.push(['🎯','單一部位占總資產 '+nf(o.conc*100,0)+'%（集中度偏高）','賣出前這檔占了你帳戶的四成以上。集中持有時，一檔的漲跌會大幅影響整體成績，可以想想這是不是你刻意的安排。']);
 return{o,ret,tips}}
async function showReview(){if(!REVQ.length||localStorage.getItem(RVK)==='1'){REVQ.length=0;return}const o=REVQ.shift();REVQ.length=0;const r=await reviewOf(o),m=o.a;
 let el=$('#revcard');if(!el){el=document.createElement('div');el.id='revcard';document.body.appendChild(el)}
 el.innerHTML=`<div class="rvbox" role="dialog" aria-label="交易覆盤"><button class="rvx" onclick="closeReview()" aria-label="關閉">✕</button><div class="rvh">📝 交易覆盤</div>
 <div class="rvs">賣出 ${esc(qname(m,o.s))}（${o.s}）・損益 <b class="${cls(o.pl)}">${nf(o.pl,m==='us'?2:0)}（${pf(r.ret)}）</b></div>
 ${r.tips.length?r.tips.map(t=>`<div class="rvt"><span class="rve">${t[0]}</span><div><b>${t[1]}</b><p>${t[2]}</p></div></div>`).join(''):'<div class="rvt"><span class="rve">👍</span><div><b>這筆交易沒有觸發提醒</b><p>持有時間、進場位置、虧損幅度和集中度都在一般範圍。持續記錄每筆交易的理由，是進步最快的方法。</p></div></div>'}
 <label class="rvn"><input type="checkbox" id="rvoff"> 不再提示</label><button class="sec" onclick="closeReview()">知道了</button><div class="rvd">僅供學習，非投資建議</div></div>`;el.classList.add('on')}
function closeReview(){const c=$('#rvoff');if(c&&c.checked)localStorage.setItem(RVK,'1');const el=$('#revcard');if(el)el.classList.remove('on')}

/* ---------- start / menu ---------- */
function startSheet(re){const M=$('#modal');M.classList.add('on');
 M.innerHTML=`<div class="sheet"><div style="text-align:center;font-size:40px">📈</div><h1>開立帳戶</h1><div class="lead">選擇起始資金方案。台股帳戶以新台幣計價，美股與虛擬幣帳戶以美元計價，兩者購買力約略對齊（約 33 新台幣兌 1 美元），不是同一數字。<br>白天交易台股、晚上交易美股與虛擬幣。</div>
 ${TIERS.map(t=>`<button class="tier ${UI.tier===t.id?'on':''}" onclick="UI.tier='${t.id}';startSheet(${!!re})"><span class="e">${t.e}</span><span style="flex:1"><span class="n">${t.id}</span><br><span class="d">${t.d}</span></span><span class="m"><span>${nf(t.m)} <small>台股 TWD</small></span><span>${nf(t.us)} <small>美股／虛擬幣 USD</small></span></span></button>`).join('')}
 <div class="lbl" style="margin-top:12px;font-size:12px">交易模式</div><div class="modes"><button class="${UI.mode==='solo'?'on':''}" onclick="UI.mode='solo';startSheet(${!!re})">單機模式</button><button class="${UI.mode==='ai'?'on':''}" onclick="UI.mode='ai';startSheet(${!!re})">對戰模式<br><small class="mu">vs AI</small></button><button disabled>真人對戰<br><small>即將推出</small></button></div>
 <button class="cta" onclick="born()">開立帳戶</button>${re?'<button class="sec" onclick="closeM()">取消</button>':''}
 <div class="disc" style="margin-top:12px">模擬帳戶・非投資建議。價格為盤後／延遲資料；不能儲值、不能換現金、沒有獎品。</div></div>`}
function born(){if(S&&!confirm(`確定重新開戶為「${UI.tier}」？\n目前兩個帳戶的庫存和紀錄都會清空。`))return;const acct=S?S.acct:'tw';S=fresh(UI.tier,UI.mode);S.acct=acct;save();track('start');closeM();UI.tab='list';render();toast(`開戶成功！起始方案：${UI.tier}（台股 ${nf(S.init)} 新台幣，美股／虛擬幣 ${nf(S.initUs,2)} 美元）`)}
function closeM(){$('#modal').classList.remove('on');$('#modal').innerHTML=''}
function setCfg(k,v){S.cfg=Object.assign({},S.cfg,{[k]:v});save();menu()}
function menu(){const M=$('#modal'),c=cfg();M.classList.add('on');const D2=[[1,'無折扣'],[0.6,'6 折'],[0.5,'5 折'],[0.38,'3.8 折'],[0.28,'2.8 折'],[0.2,'2 折']];const custom=!D2.some(x=>x[0]===c.disc);
 M.innerHTML=`<div class="sheet"><h1>⚙️ 設定</h1><div class="lead">${S.tier}・${S.mode==='ai'?'對戰模式（vs AI）':'單機模式'}・台股 ${nf(S.init)} 新台幣・美股／虛擬幣 ${nf(initOf('us'),2)} 美元</div>
 <div class="card" style="margin:8px 0"><h3>🌐 語言</h3><div class="chips">${(window.LANGS||[]).map(([c,n])=>`<button class="${window.LANG===c?'on':''}" onclick="setLang('${c}')">${n}</button>`).join('')}</div></div>
 <div class="card" style="margin:8px 0"><h3>💸 交易成本設定（模擬）</h3>
 <div class="lbl">台股手續費折扣（0.1425% × 折扣後無條件捨去，再套最低手續費）</div><div class="chips">${D2.map(([v,t])=>`<button class="${c.disc===v?'on':''}" onclick="setCfg('disc',${v})">${t}</button>`).join('')}<button class="${custom?'on':''}" onclick="const v=prompt('輸入折扣（例：0.3 代表 3 折）','${c.disc}');if(v&&+v>0&&+v<=1)setCfg('disc',+v)">自訂${custom?' '+(+(c.disc*10).toFixed(2))+' 折':''}</button></div>
 <div class="lbl">零股最低手續費（各券商不同，常見 1 元）</div><div class="chips">${[1,5,10,20].map(v=>`<button class="${+c.oddMin===v?'on':''}" onclick="setCfg('oddMin',${v})">${v} 元</button>`).join('')}</div>
 <div class="lbl">美股每筆佣金（USD，多數美國券商為 0）</div><div class="chips">${[0,0.99,2.99].map(v=>`<button class="${+c.usComm===v?'on':''}" onclick="setCfg('usComm',${v})">$${v}</button>`).join('')}</div>
 <div class="note" style="padding:6px 0 0">整張最低手續費 20 元；證交稅賣出時收：股票 0.3%、ETF 0.1%、現股當沖 0.15%（至 2027/12/31）、債券 ETF 停徵（至 2026/12/31）。美股賣出規費：SEC 每百萬美元 20.60（2026/4/4 起）、FINRA TAF 每股 0.000195 上限 9.79（2026/10/1–12/31 暫停收取）。股利：台股二代健保 2.11%、美股預扣 30%。所得稅不模擬。</div></div>
 <button class="sec" onclick="S.mode=S.mode==='ai'?'solo':'ai';save();closeM();render()">切換成${S.mode==='ai'?'單機模式':'對戰模式（vs AI）'}</button>
 <button class="sec" onclick="UI.tier=S.tier;UI.mode=S.mode;startSheet(true)">🔄 重新開戶</button>
 <button class="sec" onclick="location.href='../budget/'">🌙 回月光存股模擬人生</button><button class="sec" onclick="closeM();render()">關閉</button>
 <div class="note">資料只存在你的手機（瀏覽器 localStorage）。台股行情：臺灣證券交易所、證券櫃檯買賣中心開放資料；美股：${esc((D.us||{}).src||'—')}。圖表：TradingView Lightweight Charts™（Apache-2.0）。</div></div>`}

(async function init(){await loadSnap();await loadDiv();await loadSplits();if(S){S=migrateMarket(S);S.divs=S.divs||[];S.cfg=S.cfg||{};if(!S.start.tw)S.start.tw=D.tw.asof;if(!S.start.us)S.start.us=D.us.asof;S.track=S.track||{firstTrade:false,lastActiveDay:null};checkReturnDay();processSplits();await processOrders();await processDivs();save()}render();
  setInterval(()=>{if(S)renderTop()},60000);
  document.addEventListener('visibilitychange',async()=>{if(document.visibilityState==='visible'&&S){await loadSnap();await loadDiv();await loadSplits();BARS={};for(const k in FILES)delete FILES[k];checkReturnDay();processSplits();await processOrders();await processDivs();render()}})})();

