(()=>{const C=window.WH_CLOUD||{};const on=!!(C.url&&C.anon);const LK="wuji-wh-v1",RK="wuji-wh-rev",DK="wuji-wh-dirty";
const CONF="資料已經有人改過，請先重新載入再登記";
let rev=+(localStorage.getItem(RK)??-1),busy=0,t=null,dirty=+(localStorage.getItem(DK)||0),conflict=0,ready=0;const tst=m=>{try{toast(m)}catch(e){}};
const setRev=r=>{rev=+r;localStorage.setItem(RK,String(rev))},setDirty=d=>{dirty=d?1:0;localStorage.setItem(DK,String(dirty))};
const rpc=(f,b)=>fetch(C.url+"/rest/v1/rpc/"+f,{method:"POST",headers:{apikey:C.anon,Authorization:"Bearer "+C.anon,"Content-Type":"application/json"},body:JSON.stringify((({p_u,...r})=>p_u===undefined?r:{u:p_u,...r})(b))}).then(async r=>{const j=await r.json().catch(()=>null);if(!r.ok)throw new Error((j&&j.message)||r.status);return j});
const cred=()=>JSON.parse(sessionStorage.getItem("whC")||"null");
function banner(txt,c,reload){let b=document.getElementById("cloudBar");if(!b){b=document.createElement("div");b.id="cloudBar";b.style.cssText="position:fixed;top:0;left:0;right:0;z-index:2147483000;padding-top:env(safe-area-inset-top);font-size:12px;text-align:center;padding:2px 6px;color:#fff";document.body.appendChild(b)}b.textContent=txt;b.style.background=c;b.style.fontSize=reload?"14px":"12px";if(reload){const k=document.createElement("button");k.textContent="重新載入";k.id="cloudReload";k.style.cssText="margin-left:8px;padding:6px 12px;border-radius:8px;border:0;font-weight:700;font-size:14px";k.onclick=()=>WHC.reload();b.appendChild(k)}}
function keepCopy(){try{localStorage.setItem("wuji-wh-conflict-"+Date.now(),JSON.stringify(S))}catch(e){}}
function showConflict(){conflict=1;keepCopy();banner("⚠️ "+CONF,"#b45309",1);tst(CONF)}
const offline=()=>banner("📴 離線中：登記先存在本機，連線後自動同步（同步前會先檢查版本）","#455a64");
async function pull(force){const c=cred();if(!on||!c||busy||t)return;if(dirty){if(conflict)return;return push()}if(!navigator.onLine)return offline();
 try{const r=await rpc("wh_rev",c);if(!force&&r==rev){ready=1;return}
 const g=await rpc("wh_get",c);if(dirty)return;if(g.empty){if(c.p_u&&S.users?.[c.p_u]?.role=="admin")push();return}
 ready=1;setRev(g.rev);const keep=S;S=g.data;localStorage.setItem(LK,JSON.stringify(S));banner("☁️ 已同步","#2e7d32");if(JSON.stringify(keep)!==JSON.stringify(S))try{render()}catch(e){}}
 catch(e){banner("⚠️ 雲端連線失敗："+e.message,"#c62828");if(e.message=="auth")tst("雲端驗證失敗，請重新登入")}}
async function push(){t=null;const c=cred();if(!on||!c||busy||conflict)return;const r=S.users?.[c.p_u]?.role;if(r=="viewer"){setDirty(0);return}if(!navigator.onLine)return offline();busy=1;
 try{const cur=await rpc("wh_rev",c);if(cur!==0&&cur!=rev){busy=0;return showConflict()}
  S.ver=(+cur||0)+1;const nr=await rpc("wh_put",{...c,d:S});ready=1;setRev(nr);setDirty(0);localStorage.setItem(LK,JSON.stringify(S));banner("☁️ 已同步","#2e7d32");
  if(S.users?.[c.p_u]&&S.users[c.p_u].h!==c.ph){c.ph=S.users[c.p_u].h;sessionStorage.setItem("whC",JSON.stringify(c))}}
 catch(e){const m=e.message=="users-admin-only"?"帳號設定只有管理員能改":e.message=="auth"?"雲端驗證失敗，請重新登入":e.message;banner("⚠️ 同步失敗（資料保留在本機，會自動重試）："+m,"#c62828");tst("⚠️ 雲端儲存失敗："+m)}busy=0}
window.WHC={on,async login(u,ph){const c={p_u:u,ph};const g=await rpc("wh_get",c);sessionStorage.setItem("whC",JSON.stringify(c));if(g.empty){if(S.users?.[u]?.role=="admin")await push();return}
  if(dirty&&rev==g.rev){banner("☁️ 本機有未同步的登記，同步中…","#2e7d32");push();return}
  if(dirty){keepCopy();setDirty(0);tst("雲端已被別人改過，本機未同步的登記已另存，先載入最新資料")}
  ready=1;setRev(g.rev);S=g.data;localStorage.setItem(LK,JSON.stringify(S));banner("☁️ 雲端同步中","#2e7d32")},
 save(){try{window.v2OnSave&&v2OnSave()}catch(e){console.warn(e)}if(!on)return;if(!ready&&!dirty)return;setDirty(1);clearTimeout(t);t=setTimeout(push,200)},
 async reload(){conflict=0;setDirty(0);clearTimeout(t);t=null;await pull(true);try{closeM()}catch(e){}},
 pull,push,get dirty(){return dirty},get conflict(){return conflict},get rev(){return rev}};
addEventListener("online",()=>{if(on)push()});addEventListener("offline",()=>{if(on)offline()});
addEventListener("load",()=>{if(!on)banner("尚未接雲端（資料只存在本機）","#757575");else{pull(true);setInterval(pull,4000)}});
})();
