/* 花壇備品倉儲 v2 第一階段：狀態流轉表、角色權限、操作紀錄、更換登記、機台料性、防覆蓋 UI */
// ===== 1. 狀態流轉表（每 1 件的影響；inst=安裝中，由安裝/拆下紀錄推算；total=總庫存；scrap=累計報廢，不計入總庫存）=====
const FLOW={
"in|":{name:"進貨",qty:1,total:1},
"out|":{name:"倉庫轉現場（領用到現場）",qty:-1,floor:1},
"use|":{name:"現場耗用（新品用掉，不追蹤安裝）",floor:-1,total:-1},
"wuse|":{name:"倉內耗用",qty:-1,total:-1},
"ret|":{name:"退回倉庫",qty:1,floor:-1},
"pend|qty":{name:"轉待修（從倉庫）",qty:-1,pend:1},
"pend|floor":{name:"轉待修（從現場）",floor:-1,pend:1},
"pend|usedfloor":{name:"舊件轉待修（現場耗用換下，未計入庫存的舊件）",pend:1,total:1},
"pret|qty":{name:"待修退回倉庫",qty:1,pend:-1},
"pret|floor":{name:"待修退回現場",floor:1,pend:-1},
"rsend|qty":{name:"送修（從倉庫）",qty:-1,rep:1},
"rsend|floor":{name:"送修（從現場）",floor:-1,rep:1},
"rsend|pend":{name:"送修（從待修）",pend:-1,rep:1},
"rsend|usedfloor":{name:"舊件直接送修（現場耗用換下）",rep:1,total:1},
"rback|":{name:"回廠→倉庫",qty:1,rep:-1},
"scrap|qty":{name:"報廢（從倉庫）",qty:-1,scrap:1,total:-1},
"scrap|floor":{name:"報廢（從現場）",floor:-1,scrap:1,total:-1},
"scrap|pend":{name:"報廢（從待修）",pend:-1,scrap:1,total:-1},
"scrap|rep":{name:"報廢（從送修中）",rep:-1,scrap:1,total:-1},
"scrap|used":{name:"舊件報廢（更換登記，未登記安裝的舊件）",scrap:1},
"unscrap|qty":{name:"撤銷報廢（回倉庫）",qty:1,scrap:-1,total:1},
"unscrap|floor":{name:"撤銷報廢（回現場）",floor:1,scrap:-1,total:1},
"unscrap|pend":{name:"撤銷報廢（回待修）",pend:1,scrap:-1,total:1},
"unscrap|rep":{name:"撤銷報廢（回送修中）",rep:1,scrap:-1,total:1},
"unscrap|used":{name:"撤銷舊件報廢",scrap:-1},
"inst|qty":{name:"安裝到機台（從倉庫）",qty:-1,inst:1},
"inst|floor":{name:"安裝到機台（從現場）",floor:-1,inst:1},
"inst|backfill":{name:"補登安裝（原本就裝在機台上）",inst:1,total:1},
"uninst|qty":{name:"從機台拆下→倉庫",inst:-1,qty:1},
"uninst|pend":{name:"從機台拆下→待修",inst:-1,pend:1},
"uninst|rep":{name:"從機台拆下→送修",inst:-1,rep:1},
"uninst|scrap":{name:"從機台拆下→報廢",inst:-1,scrap:1,total:-1}};
const FLOW_DEF={pend:"qty",pret:"qty",rsend:"qty",scrap:"qty",unscrap:"qty",inst:"qty",uninst:"qty"};
const FLOW_COLS=[["qty","倉庫"],["floor","現場"],["inst","安裝中"],["pend","待修"],["rep","送修中"],["total","總庫存"]];
function flowKey(type,from){if(FLOW[type+"|"])return type+"|";const k=type+"|"+(from||"");return FLOW[k]?k:(FLOW_DEF[type]?type+"|"+FLOW_DEF[type]:null)}
function stockDelta(type,n,from){n=+n||0;const k=flowKey(type,from),f=k?FLOW[k]:{};return{qty:(f.qty||0)*n,floor:(f.floor||0)*n,rep:(f.rep||0)*n,pend:(f.pend||0)*n,scrap:(f.scrap||0)*n}}
const sgn=v=>v>0?"+"+v:v<0?"−"+(-v):"不變";
function flowTxt(type,from,n){const k=flowKey(type,from);if(!k)return"";const f=FLOW[k];return FLOW_COLS.map(([c,l])=>l+" "+sgn((f[c]||0)*n)).join("、")+((f.scrap||0)?"、累計報廢 "+sgn(f.scrap*n):"")}
window.V2={FLOW,flowKey,flowTxt};
// ===== 2. 角色權限 =====
const ROLEP={stock:["in","out","ret","pend","pret","rsend","rback","audit"],maint:["inst","uninst","use","swap","usepend","hist","pend"],viewer:[]};
function can(a){const r=me()?.role;return r=="admin"||(ROLEP[r]||[]).includes(a)}
V2.can=can;
const HIDE=[[/instForm\(|doInst\(/,"inst"],[/uninstForm\(|doUninst/,"uninst"],[/'use'\)/,"use"],[/'wuse'\)/,"wuse"],[/scrapForm\(|scrapPick\(|doScrap\(/,"scrap"],[/=>edit\(|=>del\(|unScrap\(/,"master"],[/useToPend\(/,"usepend"],[/hEdit\(|hDel\(/,"hist"],[/'in'\)/,"in"],[/'out'\)/,"out"],[/'ret'\)/,"ret"],[/pendForm\([^)]*'pend'\)/,"pend"],[/'pret'\)/,"pret"],[/'rsend'\)/,"rsend"],[/askRback\(/,"rback"],[/swapForm\(/,"swap"],[/mapPick\(|mapSaveName\(/,"master"]];
function permSweep(root){if(!me())return;(root||document).querySelectorAll("[onclick]").forEach(el=>{const oc=el.getAttribute("onclick")||"";for(const[re,a]of HIDE)if(re.test(oc)&&!can(a)){el.style.display="none";el.dataset.v2hide=a;break}})}
const ACTOF={instForm:"inst",doInst:"inst",uninstForm:"uninst",uninstBackfillForm:"uninst",doUninst:"uninst",doUninstBackfill:"uninst",scrapForm:"scrap",scrapPick:"scrap",doScrap:"scrap",edit:"master",saveEdit:"master",useToPend:"usepend",hEdit:"hist",hSave:"hist",hDel:"hist",askRback:"rback"};
for(const[fn,a]of Object.entries(ACTOF)){const o=window[fn];if(typeof o!="function")continue;window[fn]=function(...x){if(!can(a))return toast("你的角色沒有這個權限");return o.apply(this,x)}}
{const wrapT=(fn,ti)=>{const o=window[fn];window[fn]=function(...x){const t=x[ti]||(fn=="move"?"in":"");if(t&&!can(t))return toast("你的角色沒有這個權限");return o.apply(this,x)}};wrapT("move",1);wrapT("setT",0);wrapT("pendForm",1);wrapT("rep",1);wrapT("doPend",1);wrapT("doRep",1)}
{const o=window.doMove;window.doMove=function(){if(!can(window.mt))return toast("你的角色沒有這個權限");return o.apply(this,arguments)}}
for(const fn of["logEdit","logSave","logDel"]){const o=window[fn];window[fn]=function(lid,...x){const l=findLog(lid);if(!isAdmin()&&!(l&&l.who==me()?.u))return toast("只能修改自己登記的紀錄（改別人的要管理員）");return o.call(this,lid,...x)}}
// ===== 危險操作：管理員再輸入一次密碼 + 二次確認（原本的 confirm）=====
function dangerAuth(title,fn){if(!isAdmin())return toast("僅限管理員");openM(`<h3>⚠️ ${esc(title)}</h3><div class="lk">危險操作，請再輸入一次管理員密碼</div><input id=dzp type=password autocomplete=current-password lang=en><button class="btn dg" id=dzok>下一步</button><button class="btn" onclick="closeM()">取消</button>`);dzok.onclick=async()=>{const u=me().u;if((window.WHC&&WHC.on)?!(await WHC.verify(dzp.value)):(await h(u+":"+dzp.value))!==S.users?.[u]?.h){dzp.value="";return toast("密碼錯誤")}closeM();fn()}}
for(const[fn,t]of[["del","刪除品項"],["unScrap","撤銷報廢"],["delU","刪除帳號"]]){const o=window[fn];window[fn]=function(...x){if(!isAdmin())return toast("僅限管理員");dangerAuth(t,()=>o.apply(this,x))}}
// ===== 3. 操作紀錄 audit（只增不改不刪）=====
function audit(act,target,before,after,reason){S.audit=S.audit||[];S.audit.push({aid:"A"+Date.now()+Math.random().toString(36).slice(2,6),t:Date.now(),who:me()?.u||"",role:me()?.role||"",act,target,before:before??null,after:after??null,reason:reason||""})}
V2.audit=audit;
const snapIt=it=>it?{qty:it.qty||0,floor:it.floor||0,pend:it.pend||0,rep:it.rep||0,scrap:it.scrap||0}:null;
{const o=window.addLog;window.addLog=function(type,it,n,note,x={}){const r=o.apply(this,arguments);try{if(type=="edit")audit("主檔異動："+(note||""),label(it)+"（"+it.id+"）",null,null,"");else{const a=snapIt(find(it.id)||it),d=stockDelta(type,n,x.from),b={qty:a.qty-d.qty,floor:a.floor-d.floor,pend:a.pend-d.pend,rep:a.rep-d.rep,scrap:a.scrap-d.scrap};audit(logTypeTxt?((()=>{try{return logTypeTxt({type,from:x.from})}catch(e){return type}})()):type,label(it)+"（"+it.id+"）×"+n,b,a,x.reason||note||"");}save()}catch(e){console.warn(e)}return r}}
{const o=window.saveEdit;window.saveEdit=function(id){const b=id&&find(id)?JSON.parse(JSON.stringify(find(id))):null;const nI=S.items.length;const r=o.apply(this,arguments);try{const a=id?find(id):(S.items.length>nI?S.items[S.items.length-1]:null);if(a&&JSON.stringify(a)!==JSON.stringify(b)){audit(id?"修改品項":"新增品項",label(a)+"（"+a.id+"）",b,JSON.parse(JSON.stringify(a)));save()}}catch(e){}return r}}
for(const fn of["logSave","logDel"]){const o=window[fn];window[fn]=function(lid,...x){const l=findLog(lid),b=l?JSON.parse(JSON.stringify(l)):null;const r=o.call(this,lid,...x);try{const a=(S.log||[]).find(z=>z.lid==lid);if(JSON.stringify(a)!==JSON.stringify(b)){audit(fn=="logDel"?"刪除進出紀錄":"修改進出紀錄",(b&&b.label)||lid,b,a?JSON.parse(JSON.stringify(a)):null);save()}}catch(e){}return r}}
for(const fn of["hSave","hDel"]){const o=window[fn];window[fn]=function(hid,...x){const f=()=>JSON.stringify((S.hist||[]).find(z=>z.hid==hid)||null),b=f();const n0=(S.hist||[]).length;const r=o.call(this,hid,...x);try{if(f()!==b||(S.hist||[]).length!=n0){audit(fn=="hDel"?"刪除維修履歷":"儲存維修履歷",hid||"新履歷",JSON.parse(b),JSON.parse(f()));save()}}catch(e){}return r}}
{const o=window.doReset;window.doReset=async function(){const keep=S.audit||[],b={items:S.items.length,log:(S.log||[]).length,hist:(S.hist||[]).length};await o.apply(this,arguments);if(S.log&&S.log.length==0&&b.log>0){S.audit=keep;audit("重置為初始清單","全部",b,{items:S.items.length,log:0,hist:0});save()}}}
// 帳號／機台／料性的異動：存檔時比對快照（不記錄密碼雜湊）
let _snap=null,_snapRef=null;const snapOf=()=>JSON.stringify({u:Object.fromEntries(Object.entries(S.users||{}).map(([k,v])=>[k,{role:v.role,hh:(v.h||"").slice(-6)}])),m:S.machList||[],mm:S.machMeta||{},mt:S.matTab||[]});
window.v2OnSave=function(){const cur=snapOf();if(_snapRef!==S){_snapRef=S;_snap=cur;return}if(_snap&&cur!==_snap&&me()){const A=JSON.parse(_snap),B=JSON.parse(cur);
 const us=new Set([...Object.keys(A.u),...Object.keys(B.u)]);for(const u of us){const a=A.u[u],b=B.u[u];if(JSON.stringify(a)===JSON.stringify(b))continue;audit(!a?"新增帳號":!b?"刪除帳號":a.role!=b.role?"變更帳號角色":"變更密碼","帳號 "+u,a?{role:a.role}:null,b?{role:b.role}:null)}
 if(JSON.stringify(A.m)!==JSON.stringify(B.m)||JSON.stringify(A.mm)!==JSON.stringify(B.mm))audit("機台設定異動","機台",{machList:A.m,machMeta:A.mm},{machList:B.m,machMeta:B.mm});
 if(JSON.stringify(A.mt)!==JSON.stringify(B.mt))audit("料性對照表異動","料性表",A.mt,B.mt);
 localStorage.setItem("wuji-wh-v1",JSON.stringify(S))}_snap=snapOf()};
// ===== 4. 機台與料性 =====
MACH["切粒機"]=["A","B","C","D","E","F","G"].map(x=>x+" 號機");if(!MACH["押出機"].some(x=>/^7 /.test(x)))MACH["押出機"].push("7 號機（故障・倉儲）");
const M7="押出 7 號機（故障・倉儲）";
{const o=window.machKey;window.machKey=function(s){let t=String(s||"").trim();const z=t.replace(/\s+/g,"");if(/備用機/.test(z)&&(/60HP/i.test(z)||/押出/.test(z)||z=="備用機"||z=="押出備用機"))return"押出7號機";t=t.replace(/[（(][^）)]*[）)]\s*$/,"");return o(t)}}
{const o=window.machNames;window.machNames=function(cat){const base=ALLM(),r=[];for(const n of o(cat)){const c=base.find(b=>machKey(b)===machKey(n))||n;if(!r.some(x=>machKey(x)===machKey(c)))r.push(c)}return r}}
const MAT_SEED=[{name:"料性 A（75HP）",cat:"押出機",hp:"75",tpl:"主馬達,皮帶,220V 電控盤,押出機,水槽,吸濕鼓風機,切粒機,震動篩選台,吹料鼓風機"},{name:"料性 B（50HP）",cat:"押出機",hp:"50",tpl:"主馬達,皮帶,220V 電控盤,押出機,水槽,吸濕鼓風機,切粒機,震動篩選台,吹料鼓風機"},{name:"料性 C（60HP）",cat:"押出機",hp:"60",tpl:"主馬達,皮帶,220V 電控盤,押出機,水槽"},{name:"切粒標準",cat:"切粒機",hp:"",tpl:"條紋鋼輪,切粒滾刀,固定刀,橡膠滾輪,皮帶,塑膠齒輪,培林"}];
function v2mig(){let ch=0;if(!Array.isArray(S.audit)){S.audit=[];ch=1}if(!Array.isArray(S.matTab)){S.matTab=JSON.parse(JSON.stringify(MAT_SEED));ch=1}if(!S.machMeta||typeof S.machMeta!="object"){S.machMeta={};ch=1}
 for(const n of ALLM()){const k=machKey(n);if(S.machMeta[k])continue;const m=n.match(/押出 (\d)/);const hp=m?({1:"75",2:"75",3:"75",4:"75",5:"75",6:"50",7:"60"})[m[1]]:"";const mat=m?(hp=="75"?"料性 A（75HP）":hp=="50"?"料性 B（50HP）":"料性 C（60HP）"):"切粒標準";S.machMeta[k]={name:n,cat:machCatOf(n),mat,hp};ch=1}
 for(const n of(S.machList||[])){const k=machKey(n);if(!S.machMeta[k]){S.machMeta[k]={name:n,cat:machCatOf(n),mat:"",hp:""};ch=1}}
 if(S.schema!==2){S.schema=2;ch=1}return ch}
V2.mig=v2mig;
{const o=window.mig;window.mig=function(){o.apply(this,arguments);try{if(v2mig()&&me()&&unlocked())save()}catch(e){console.warn(e)}}}
const matOf=name=>(S.matTab||[]).find(m=>m.name==name);
function machHP(n){const x=(S.machMeta||{})[machKey(n)];return x?(x.hp||(matOf(x.mat)||{}).hp||""):""}
V2.machHP=machHP;
{const o=window.machSel;window.machSel=function(id,val,allowNew,empty,cat){let s=o.apply(this,arguments);if(allowNew){const i=s.lastIndexOf("</div>");s=s.slice(0,i)+`<label>類別 *</label><select id="${id}_cat">${["切粒機","押出機"].map(c=>`<option ${c==cat?"selected":""}>${c}</option>`).join("")}</select><label>料性 *（帶出馬達和設備模板）</label><select id="${id}_mat">${(S.matTab||[]).map(m=>`<option>${esc(m.name)}</option>`).join("")}</select>`+s.slice(i)}return s}}
{const o=window.resolveMach;window.resolveMach=function(id){const isNew=document.getElementById(id)?.value=="__new";const r=o.apply(this,arguments);if(r.ok&&isNew){const k=machKey(r.name);S.machMeta=S.machMeta||{};if(!S.machMeta[k]){const mt=document.getElementById(id+"_mat")?.value||"";S.machMeta[k]={name:r.name,cat:document.getElementById(id+"_cat")?.value||machCatOf(r.name),mat:mt,hp:(matOf(mt)||{}).hp||""}}}return r}}
function machAdmin(){const ad=isAdmin();const ms=machNames();openM(`<h3>🏭 機台與料性</h3>${ms.map(n=>{const x=(S.machMeta||{})[machKey(n)]||{};return`<div class="row"><div class="t"><b>${esc(n)}</b><div class="s">${esc(x.cat||machCatOf(n)||"")}・料性：${esc(x.mat||"未設定")}・主馬達：${machHP(n)?esc(machHP(n))+"HP":"未填"}</div></div>${ad?`<button class="pill" onclick="V2.machEdit('${escA(machKey(n))}')">編輯</button>`:""}</div>`}).join("")}
${ad?`<h3>＋ 新增機台</h3><label>類別 *</label><select id=nmc><option>切粒機</option><option>押出機</option></select><label>料性 *</label><select id=nmm onchange="V2.matHint()">${(S.matTab||[]).map(m=>`<option>${esc(m.name)}</option>`).join("")}</select><div id=nmh class="lk"></div><label>機台名稱 *</label><input id=nmn placeholder="例：押出 8 號機"><button class="btn ac" onclick="V2.machAdd()">新增機台</button>`:""}
<h3>料性對照表</h3>${(S.matTab||[]).map((m,i)=>`<div class="row"><div class="t"><b>${esc(m.name)}</b><div class="s">${esc(m.cat)}・主馬達 ${m.hp?esc(m.hp)+"HP":"—"}・設備：${esc(m.tpl)}</div></div>${ad?`<button class="pill" onclick="V2.matEdit(${i})">編輯</button>`:""}</div>`).join("")}${ad?`<button class="btn" onclick="V2.matEdit(-1)">＋ 新增料性</button>`:""}<button class="btn" onclick="closeM()">關閉</button>`);if(ad)V2.matHint()}
V2.matHint=()=>{const m=matOf(nmm.value);nmh.textContent=m?`會帶出：主馬達 ${m.hp?m.hp+"HP":"（未填）"}；設備模板：${m.tpl}`:""};
V2.machAdd=()=>{if(!isAdmin())return toast("僅限管理員");const n=nmn.value.trim();if(!n)return toast("請填機台名稱");if(machNames().some(x=>machSame(x,n)))return toast("機台已存在，不會重複建立");const m=matOf(nmm.value)||{};S.machList=S.machList||[];S.machList.push(n);S.machMeta[machKey(n)]={name:n,cat:nmc.value,mat:nmm.value,hp:m.hp||""};save();toast("已新增 "+n);machAdmin()};
V2.machEdit=k=>{const x=S.machMeta[k]||{name:k,cat:"",mat:"",hp:""};openM(`<h3>編輯機台：${esc(x.name)}</h3><label>料性</label><select id=emm>${["",...(S.matTab||[]).map(m=>m.name)].map(v=>`<option ${v==x.mat?"selected":""}>${esc(v)}</option>`).join("")}</select><label>主馬達 HP（空白＝依料性）</label><input id=ehp inputmode=numeric value="${esc(x.hp)}"><button class="btn ac" id=eok>儲存</button><button class="btn" onclick="V2.machAdmin()">返回</button>`);eok.onclick=()=>{S.machMeta[k]={...x,mat:emm.value,hp:ehp.value.trim()};save();toast("已儲存");machAdmin()}};
V2.matEdit=i=>{const m=i>=0?S.matTab[i]:{name:"",cat:"押出機",hp:"",tpl:""};openM(`<h3>${i>=0?"編輯":"新增"}料性</h3><label>料性名稱 *</label><input id=mtn value="${esc(m.name)}"><label>類別</label><select id=mtc>${["押出機","切粒機"].map(c=>`<option ${c==m.cat?"selected":""}>${c}</option>`).join("")}</select><label>主馬達 HP</label><input id=mth inputmode=numeric value="${esc(m.hp)}"><label>設備模板（逗號分隔）</label><textarea id=mtt rows=2>${esc(m.tpl)}</textarea><button class="btn ac" id=mtok>儲存</button><button class="btn" onclick="V2.machAdmin()">返回</button>`);mtok.onclick=()=>{const nm=mtn.value.trim();if(!nm)return toast("請填料性名稱");if(S.matTab.some((x,j)=>x.name==nm&&j!=i))return toast("名稱重複");const v={name:nm,cat:mtc.value,hp:mth.value.trim(),tpl:mtt.value.trim()};if(i>=0){const old=S.matTab[i].name;S.matTab[i]=v;for(const k in S.machMeta)if(S.machMeta[k].mat==old)S.machMeta[k].mat=nm}else S.matTab.push(v);save();toast("已儲存");machAdmin()}};
V2.machAdmin=machAdmin;
// ===== 5. 更換登記（一單到底）=====
function swapForm(){if(!can("swap"))return toast("你的角色沒有這個權限");openM(`<h3>🔁 更換登記</h3><div class="lk">裝上新品＋拆下舊件＋寫維修履歷，一次完成</div><label>機台 *</label>${machSel("swm","",0,"請選擇機台")}<label>大項目</label><select id=swc onchange="V2.swItems()"></select><label>裝上的新品 *</label><select id=swi></select><div class="two"><div><label>數量 *</label><input id=swn type=number inputmode=numeric min=1 value=1></div><div><label>新品來源 *</label><select id=sws><option value="qty">倉庫</option><option value="floor">現場</option></select></div></div><label>換下的舊件去向 *（三選一）</label><select id=swd onchange="swrx.style.display=this.value=='scrap'?'':'none'"><option value="">請選擇</option><option value="pend">轉待修</option><option value="rep">送修</option><option value="scrap">報廢（含丟棄）</option></select><div id=swrx style="display:none"><label>報廢原因 *</label><input id=swr placeholder="例：破損、燒毀、已丟棄"></div><div class="two"><div><label>日期 *</label><input id=swt type=date value="${today()}"></div><div><label>經手人 *</label><input id=sww placeholder="姓名"></div></div><label>備註</label><input id=swo><div id=swcf></div><button class="btn ac" id=swgo onclick="V2.swPreview()">下一步：確認</button>`);swm.onchange=()=>V2.swCats();V2.swCats()}
V2.swCats=()=>{const mc=machCatOf(swm.value||"");const prev=swc.value;const cats=mc?Object.keys(CATN).filter(c=>c===mc||CATN[c].includes(mc)||mc.includes(c)):[];swc.innerHTML=(cats.length?`<option value="">請選擇大項目</option>`+cats.map(c=>`<option value="${c}">${CATN[c]}</option>`).join(""):`<option value="">請先選機台</option>`);swc.value=cats.includes(prev)?prev:"";V2.swItems()};
V2.swItems=()=>{const prev=swi.value;if(!swc.value){swi.innerHTML=`<option value="">請先選大項目</option>`;return}const its=S.items.filter(i=>i.category==swc.value);swi.innerHTML=its.length?its.map(i=>`<option value="${esc(i.id)}">${esc(label(i))}（倉 ${i.qty}・場 ${i.floor||0}・裝 ${instSum(i.id)}）</option>`).join(""):`<option value="">這個大項目目前沒有品項</option>`;if(its.some(i=>i.id===prev))swi.value=prev};
function swRead(){const it=find(swi.value),n=parseInt(swn.value),mach=(swm.value||"").trim(),src=sws.value,dest=swd.value,reason=(window.swr&&swr.value||"").trim(),who=sww.value.trim(),date=swt.value,note=swo.value.trim();
 if(!mach)return{err:"請選機台"};if(!it)return{err:"請選新品"};if(!(n>0)||String(n)!==swn.value.trim())return{err:"數量請填正整數"};if(!dest)return{err:"請選舊件去向（必填）"};if(dest=="scrap"&&!reason)return{err:"報廢請填原因"};if(!who)return{err:"請填經手人"};if(!date)return{err:"請填日期"};
 const e=negMsg(it,previewStock(it,stockDelta("inst",n,src)));if(e)return{err:e};const tr=instOf(it.id).filter(x=>machSame(x.machine,mach));const have=tr.reduce((a,x)=>a+x.n,0);return{it,n,mach,src,dest,reason,who,date,note,tracked:have>=n?tr[0].machine:null}}
const DN={pend:"待修",rep:"送修中",scrap:"報廢（含丟棄）"};
function swOld(r){return r.tracked?["uninst",r.dest]:r.dest=="pend"?["pend","usedfloor"]:r.dest=="rep"?["rsend","usedfloor"]:["scrap","used"]}
V2.swPreview=()=>{const r=swRead();if(r.err)return toast(r.err);const[ot,of]=swOld(r);swcf.innerHTML=`<div class="card v2cf"><b>請確認</b><div>機台：${esc(r.mach)}</div><div>新品：${esc(label(r.it))} ×${r.n}，從<b>${r.src=="qty"?"倉庫":"現場"}</b>扣</div><div>舊件 ×${r.n} → <b>${DN[r.dest]}</b>${r.reason?"（"+esc(r.reason)+"）":""}${r.tracked?"":"（此機沒有登記安裝紀錄，舊件視為新加入）"}</div><div class="lk">新品：${flowTxt("inst",r.src,r.n)}<br>舊件：${flowTxt(ot,of,r.n)}</div><button class="btn ac" id=swok onclick="V2.swDo()">✅ 確認送出</button></div>`;swgo.style.display="none";V2._swTok=1;swok.scrollIntoView({block:"center"})};
V2.swDo=()=>{if(V2._swBusy||!V2._swTok)return;V2._swTok=0;const r=swRead();if(r.err)return toast(r.err);V2._swBusy=1;try{swok.disabled=true;const sid="SW"+Date.now(),it=r.it,n=r.n;
 applyDelta(it,stockDelta("inst",n,r.src));addLog("inst",it,n,"更換登記・新品"+(r.note?"・"+r.note:""),{date:r.date,from:r.src,machine:r.mach,taker:r.who,swap:sid});
 const[ot,of]=swOld(r);applyDelta(it,stockDelta(ot,n,of));addLog(ot,it,n,"更換登記・舊件"+(r.note?"・"+r.note:""),{date:r.date,from:of,machine:r.tracked||r.mach,taker:r.who,swap:sid,reason:r.reason,ref:sid});
 addHist({date:r.date,machine:r.mach,action:"拆換",id:it.id,label:label(it),n,rm:{pend:"待修",rep:"送修",scrap:"報廢（含丟棄）"}[r.dest],src:r.src=="qty"?"倉庫":"現場",rl:"",note:"更換登記・經手 "+r.who+(r.reason?"・原因："+r.reason:"")+(r.note?"・"+r.note:""),auto:1,swap:sid});
 audit("更換登記",label(it)+"（"+it.id+"）×"+n+" @"+r.mach,null,{src:r.src,dest:r.dest,reason:r.reason},r.reason);save();closeM();toast("已完成更換登記");render()}finally{V2._swBusy=0}};
V2.swapForm=swapForm;window.swapForm=swapForm;
// ===== 首頁大按鈕的挑選視窗 =====
V2.rsendPick=()=>{if(!can("rsend"))return toast("你的角色沒有這個權限");const its=S.items.filter(i=>(i.pend||0)>0),oth=S.items.filter(i=>!(i.pend>0)&&((i.qty||0)+(i.floor||0))>0);openM(`<h3>🛠 送修：選品項</h3><input placeholder="🔍 搜尋" oninput="V2.pf(this.value)"><div id=pkl>${its.length?`<div class="lk">待修中</div>`+its.map(i=>pk(i,"pend")).join(""):""}<div class="lk">倉庫／現場</div>${oth.map(i=>pk(i,"qty")).join("")}</div>`)};
const pk=(i,f)=>`<div class="row" data-k="${esc([i.id,i.name,i.spec].join(" ").toLowerCase())}" onclick="rep('${escA(i.id)}','rsend',null,'${escA(f)}')"><div class="t"><b>${esc(label(i))}</b><div class="s">倉 ${i.qty}・場 ${i.floor||0}・待修 ${i.pend||0}・送修中 ${i.rep||0}</div></div><div class="q">›</div></div>`;
V2.pf=v=>{v=v.trim().toLowerCase();document.querySelectorAll("#pkl .row").forEach(r=>r.style.display=!v||r.dataset.k.includes(v)?"":"none")};
V2.rbackPick=()=>{if(!can("rback"))return toast("你的角色沒有這個權限");const o=openRsend();openM(`<h3>📦 回廠：選送修單</h3>${o.map(repRow).join("")||S.items.filter(i=>i.rep>0).map(row).join("")||`<div class="lk">目前沒有送修中的品項</div>`}<button class="btn" onclick="closeM()">關閉</button>`)};
V2.auditView=()=>{if(!can("audit"))return toast("你的角色沒有這個權限");const a=(S.audit||[]).slice().reverse().slice(0,300);const j=v=>v==null?"—":esc(typeof v=="object"?Object.entries(v).map(([k,x])=>k+":"+(typeof x=="object"?JSON.stringify(x):x)).join("、"):String(v));openM(`<h3>📜 操作紀錄（不可修改、不可刪除）</h3><div class="lk">共 ${(S.audit||[]).length} 筆，顯示最新 ${a.length} 筆</div>${a.map(x=>`<div class="row" style="display:block"><b>${esc(x.act)}</b>・${esc(x.target)}<div class="s">${esc(x.who)}（${esc(RN[x.role]||x.role)}）・${esc(tw(x.t))}${x.reason?"・"+esc(x.reason):""}</div><div class="s">改前：${j(x.before)}<br>改後：${j(x.after)}</div></div>`).join("")||`<div class="lk">尚無紀錄</div>`}<button class="btn" onclick="closeM()">關閉</button>`)};
// ===== 確認卡（送出前一張）=====
let _cfOk=0;function showCf(html,go){document.getElementById("v2cf")?.remove();const d=document.createElement("div");d.id="v2cf";d.className="card v2cf";d.innerHTML=`<b>請確認</b>${html}<div class="two"><button class="btn" type="button" onclick="this.closest('.v2cf').remove()">返回修改</button><button class="btn ac" type="button" id="v2cfok">✅ 確認送出</button></div>`;(document.getElementById("sh")||document.body).appendChild(d);d.querySelector("#v2cfok").onclick=function(){this.disabled=true;go()};d.scrollIntoView({block:"center"})}
function cfWrap(fn,info){const o=window[fn];window[fn]=function(...a){if(_cfOk){_cfOk=0;return o.apply(this,a)}let x=null;try{x=info(...a)}catch(e){}if(!x)return o.apply(this,a);showCf(x,()=>{_cfOk=1;window[fn](...a)})}}
const qv=()=>{const e=document.querySelector("#sh input[type=number]");return e?e.value:"?"};
const cfHtml=(t,f,itl)=>{const n=parseInt(qv())||0;const k=flowKey(t,f);return`<div>${esc(k?FLOW[k].name:t)}：${esc(itl)} ×${n}</div><div class="lk">${flowTxt(t,f,n)}</div>`};
cfWrap("doMove",()=>{const o=mi.options[mi.selectedIndex];return cfHtml(mt,mt=="use"?"":"",o?o.text.replace(/（倉.*$/,""):"")});
cfWrap("doPend",(id,t)=>cfHtml(t,pf.value,label(find(id))));
cfWrap("doRep",(id,t)=>cfHtml(t,window.rf?rf.value:"",label(find(id))));
// M007：待修清單直接轉送修（開既有登記送修表單，來源預設待修，數量預設 1、上限為待修數；送出成功後回到待修清單）
let _pendSendId=null,_pendDoing=0;
V2.pendSend=id=>{if(!can("rsend"))return toast("你的角色沒有這個權限");_pendSendId=id;rep(id,"rsend","","pend");const it=find(id),e=document.getElementById("rn");if(e&&it){e.value=1;e.max=it.pend||1}};
{const o=window.doRep;window.doRep=function(id,t){const before=_pendSendId===id&&t==="rsend"&&find(id)?(find(id).pend||0):null;_pendDoing=1;const r=o.apply(this,arguments);_pendDoing=0;if(before!=null&&find(id)&&(find(id).pend||0)<before){_pendSendId=null;V2.statList("pend")}return r}}
{const o=window.closeM;window.closeM=function(){if(!_pendDoing)_pendSendId=null;return o.apply(this,arguments)}}
cfWrap("doScrap",id=>cfHtml("scrap",sf.value,label(find(id))));
cfWrap("doInst",id=>cfHtml("inst",ifr.value,label(find(id))));
cfWrap("doUninst",id=>cfHtml("uninst",uto.value,label(find(id))));
// ===== 加減按鈕、首頁大按鈕、權限隱藏 =====
function steppers(root){(root||document).querySelectorAll("input[type=number]:not([data-st])").forEach(inp=>{inp.dataset.st=1;const w=document.createElement("div");w.className="v2step";inp.parentNode.insertBefore(w,inp);const mk=(t,d)=>{const b=document.createElement("button");b.type="button";b.textContent=t;b.setAttribute("aria-label",d>0?"加一":"減一");b.onclick=()=>{const mn=inp.min!==""?+inp.min:0;inp.value=Math.max(mn,(parseInt(inp.value)||0)+d);inp.dispatchEvent(new Event("input",{bubbles:true}))};return b};w.appendChild(mk("−",-1));w.appendChild(inp);w.appendChild(mk("＋",1))})}
// ===== 外觀：Muse 風格（只改畫面；功能、權限、資料不動）=====
const THI={
 search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
 items:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
 total:'<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12l9 5 9-5"/><path d="M3 16l9 5 9-5"/>',
 low:'<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
 pend:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.1-2.1z"/>',
 rep:'<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
 in:'<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v6M9.5 14.5L12 17l2.5-2.5"/>',
 swap:'<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
 rsend:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.1-2.1z"/><path d="M15 15l6 6"/>',
 rback:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M12 18v-5M9.8 15.2L12 13l2.2 2.2"/>',
 home:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
 inv:'<path d="M4 6h16v4H4zM4 14h16v4H4z"/><path d="M8 8h.01M8 16h.01"/>',
 mach:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
 log:'<path d="M7 4h10v17H7z"/><path d="M9 9h6M9 13h6M9 17h4"/>',
 hist:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 scrap:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
 set:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>'};
const thsvg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${THI[k]||""}</svg>`;
// ===== 2026-12-11 首頁統計卡點擊查看品項（唯讀清單，沿用既有品項列與品項詳情） =====
let _stFrom=null;
function stRow(it,extra){const u=it.unit||"個";const low=TOT(it)<=it.safety;
 return `<div class="row stit${it.rep?" st-rep":it.pend?" st-pend":TOT(it)<=0?" st-out":low?" st-low":" st-ok"}" onclick="detail('${escA(it.id)}')" role="button"><div class="t"><b>${esc(label(it))} ${it.pend?badgePend():""}${it.rep?badgeRep(oldestRepDate(it.id)):""}${instSum(it.id)?badgeInst():""}</b><div class="s">${esc(it.id)}・${esc(CATN[it.category]||it.category)}${it.location?"・📍"+esc(it.location):""}</div>${extra||""}<div class="stq"><span>倉 <b>${it.qty||0}</b></span><span>場 <b>${it.floor||0}</b></span><span>裝 <b>${instSum(it.id)}</b></span><span>待 <b>${it.pend||0}</b></span><span>修 <b>${it.rep||0}</b></span></div></div><div class="q ${low?"low":""}">${TOT(it)}<span class="s"> ${esc(u)}</span></div></div>`}
function stRepRows(){const ors=openRsend();const u=id=>(find(id)&&find(id).unit)||"個";
 const noOrder=i=>stRow(i,`<div class="s">送修中 ${i.rep} ${esc(i.unit||"個")}・無送修單明細</div>`);
 if(ors.length){const seen=new Set(ors.map(e=>e.id));const rest=S.items.filter(i=>(i.rep||0)>0&&!seen.has(i.id));
  return ors.map(e=>`<div class="row stit st-rep" onclick="detail('${escA(e.id)}')" role="button"><div class="t"><b>${esc(e.label)} ${badgeRep(e.date)}</b><div class="s">${e.left===e.n?`${e.left} ${esc(u(e.id))}在外送修`:`還有 ${e.left} ${esc(u(e.id))}在外送修（共送 ${e.n} ${esc(u(e.id))}）`}・📅 ${esc(e.date||"日期未填")}${e.vendor?"・廠商："+esc(e.vendor):"・廠商未指定"}${e.machine?"・機台："+esc(e.machine):""}</div></div></div>`).join("")+rest.map(noOrder).join("")}
 return S.items.filter(i=>(i.rep||0)>0).map(noOrder).join("")}
V2.statList=k=>{if(!me())return;_stFrom=k;
 const sum=f=>S.items.reduce((a,i)=>a+(+f(i)||0),0);
 const head=(t,sub)=>`<div class="sthd"><h3>${t}</h3><button class="pill" type="button" onclick="V2.statClose()">✕ 關閉</button></div><div class="stsum">${sub}</div>`;
 const empty=t=>`<div class="stempty">${t}</div>`;
 let h="";
 if(k=="all"){h=head(`📦 全部品項（${S.items.length} 項）`,"點品項可看詳情")+([...S.items].sort((a,b)=>String(a.id).localeCompare(String(b.id))).map(i=>stRow(i)).join("")||empty("目前沒有品項"))}
 else if(k=="total"){const its=[...S.items].sort((a,b)=>TOT(b)-TOT(a)||String(a.id).localeCompare(String(b.id)));
  h=head(`📊 總庫存（${sum(i=>TOT(i))} 件・${S.items.length} 項）`,`倉 ${sum(i=>i.qty)}・場 ${sum(i=>i.floor)}・裝 ${sum(i=>instSum(i.id))}・待 ${sum(i=>i.pend)}・修 ${sum(i=>i.rep)}`)+(its.map(i=>stRow(i)).join("")||empty("目前沒有品項"))}
 else if(k=="low"){h=head("🛒 低庫存（0 項）","總庫存已達或低於最低庫存的品項")+empty("✅ 目前沒有低庫存的品項")}
 else if(k=="pend"){const its=S.items.filter(i=>(i.pend||0)>0);
  h=head(`⏳ 待修（${sum(i=>i.pend)} 件・${its.length} 項）`,"已拆下、等待送修的備品")+(its.map(i=>stRow(i,`<div class="s">有 ${i.pend} ${esc(i.unit||"個")}待修</div>${can("rsend")?`<button type="button" class="pill b-rs" style="background:linear-gradient(145deg,#60A5FA 0%,#2563EB 55%,#1E3A8A 100%);color:#fff;border:none;margin-top:6px;padding:6px 16px" onclick="event.stopPropagation();V2.pendSend('${escA(i.id)}')">送修</button>`:""}`)).join("")||empty("目前沒有待修品項"))}
 else if(k=="rep"){const n=sum(i=>i.rep);const ors=openRsend();
  h=head(`🛠 送修中（${n} 件${ors.length?`・${ors.length} 筆未回`:""}）`,"外送到廠商維修、尚未回廠的備品")+(n||ors.length?stRepRows()||empty("目前沒有送修中品項"):empty("目前沒有送修中品項"))}
 else return;
 openM(`<div class="stlist" data-k="${k}">${h}</div>`)};
// 低庫存（需要採購）彈窗：品項可點進詳情，詳情可返回
new MutationObserver(()=>{const bp=document.getElementById("buypop");if(!bp||bp.dataset.st)return;bp.dataset.st=1;
 const low=S.items.filter(i=>TOT(i)<=i.safety);bp.querySelectorAll(".buypop-item").forEach((el,i)=>{const it=low[i];if(!it)return;el.style.cursor="pointer";el.setAttribute("role","button");
  el.onclick=()=>{bp.remove();_stFrom="buylow";detail(it.id)}})}).observe(document.body,{childList:true});
V2.statClose=()=>{_stFrom=null;closeM()};
{const o=window.detail;window.detail=function(id){const from=_stFrom;o.apply(this,arguments);if(!from)return;
 try{const s=document.getElementById("sh");const bar=document.createElement("div");bar.className="stback";
  bar.innerHTML=`<button class="pill" type="button" onclick="${from=="buylow"?"V2.statClose();buyPop()":`V2.statList('${from}')`}">‹ 返回清單</button><button class="pill" type="button" onclick="V2.statClose()">✕ 關閉</button>`;
  s.prepend(bar);s.querySelectorAll("button").forEach(b=>{if(b.closest(".stback"))return;const oc=(b.getAttribute("onclick")||"").trim();if(/^(need|needA)\(/.test(oc)&&!b.dataset.scraptop)b.style.display="none"});
 }catch(e){}}}
{const o=window.closeM;window.closeM=function(){_stFrom=null;return o.apply(this,arguments)}}
function thHeader(){const hd=document.querySelector("header");if(!hd||hd.dataset.th)return;hd.dataset.th=1;
 const lb=document.getElementById("lockBtn");
 hd.innerHTML=`<div class="thbar"><button type="button" class="thic" id="thSearch" aria-label="搜尋庫存">${thsvg("search")}</button><div class="thtt"><span class="logo">花壇備品倉儲</span><div class="thsub" id="thSub">即時儀表板</div></div><div class="thright"><button type="button" class="thic" id="thGear" aria-label="設定">${thsvg("gear")}</button></div><div class="thlo"></div></div>`;
 if(lb)hd.querySelector(".thlo").appendChild(lb);
 hd.querySelector("#thSearch").onclick=()=>{if(!me())return;tab="inv";render();setTimeout(()=>{const i=document.querySelector('#m input[placeholder^="🔍"]');if(i)i.focus()},50)};
 hd.querySelector("#thGear").onclick=()=>{if(!me())return;if(isAdmin()){tab="set";render()}else toast("設定僅限管理員")}}
function thSub(){const e=document.getElementById("thSub");if(!e)return;let t=0;try{(S.log||[]).forEach(l=>{if(l&&l.t>t)t=l.t});(S.audit||[]).forEach(a=>{if(a&&a.t>t)t=a.t})}catch(x){}
 let s="即時儀表板";if(t){const d=new Date(t),z=n=>String(n).padStart(2,"0");s+=`｜更新 ${d.getMonth()+1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}`}e.textContent=s;
 const g=document.getElementById("thGear");if(g)g.style.visibility=me()&&!isAdmin()?"hidden":""}
function thNav(){document.querySelectorAll("nav button[data-t]").forEach(b=>{if(b.querySelector(".ni"))return;const i=document.createElement("span");i.className="ni";i.innerHTML=thsvg(b.dataset.t);b.prepend(i)})}
function thStats(){if(tab!="home"||!me())return;const c=m.querySelector(".cards");if(!c||c.dataset.th)return;c.dataset.th=1;c.classList.add("thst");
 const sum=f=>S.items.reduce((a,i)=>a+(+f(i)||0),0),low=S.items.filter(i=>TOT(i)<=i.safety).length;
 const brk=`倉 ${sum(i=>i.qty)}・場 ${sum(i=>i.floor)}<br>裝 ${sum(i=>instSum(i.id))}・待 ${sum(i=>i.pend)}・修 ${sum(i=>i.rep)}`;
 const C=(cls,ic,l,n,u,x,oc)=>`<div class="card thc ${cls}"${oc?` onclick="${oc}" role="button"`:""}><span class="thi">${thsvg(ic)}</span><div class="thl">${l}</div><div class="thn">${n}</div><div class="thu">${u}</div>${x||""}</div>`;
 m.prepend(c);c.innerHTML=C("c-g","items","品項數",S.items.length,"項")+C("c-o","total","總庫存",sum(i=>TOT(i)),"件",`<div class="ths">${brk}</div>`)+C("c-r","low","低庫存",low,"需補貨","",low?"buyPop()":"V2.statList('low')")+C("c-b","pend","待修",sum(i=>i.pend),"件")+C("c-p","rep","送修中",sum(i=>i.rep),"件");
 [...c.querySelectorAll(".thc")].forEach((e,i)=>{const k=["all","total","low","pend","rep"][i];if(k=="low"&&low)return;e.setAttribute("onclick",`V2.statList('${k}')`);e.setAttribute("role","button");e.setAttribute("tabindex","0");e.onkeydown=ev=>{if(ev.key=="Enter"||ev.key==" "){ev.preventDefault();V2.statList(k)}}})}
function bigBtns(){if(tab!="home"||!me())return;const B=[["in","in","進貨","入庫/收貨","move(null,'in')","b-in"],["swap","swap","更換","零部件更換","V2.swapForm()","b-sw"],["rsend","rsend","送修","外送維修","V2.rsendPick()","b-rs"],["rback","rback","回廠","回廠檢修","V2.rbackPick()","b-rb"]].filter(b=>can(b[0]));
 const X=[["out","🚚 倉庫轉現場","move(null,'out')"]].filter(b=>can(b[0]));if(can("audit"))X.push(["audit","📜 操作紀錄","V2.auditView()"]);
 if(B.length){const h=document.createElement("div");h.className="v2qh";h.textContent="快速操作";const d=document.createElement("div");d.className="v2big";d.innerHTML=B.map(b=>`<button class="${b[5]}" onclick="${b[4]}"><span class="qi">${thsvg(b[1])}</span><span class="qt"><b>${b[2]}</b><small>${b[3]}</small></span></button>`).join("");m.prepend(d);m.prepend(h)}
 if(X.length){const x=document.createElement("div");x.className="v2xtra";x.innerHTML=X.map(b=>`<button onclick="${b[2]}">${b[1]}</button>`).join("");const g=m.querySelector(".v2big");if(g)g.after(x);else m.prepend(x)}}
{const o=window.render;window.render=function(){o.apply(this,arguments);try{thHeader();thNav();thSub();bigBtns();thStats();if(tab=="mach"){const b=document.createElement("button");b.className="btn";b.textContent="🏭 機台與料性（新增機台／料性對照表）";b.onclick=machAdmin;m.prepend(b)}if(tab=="set"){const b=document.createElement("button");b.className="btn";b.textContent="📜 查看操作紀錄（audit）";b.onclick=V2.auditView;m.querySelector("footer")?.before(b)}permSweep(m);steppers(m)}catch(e){console.warn(e)}}}
{const o=window.openM;window.openM=function(){o.apply(this,arguments);try{permSweep(document.getElementById("sh"));steppers(document.getElementById("sh"))}catch(e){}}}
new MutationObserver(()=>{const s=document.getElementById("sh");if(s){permSweep(s);steppers(s)}}).observe(document.getElementById("md"),{childList:true,subtree:true});
// 啟動：已登入的分頁重畫一次，套用新功能
try{if(me())render()}catch(e){}
