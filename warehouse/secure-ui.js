(()=>{if(!(window.WHC&&WHC.on))return;
window.doLogin=async function(){const u=lu.value.trim(),pw=lp.value;try{const g=await WHC.login(u,pw);sessionStorage.setItem("whS",JSON.stringify({u,role:g.role,exp:Date.now()+8*36e5}));lp.value="";gate()}catch(e){toast(e.message=="auth"?"帳號或密碼錯誤":WHC.msg(e.message))}};
const out=window.logout;let loggingOut=0;window.logout=async function(){if(loggingOut)return;loggingOut=1;try{const r=await WHC.logout();if(r&&r.ok===false){try{toast(r.msg)}catch(e){alert(r.msg)}return}out()}finally{loggingOut=0}};
const no=()=>toast("帳號、密碼與權限只能由擁有者在後台變更");window.chPw=no;window.chPin=no;window.delU=no;
const b=document.createElement("button");b.type="button";b.textContent="登記這台裝置";b.id="enrollBtn";b.className="btn";
b.onclick=async()=>{const c=prompt("請輸入一次性裝置碼");if(c)toast(await WHC.enroll(c.trim())?"裝置已登記，可以登入":"裝置碼無效或過期")};
document.getElementById("lg")?.querySelector("form")?.appendChild(b);
})();
