// 🎨 阿藝：第 11 個模擬帳戶（id 'AY'）。2026-12-30 依 10 位機器人交易損益分析設計，只往前模擬，不回寫歷史。
// 規則（三個市場同一套；收盤決策、隔日開盤成交；費用、標的池與其他機器人相同）：
//  1. 大盤濾網：基準（台股加權指數／美股 SPY／虛擬幣 BTC）收盤 > 自身 60 日均線，才開新倉；在 60 日線下時不買新倉，已持有的照出場規則處理。
//  2. 個股趨勢：收盤 > 60 日均線，且 20 日均線 > 60 日均線；連續 2 個交易日成立才列入候選。
//  3. 最多 5 檔、每檔約當時資產 20%（不超過現金）；候選依 60 日漲幅由高到低。
//  4. 停損：收盤價 ≤ 買進成交價 × 0.92 → 隔日開盤賣出（不受最短持有限制）。
//  5. 趨勢出場：買進成交日起算滿 5 個交易日後，連續 2 日收盤 < 20 日均線 → 隔日開盤賣出。
//  6. 賣出後 5 個交易日內不再買回同一檔。
export const AY_ID='AY', AY_NAME='🎨 阿藝';
export const AY_STYLE='大盤60日線濾網＋個股中期趨勢（連續2日確認）＋8%停損＋滿5日才看趨勢出場；12/30 起加入';
export const P={mktMA:60,fast:20,slow:60,confirm:2,maxN:5,slot:.2,stop:.08,minHold:5,cooldown:5,mom:60};
const ok=v=>v===v&&v!=null&&v>0;
// 由索引 j 往前找第 k 個有效值的索引（k=0 為 j 本身或之前最近的有效值）
function validBack(c,j,k){let n=-1;for(;j>=0;j--){if(ok(c[j])){n++;if(n===k)return j}}return -1}
function sma(c,j,n){if(j<0)return NaN;let s=0,cnt=0;for(let k=j;k>=0&&cnt<n;k--){if(!ok(c[k]))continue;s+=c[k];cnt++}return cnt===n?s/n:NaN}
function idxOfDate(dates,d){let k=-1;for(let j=0;j<dates.length;j++){if(dates[j]<=d)k=j;else break}return k}
export function marketOn(idx,i){const m=sma(idx,i,P.mktMA);return ok(idx[i])&&m===m&&idx[i]>m}
function trendOK(c,j){const m20=sma(c,j,P.fast),m60=sma(c,j,P.slow);return j>=0&&ok(c[j])&&m20===m20&&m60===m60&&c[j]>m60&&m20>m60}
function confirmed(c,i){for(let k=0;k<P.confirm;k++){if(!trendOK(c,validBack(c,i,k)))return false}return true}
function belowFast2(c,i){for(let k=0;k<2;k++){const j=validBack(c,i,k);if(j<0)return false;const m=sma(c,j,P.fast);if(!(m===m&&c[j]<m))return false}return true}
// acc：帳戶；D：{dates,C,bad?}（C 為訊號用價格，台股為還原價）；i：今天索引；codes：可買標的；mktOK：大盤濾網
export function decideAY(acc,D,i,codes,mktOK){
  acc.ay=acc.ay||{cool:{}};const cool=acc.ay.cool;
  const sell=[],why={};
  for(const s of Object.keys(acc.pos)){const p=acc.pos[s],c=D.C[s];if(!c||!ok(c[i]))continue;
    const ep=p.ep||p.cost/p.sh;const held=i-idxOfDate(D.dates,p.date);
    if(c[i]<=ep*(1-P.stop)){sell.push(s);why[s]='ay_stop';continue}
    if(held>=P.minHold&&belowFast2(c,i)){sell.push(s);why[s]='ay_trend'}}
  for(const s of sell)cool[s]=i;
  const heldAfter=Object.keys(acc.pos).filter(s=>!sell.includes(s)).length;
  let buy=[];
  if(mktOK){
    buy=codes.filter(s=>D.C[s]&&!acc.pos[s]&&!(D.bad&&D.bad[s])&&!(cool[s]!=null&&i-cool[s]<P.cooldown)&&confirmed(D.C[s],i))
      .map(s=>{const j=validBack(D.C[s],i,P.mom);return [s,j>=0?D.C[s][i]/D.C[s][j]-1:-Infinity]}).filter(x=>x[1]>-Infinity)
      .sort((a,b)=>b[1]-a[1]).slice(0,Math.max(0,P.maxN-heldAfter)).map(x=>x[0]);}
  return sell.length||buy.length?{sell,buy,why,ay:1}:null}
// 成交：部位大小與其他機器人相同（資產 20%）；賣出原因寫入交易紀錄；記錄買進成交價供停損用
export function execAY(acc,D,i,o,h){
  for(const s of o.sell){if(!acc.pos[s])continue;const px=h.pxO(s);if(px>0)h.sell(s,px,(o.why&&o.why[s])||'ay_trend')}
  const E=h.eqO();for(const s of o.buy){const px=h.open(s);if(px>0&&!acc.pos[s]){h.buy(s,Math.min(E*P.slot,acc.cash),px,'ay_entry');if(acc.pos[s])acc.pos[s].ep=px}}}
export function newAY(mk,lastDate){const a={id:AY_ID,name:AY_NAME,style:AY_STYLE,cash:100000,pos:{},pend:null,n:0,equity:lastDate?[[lastDate,100000]]:[],trades:[],last:{},ay:{cool:{},joined:lastDate||null}};
  if(mk==='tw')a.divs=[];if(lastDate)a.lastDate=lastDate;return a}
