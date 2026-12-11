/* 3D 華麗版：只做視覺加工（跑馬燈、對戰頭像／場景），不改任何玩法與數據 */
(function(){
 var busy=false;
 function ticker(){
  var r=document.querySelector('#top .ixrow');
  if(!r||r.querySelector('.ixtrack'))return;
  var cells=r.innerHTML,w=r.clientWidth||360;
  var probe=document.createElement('div');probe.style.cssText='position:absolute;visibility:hidden;white-space:nowrap;display:inline-flex;gap:8px';probe.innerHTML=cells;r.appendChild(probe);
  var cw=probe.scrollWidth+8;r.removeChild(probe);
  var k=Math.max(1,Math.ceil(w/Math.max(cw,1)));
  var half='';for(var i=0;i<k;i++)half+=cells;
  r.innerHTML='<div class="ixtrack">'+half+half+'</div>';
  var all=r.querySelectorAll('.ix'),n=all.length/2;
  for(var j=0;j<all.length;j++)if(j>=Math.min(n,all.length/ (2*k)))all[j].setAttribute('aria-hidden','true');
  r.firstChild.style.animationDuration=Math.max(14,Math.round(cw*k/45))+'s';
 }
 function avatars(){
  if(typeof BOTS==='undefined')return;
  var lb=document.getElementById('lb');
  if(lb&&!lb.dataset.av3){
   var rows=lb.querySelectorAll('.lb');
   if(rows.length){
    rows.forEach(function(row){
     var b=row.querySelector('b');if(!b)return;
     var t=b.textContent.trim();
     var bot=BOTS.filter(function(x){return t.indexOf(x.n)>-1})[0];
     var em=bot?bot.e:Array.from(t)[0];
     var cls=bot?'av-'+bot.id:'av-me';
     var rest=bot?bot.n:t.replace(/^\S+\s*/,'');
     b.innerHTML='<span class="av '+cls+'">'+em+'</span>'+rest.replace(/&/g,'&amp;').replace(/</g,'&lt;');
    });
    lb.dataset.av3='1';
   }
  }
  var v=document.getElementById('view');
  if(v&&v.querySelector('.tabs2')&&!document.getElementById('arena3d')){
   var f=function(b){return '<div class="fig"><span class="av xl av-'+b.id+'">'+b.e+'</span><span class="nmx">'+b.n+'</span></div>'};
   var a=document.createElement('div');a.id='arena3d';a.className='arena';
   a.innerHTML='<h4>⚔ 對戰大廳 ⚔</h4><div class="floor"></div><div class="stage"><div class="side"><div class="fig"><span class="av xl av-me">🧑‍💼</span><span class="nmx">你</span></div></div><div class="vsb">VS</div><div class="side">'+BOTS.map(f).join('')+'</div></div>';
   var tb=v.querySelector('.tabs2');tb.parentNode.insertBefore(a,tb);
  }
 }
 function run(){if(busy)return;busy=true;try{ticker();avatars()}catch(e){}busy=false}
 new MutationObserver(run).observe(document.body,{childList:true,subtree:true});
 run();
})();
