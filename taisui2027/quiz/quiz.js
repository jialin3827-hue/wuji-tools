"use strict";
const TYPES={
 sprint:{name:"衝刺開局型",line:"你不是衝動，你是等太久會悶。",tip:"先挑一件最重要的事衝，其他先排隊。",match:"馬",why:"節奏都快，想到就一起動。",share:"我 2027 是衝刺開局，你是哪種？"},
 steady:{name:"穩扎穩打型",line:"你不愛喊口號，你把事做完。",tip:"清單排好順序，一件一件打勾就好。",match:"牛",why:"都重承諾，答應的事會做到。",share:"穩扎穩打也是開局，你是哪種？"},
 turn:{name:"轉彎發現型",line:"路不通的時候，你總能找到小巷子。",tip:"卡住先換角度，答案常在旁邊。",match:"猴",why:"腦筋都活，點子接得住。",share:"我靠轉彎找路，你 2027 怎麼走？"},
 connect:{name:"貴人連線型",line:"你的好運，常從一句聊天開始。",tip:"多跟聊得來的人見面，機會在對話裡。",match:"兔",why:"都好相處，湊在一起不累。",share:"我的開局靠連線，你的靠什麼？"},
 save:{name:"守成蓄力型",line:"你先把底打好，才敢往前走。",tip:"作息和預算先顧好，力氣留給大事。",match:"羊",why:"都喜歡安穩，步調合得來。",share:"先蓄力再出發，你是哪種開局？"},
 skill:{name:"學新技能型",line:"你一學新東西，整個人就亮起來。",tip:"選一個本事練滿三個月，比樣樣碰更好。",match:"蛇",why:"都肯鑽研，越學越有心得。",share:"我 2027 靠新本事開局，你呢？"},
 family:{name:"家人後盾型",line:"你把身邊的人顧好，心就安了。",tip:"先留時間給重要的人，再排其他事。",match:"狗",why:"都重情義，互相照應很自然。",share:"我的開局是家人後盾，你是哪種？"},
 explore:{name:"自在探索型",line:"你一出門走走，答案就自己浮出來。",tip:"每月排一次小旅行，靈感會跟著來。",match:"虎",why:"都愛往外跑，行程說走就走。",share:"我邊走邊開局，你 2027 怎麼走？"}
};
const QUESTIONS=[
 ["年初第一個假日，你最想怎麼過？",[["訂好今年要去的地方",["explore"]],["把房間和手機檔案整理好",["save"]],["約朋友吃飯，順便聊近況",["connect"]],["報名一直想學的課",["skill","sprint"]]]],
 ["工作突然多了一個新機會，你先想什麼？",[["先接再說，邊做邊學",["sprint"]],["先看時間排不排得下",["steady"]],["先問做過的人要注意什麼",["connect"]],["先想這件事能不能換個做法",["turn"]]]],
 ["朋友臨時改行程，你通常會？",[["馬上想備案，還覺得更好玩",["turn"]],["有點累，但還是配合大家",["family"]],["去附近走走，不照原計畫",["explore"]],["先確認新時間不卡正事",["save"]]]],
 ["拿到一筆意外的小錢，你會先？",[["存起來，心裡比較踏實",["save"]],["買工具或課程，提升自己",["skill"]],["請家人或朋友吃一餐",["family"]],["拿去試一個小小的新計畫",["sprint"]]]],
 ["手機跳出一個沒看過的新功能，你會？",[["先點進去玩玩看",["explore"]],["先看別人怎麼用，再決定",["steady"]],["想到可以拿來做什麼新東西",["turn"]],["學會後順手教身邊的人",["skill"]]]],
 ["今年最想先補好哪一塊？",[["體力和作息，先把底打好",["save"]],["人脈，多認識聊得來的人",["connect"]],["一個拿得出手的新本事",["skill"]],["把手邊的事一件件做完",["save"]]]],
 ["遇到卡關好幾天的事，你會？",[["換個角度，找別條路試",["turn"]],["直接衝一次，做了才知道",["sprint"]],["找信任的人聊聊，聽聽想法",["connect"]],["先放一晚，睡醒再處理",["save"]]]],
 ["家人或朋友開口要你幫忙，你通常？",[["能幫就幫，先答應下來",["family"]],["先看自己時間，再回覆",["steady"]],["幫忙想辦法，不一定親自做",["turn"]],["順便拉其他人一起幫",["connect"]]]],
 ["選一個你最有感的畫面：",[["清晨的車站，準備出發",["explore"]],["桌上清單一項項打勾",["steady"]],["一群人圍著桌子吃飯聊天",["family"]],["新工具到手，迫不及待拆開",["skill"]]]],
 ["明年想多留一點時間給？",[["自己想去的地方和興趣",["explore"]],["家人和重要的人",["family"]],["進修和練習新本事",["skill"]],["休息，把狀態養回來",["save"]]]],
 ["事情做到一半發現方向不對，你會？",[["馬上轉向，不戀棧",["turn"]],["先把手邊這段收尾再說",["steady"]],["問問有經驗的人怎麼看",["connect"]],["加快速度，先做出一版再改",["sprint"]]]],
 ["用一句話選你的 2027：",[["先跑起來，路上再調整",["sprint"]],["一步一步，穩穩往前",["steady"]],["多走走看看，靈感就來了",["explore"]],["把人照顧好，日子就順了",["family"]]]]
];
const PAIRS={
 "sprint|steady":"一個踩油門，一個看路，剛好不翻車。",
 "sprint|turn":"想到就試，試錯就轉，速度加點子。",
 "steady|save":"都先打底，日子過得穩穩的。",
 "connect|family":"一個找人，一個顧人，圈子越走越暖。",
 "skill|turn":"一個學新招，一個想新路，火花很多。",
 "explore|connect":"一起出門走走，路上就認識新朋友。",
 "family|save":"都先顧好家裡，安心感直接拉滿。",
 "sprint|explore":"說走就走，行程永遠不無聊。"
};
const GENERIC=["你們節奏不同，但都想把 2027 過好。","一個補一個的不足，湊在一起剛剛好。","先約一次見面聊聊，合拍感會更明顯。"];
function pairText(a,b){
 if(a===b)return "同一型，想法很接近，聊起來很合拍。";
 const k=[a,b].sort().join("|");
 if(PAIRS[k])return PAIRS[k];
 let h=0;for(const c of k)h+=c.charCodeAt(0);
 return GENERIC[h%GENERIC.length];
}
function score(answers){
 const s={},first={};Object.keys(TYPES).forEach(k=>s[k]=0);
 answers.forEach((ai,qi)=>{QUESTIONS[qi][1][ai][1].forEach(t=>{s[t]++;if(first[t]===undefined)first[t]=qi;});});
 let best=null;
 for(const k of Object.keys(TYPES)){
   if(best===null||s[k]>s[best]||(s[k]===s[best]&&first[k]<first[best]))best=k;
 }
 return best;
}
if(typeof module!=="undefined")module.exports={TYPES,QUESTIONS,PAIRS,GENERIC,pairText,score};
if(typeof document!=="undefined"){
 const $=id=>document.getElementById(id);
 const params=new URLSearchParams(location.search);
 const friendT=params.get("f"),friendZ=params.get("fz");
 let zodiac="",answers=[],qi=0;
 const show=id=>{["home","zodiac","quiz","result"].forEach(x=>$(x).hidden=x!==id);window.scrollTo(0,0);};
 if(friendT&&TYPES[friendT])$("friend-note").textContent="朋友是「"+TYPES[friendT].name+"」，做完看你們合不合拍。";
 $("start").onclick=()=>show("zodiac");
 document.querySelectorAll(".zbtn").forEach(b=>b.onclick=()=>{zodiac=b.dataset.z;qi=0;answers=[];renderQ();show("quiz");});
 function renderQ(){
   $("qnum").textContent="第 "+(qi+1)+" / 12 題";
   $("bar").style.width=((qi)/12*100)+"%";
   $("qtext").textContent=QUESTIONS[qi][0];
   const box=$("opts");box.innerHTML="";
   QUESTIONS[qi][1].forEach((o,i)=>{
     const btn=document.createElement("button");btn.className="opt";btn.textContent="ABCD"[i]+"　"+o[0];
     btn.onclick=()=>{answers[qi]=i;qi++;if(qi<12)renderQ();else finish();};
     box.appendChild(btn);
   });
   $("back").hidden=qi===0;
 }
 $("back").onclick=()=>{if(qi>0){qi--;renderQ();}};
 function finish(){
   const t=score(answers),d=TYPES[t];
   history.replaceState(null,"","?t="+t+"&z="+encodeURIComponent(zodiac)+(friendT?"&f="+friendT:""));
   $("r-name").textContent=d.name;
   $("r-meta").textContent="屬"+zodiac+"的你，2027 這樣開局";
   $("r-line").textContent=d.line;
   $("r-tip").textContent=d.tip;
   $("r-match").textContent="最合拍生肖："+d.match+"。"+d.why;
   if(friendT&&TYPES[friendT]){
     $("pair").hidden=false;
     $("pair-title").textContent=TYPES[friendT].name+" × "+d.name;
     $("pair-text").textContent=pairText(friendT,t);
   }
   const shareUrl=new URL("r-"+t+".html",location.href);
   shareUrl.search="?t="+t+"&z="+encodeURIComponent(zodiac);
   $("share").onclick=async()=>{
     const data={title:"2027，你是哪種開局？",text:d.share,url:shareUrl.href};
     if(navigator.share){try{await navigator.share(data);}catch(e){}}
     else{try{await navigator.clipboard.writeText(d.share+" "+shareUrl.href);$("share").textContent="連結已複製，貼給朋友吧";}catch(e){prompt("複製這個連結傳給朋友",shareUrl.href);}}
   };
   show("result");
 }
 $("again").onclick=()=>show("home");
 // 直接帶結果參數進來（分享連結）
 const t0=params.get("t");
 if(t0&&TYPES[t0]&&!friendT){
   zodiac=params.get("z")||"";
   answers=[]; // 顯示結果頁內容
   const d=TYPES[t0];
   $("r-name").textContent=d.name;
   $("r-meta").textContent=(zodiac?"屬"+zodiac+"的你，":"")+"2027 這樣開局";
   $("r-line").textContent=d.line;$("r-tip").textContent=d.tip;
   $("r-match").textContent="最合拍生肖："+d.match+"。"+d.why;
   $("share").textContent="我也來測我的開局";
   $("share").onclick=()=>{history.replaceState(null,"","?f="+t0);location.reload();};
   show("result");
 }
}
