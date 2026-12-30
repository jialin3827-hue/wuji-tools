// 美股／虛擬幣「10 位 AI 交易員各自獨立」模擬（虛擬錢，各 10 萬）。2026-12-04 宥立要求：機器人要持續實際交易、不被大盤濾網綁住。
// 規則與台股 ai_arena.mjs 的 10 位交易員相同：各用自己的訊號（突破／動能／均線／RSI），在標的池自由買賣，最多 5 檔、每檔約 20%；
//   訊號轉空就賣；有空位就買「訊號為多、近一週自己方法報酬最好」的標的。沒有大盤濾網、沒有停損、不跟單。
//   收盤決策、隔日開盤成交；費用 0.1%（買、賣各一次）。
// 用法：node scripts/ai_arena_ext.mjs us|crypto   （ARENA_EXT_START 可指定起算日做離線測試；ARENA_EXT_FILE 指定別的狀態檔）
import fs from 'node:fs';import {sig} from './ai_live.mjs';
import {decideAY,execAY,newAY,marketOn,AY_ID} from './ayi_trader.mjs'; // 🎨 阿藝帳戶（2026-12-30 新增）
const MK=process.argv[2];if(!['us','crypto'].includes(MK)){console.log('用法：node scripts/ai_arena_ext.mjs us|crypto');process.exit(0)}
const FILE=process.env.ARENA_EXT_FILE||`market/data/ai_arena_${MK}.json`,START=process.env.ARENA_EXT_START||'2026-12-01',INIT=100000,FEE=.001,WK=MK==='us'?5:7;
const POOL=MK==='us'?['NVDA','AAPL','MSFT','TSLA','AMZN','GOOGL','META','AMD','AVGO','TSM']:['BTC','ETH','SOL','BNB','XRP'];
const TR=[['🐢 Turtle','brk',[20,10]],['🚀 Rocket','mom',[10]],['🌊 Wave','ma',[5,20]],['🦉 Owl','ma',[20,60]],['🐘 Elephant','ma',[50,200]],['🦊 Fox','rsi',[14,30,70]],['🐇 Rabbit','rsi',[7,25,75]],['🐼 Panda','rsi',[14,40,60]],['⚡ Flash','ma',[3,10]],['🐉 Dragon','mom',[30]]];
const STY={brk:'突破',mom:'動能',ma:'均線',rsi:'RSI'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),ymd=t=>new Date(t).toISOString().slice(0,10);
async function getJ(u){for(let i=0;i<3;i++){try{const r=await fetch(u,{signal:AbortSignal.timeout(30000)});if(r.ok)return await r.json()}catch(e){}await sleep(3000*(i+1))}throw new Error('fetch failed '+u)}
// 資料：{dates:[...], O:{s:[..]}, C:{s:[..]}}（只含已收盤日）
async function load(){const m={};
  if(MK==='us'){for(const s of POOL){const j=JSON.parse(fs.readFileSync(`market/data/us/${s}.json`,'utf8'));m[s]=new Map(j.bars.map(b=>[b[0],{o:+b[1],c:+b[4]}]))}}
  else{for(const s of POOL){const q=`/api/v3/klines?symbol=${s}USDT&interval=1d&limit=400`;let j;try{j=await getJ('https://data-api.binance.vision'+q)}catch(e){j=await getJ('https://api.binance.com'+q)}const now=Date.now();m[s]=new Map(j.filter(x=>x[6]<now).map(x=>[ymd(x[0]),{o:+x[1],c:+x[4]}]));await sleep(200)}}
  const dates=[...m[POOL[0]].keys()].sort(),O={},C={};for(const s of POOL){O[s]=dates.map(d=>(m[s].get(d)||{}).o??NaN);C[s]=dates.map(d=>(m[s].get(d)||{}).c??NaN)}
  return{dates,O,C}}
