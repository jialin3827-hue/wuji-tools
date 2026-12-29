(()=>{const C=window.WH_CLOUD||{};const on=!!(C.url&&C.anon);
/* 登出後不再把倉儲資料寫回本機：沒有雲端登入 token 時，略過資料快取的寫入（裝置登記 token 不受影響） */
const isCacheKey=k=>k=="wuji-wh-v1"||k=="wuji-wh-rev"||k=="wuji-wh-dirty"||String(k).startsWith("wuji-wh-conflict-");
const hasTok=()=>{try{const c=JSON.parse(sessionStorage.getItem("whC")||"null");return !!(c&&c.tok)}catch(e){return false}};
if(on){try{const P=Object.getPrototypeOf(localStorage),orig=P.setItem;P.setItem=function(k,v){if(this===localStorage&&isCacheKey(k)&&!hasTok())return;return orig.call(this,k,v)}}catch(e){}}
const clearCache=()=>{try{const ks=[];for(let i=0;i<localStorage.length;i++)ks.push(localStorage.key(i));ks.forEach(k=>{if(isCacheKey(k))localStorage.removeItem(k)})}catch(e){}};const LK="wuji-wh-v1",RK="wuji-wh-rev",DK="wuji-wh-dirty",DEV="wuji-wh-device";
const CONF="資料已經有人改過，請先重新載入再登記";
let rev=+(localStorage.getItem(RK)??-1),busy=0,t=null,dirty=+(localStorage.getItem(DK)||0),conflict=0,ready=0;const tst=m=>{try{toast(m)}catch(e){}};
const setRev=r=>{rev=+r;localStorage.setItem(RK,String(rev))},setDirty=d=>{dirty=d?1:0;localStorage.setItem(DK,String(dirty))};
const rpc=(f,b)=>fetch(C.url+"/rest/v1/rpc/"+f,{method:"POST",headers:{apikey:C.anon,Authorization:"Bearer "+C.anon,"Content-Type":"application/json"},body:JSON.stringify(b)}).then(async r=>{const j=await r.json().catch(()=>null);if(!r.ok)throw new Error((j&&j.message)||r.status);return j});
const cred=()=>JSON.parse(sessionStorage.getItem("whC")||"null");
const MSG={auth:"雲端驗證失敗，請重新登入",device:"這台裝置尚未登記，請向管理者索取裝置碼",frozen:"系統暫停使用中"};
function banner(txt,c,reload){let b=document.getElementById("cloudBar");if(!b){b=document.createElement("div");b.id="cloudBar";b.style.cssText="position:fixed;top:0;left:0;right:0;z-index:2147483000;padding-top:env(safe-area-inset-top);font-size:12px;text-align:center;padding:2px 6px;color:#fff;pointer-events:none";document.body.appendChild(b)}b.textContent=txt;b.style.background=c;if(reload){b.style.pointerEvents="auto";const k=document.createElement("button");k.textContent="重新載入";k.id="cloudReload";k.onclick=()=>WHC.reload();b.appendChild(k)}}
function keepCopy(){try{const{users,...d}=S;localStorage.setItem("wuji-wh-conflict-"+Date.now(),JSON.stringify(d))}catch(e){}}
function showConflict(){conflict=1;keepCopy();banner("⚠️ "+CONF,"#b45309",1);tst(CONF)}
function adopt(g){S=g.data;S.users={[g.user]:{role:g.role}};setRev(g.rev);ready=1;localStorage.setItem(LK,JSON.stringify(S))}
function kicked(){const pending=!!(dirty||conflict);sessionStorage.removeItem("whC");sessionStorage.removeItem("whS");if(!pending)clearCache();try{gate()}catch(e){}banner(pending?"⚠️ "+MSG.auth+"（有尚未同步的登記保留在本機，重新登入後會處理）":"⚠️ "+MSG.auth,"#c62828")}
async function pull(force){const c=cred();if(!on||!c||busy||t)return;if(dirty){if(conflict)return;return push()}
 try{const r=await rpc("wh_rev",{p_token:c.tok});if(!r.ok)return kicked();if(!force&&r.rev==rev){ready=1;return}
 const g=await rpc("wh_get",{p_token:c.tok});if(dirty)return;if(!g.ok)return kicked();adopt(g);banner("☁️ 已同步","#2e7d32");try{render()}catch(e){}}
 catch(e){banner("⚠️ 雲端連線失敗："+e.message,"#c62828")}}
async function push(){t=null;const c=cred();if(!on||!c||busy||conflict)return;if(c.role=="viewer"){setDirty(0);return}busy=1;
 try{const{users,...d}=S;d.ver=rev+1;const body={p_token:c.tok,p_data:d,p_base_rev:rev};let r=await rpc("wh_put",body);
  if(!r.ok&&r.error=="confirm"){const pw=prompt("大量刪除（品項 "+r.items+"、紀錄 "+r.logs+"）。確定要做，請再輸入管理員密碼：");
   const k=pw?await rpc("wh_confirm",{p_token:c.tok,p_pw:pw,p_payload_h:r.payload}):{ok:false};
   if(k.ok)r=await rpc("wh_put",{...body,p_confirm:k.confirm});else{busy=0;keepCopy();setDirty(0);tst("已取消，重新載入雲端資料");return pull(true)}}
  if(r.ok){setRev(r.rev);setDirty(0);localStorage.setItem(LK,JSON.stringify(S));banner("☁️ 已同步","#2e7d32")}
  else if(r.error=="conflict")showConflict();else if(r.error=="auth")kicked();
  else{keepCopy();setDirty(0);busy=0;tst("⚠️ 伺服器拒絕這次變更（"+r.why+"），已另存本機副本並還原");return pull(true)}}
 catch(e){banner("⚠️ 同步失敗（資料保留在本機，會自動重試）："+e.message,"#c62828")}busy=0}
window.WHC={on,async login(u,pw){const r=await rpc("wh_login",{p_u:u,p_pw:pw,p_device:localStorage.getItem(DEV)});if(!r.ok)throw new Error(r.error);
  const c={p_u:u,tok:r.token,role:r.role};sessionStorage.setItem("whC",JSON.stringify(c));const g=await rpc("wh_get",{p_token:c.tok});if(!g.ok)throw new Error(g.error);
  if(dirty&&rev==g.rev){S.users={[u]:{role:g.role}};ready=1;push();return g}
  if(dirty){keepCopy();setDirty(0);tst("雲端已被別人改過，本機未同步的登記已另存，先載入最新資料")}adopt(g);banner("☁️ 雲端同步中","#2e7d32");return g},
 async enroll(code){const r=await rpc("wh_enroll",{p_code:code});if(r.ok)localStorage.setItem(DEV,r.device);return r.ok},
 async verify(pw){const c=cred();return !!c&&(await rpc("wh_verify",{p_token:c.tok,p_pw:pw})).ok},
 async logout(){const c=cred();
  if(c&&(dirty||t)){clearTimeout(t);t=null;if(conflict)return{ok:false,msg:"有尚未處理的同步衝突，請先按「重新載入」處理後再登出"};
   if(navigator.onLine===false)return{ok:false,msg:"目前離線，還有尚未同步的登記。請連上網路、等畫面顯示「已同步」後再登出"};
   for(let i=0;i<50&&busy;i++)await new Promise(r=>setTimeout(r,100));
   try{await push()}catch(e){}
   if(dirty||conflict)return{ok:false,msg:conflict?"有尚未處理的同步衝突，請先按「重新載入」處理後再登出":"尚未同步的登記還沒送到雲端，請稍後再登出（資料仍保留在本機）"}}
  if(c)rpc("wh_logout",{p_token:c.tok}).catch(()=>{});
  sessionStorage.removeItem("whC");sessionStorage.removeItem("whS");clearCache();return{ok:true}},
 clearCache,msg:e=>MSG[e]||"雲端連線失敗",
 save(){try{window.v2OnSave&&v2OnSave()}catch(e){console.warn(e)}if(!on)return;if(!ready&&!dirty)return;setDirty(1);clearTimeout(t);t=setTimeout(push,200)},
 async reload(){conflict=0;setDirty(0);clearTimeout(t);t=null;await pull(true);try{closeM()}catch(e){}},
 pull,push,get dirty(){return dirty},get conflict(){return conflict},get rev(){return rev}};
addEventListener("online",()=>{if(on)push()});
const hasCopy=()=>{try{for(let i=0;i<localStorage.length;i++)if(String(localStorage.key(i)).startsWith("wuji-wh-conflict-"))return true}catch(e){}return false};
if(on&&!hasTok()&&!dirty&&!hasCopy())clearCache();
addEventListener("load",()=>{if(!on)banner("尚未接雲端（資料只存在本機）","#757575");else{pull(true);setInterval(pull,4000)}});
})();