const ok=v=>v===v&&v>0;
const sigCache={};function sg(D,ti,s){const k=ti+s;if(sigCache[k])return sigCache[k];const c=D.C[s],ix=[],cv=[];c.forEach((v,i)=>{if(ok(v)){ix.push(i);cv.push(v)}});const [,kind,a]=TR[ti],s0=sig(cv,kind,a),o=new Array(c.length).fill(0);ix.forEach((i,j)=>o[i]=s0[j]);return sigCache[k]=o}
function wk(D,ti,s,i){const c=D.C[s],g=sg(D,ti,s);let e=1;for(let j=i-WK+1;j<=i;j++)if(j>0&&g[j-1]&&ok(c[j])&&ok(c[j-1]))e*=c[j]/c[j-1];return e-1}
const newAcc=(n,ti)=>({id:'T'+ti,name:n,style:STY[TR[ti][1]]+' '+TR[ti][2].join('/'),cash:INIT,pos:{},pend:null,n:0,equity:[],trades:[],last:{}});
function sell(a,s,px,d,why){const p=a.pos[s],v=p.sh*px*(1-FEE),pnl=v/p.cost-1;a.cash+=v;a.trades.push({date:d,side:'SELL',sym:s,px,sh:+p.sh.toFixed(8),pnl:+pnl.toFixed(4),why});delete a.pos[s]}
function buy(a,s,amt,px,d,why){amt=Math.min(amt,a.cash);if(!(amt>0))return;const sh=amt*(1-FEE)/px;a.cash-=amt;a.pos[s]={sh,cost:amt,date:d};a.trades.push({date:d,side:'BUY',sym:s,px,sh:+sh.toFixed(8),why})}
const eqAt=(a,D,i,f)=>{let E=a.cash;for(const s in a.pos){const v=f==='o'?D.O[s][i]:D.C[s][i];E+=a.pos[s].sh*(ok(v)?v:a.last[s]||0)}return E};
let SPY=null;function spyAt(d){if(!SPY){const j=JSON.parse(fs.readFileSync('market/data/us/SPY.json','utf8'));SPY=j.bars.map(b=>[b[0],+b[4]]).sort((a,b)=>a[0]<b[0]?-1:1)}const c=SPY.filter(x=>x[0]<=d).map(x=>x[1]);return marketOn(c,c.length-1)}
function step(S,D,i){const d=D.dates[i];
  if(!S.accs)S.accs=TR.map(([n],ti)=>newAcc(n,ti));
  S.accs.forEach((a,ti)=>{
    if(a.id===AY_ID){if((a.lastDate||'')>=d)return;
      if(a.pend){execAY(a,D,i,a.pend,{pxO:s=>ok(D.O[s][i])?D.O[s][i]:0,open:s=>ok(D.O[s][i])?D.O[s][i]:0,eqO:()=>eqAt(a,D,i,'o'),sell:(s,px,why)=>sell(a,s,px,d,why),buy:(s,amt,px,why)=>buy(a,s,amt,px,d,why)});a.pend=null}
      for(const s in a.pos)if(ok(D.C[s][i]))a.last[s]=D.C[s][i];
      a.equity.push([d,+eqAt(a,D,i,'c').toFixed(2)]);
      const mOK=MK==='us'?spyAt(d):marketOn(D.C.BTC,i);
      const o=decideAY(a,D,i,POOL,mOK);if(o)a.pend=o;a.n++;a.lastDate=d;return}if((a.lastDate||'')>=d)return;
    if(a.pend){const E=eqAt(a,D,i,'o');for(const s of a.pend.sell)if(a.pos[s]&&ok(D.O[s][i]))sell(a,s,D.O[s][i],d,'signal');
      for(const s of a.pend.buy)if(!a.pos[s]&&ok(D.O[s][i]))buy(a,s,Math.min(E*.2,a.cash),D.O[s][i],d,'signal');a.pend=null}
    for(const s in a.pos)if(ok(D.C[s][i]))a.last[s]=D.C[s][i];
    a.equity.push([d,+eqAt(a,D,i,'c').toFixed(2)]);
    const held=Object.keys(a.pos),sellL=held.filter(s=>!sg(D,ti,s)[i]),keep=held.length-sellL.length;
    const cand=POOL.filter(s=>!a.pos[s]&&ok(D.C[s][i])&&sg(D,ti,s)[i]).map(s=>[s,wk(D,ti,s,i)]).sort((x,y)=>y[1]-x[1]).slice(0,Math.max(0,5-keep)).map(x=>x[0]);
    if(sellL.length||cand.length)a.pend={sell:sellL,buy:cand};
    a.n++;a.lastDate=d});
  S.lastDate=d}
function summary(a){const e=a.equity.map(x=>x[1]);let pk=e[0]||INIT,dd=0;for(const v of e){pk=Math.max(pk,v);dd=Math.min(dd,v/pk-1)}const cl=a.trades.filter(t=>t.side==='SELL');
  return{ret:e.length?e.at(-1)/INIT-1:0,mdd:dd,win:cl.length?cl.filter(t=>t.pnl>0).length/cl.length:null,closed:cl.length,start:a.equity[0]&&a.equity[0][0]}}
const D=await load(),S=fs.existsSync(FILE)?JSON.parse(fs.readFileSync(FILE,'utf8')):{};
const today=D.dates.at(-1);if(today<START){console.log(MK,'尚未開始',START,'最新資料',today);process.exit(0)}
if(S.lastDate&&today<=S.lastDate){console.log(MK,'已處理',today,'略過');process.exit(0)}
if(!S.start)S.start=START;
if(S.accs&&!S.accs.some(a=>a.id===AY_ID))S.accs.push(newAY(MK,S.lastDate)); // 🎨 阿藝：加入時全現金、記在上次處理日，從下一個資料日收盤開始決策
for(let i=0;i<D.dates.length;i++){const d=D.dates[i];if(d<START||(S.lastDate&&d<=S.lastDate))continue;step(S,D,i)}
S.mk=MK;S.pool=POOL;S.updated=new Date().toISOString();S.rule={fee:'買賣各 0.1%',fill:'收盤決策、隔日開盤成交',note:'10 位交易員各自獨立，無大盤濾網、無停損；最多 5 檔、每檔約 20%'};
S.board=S.accs.map(a=>({id:a.id,name:a.name,style:a.style,...summary(a),cash:+a.cash.toFixed(2),pos:Object.entries(a.pos).map(([s,p])=>({sym:s,sh:+p.sh.toFixed(8)})),pend:!!a.pend}));
fs.writeFileSync(FILE,JSON.stringify(S));console.log(MK,'arena',today,S.board.map(b=>b.id+':'+(b.ret*100).toFixed(2)+'%').join(' '));
