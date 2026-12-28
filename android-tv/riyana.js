// TV-only adapter for the four original Riyana games.
(()=>{
 const one=s=>document.querySelector(s);
 const css=document.createElement('style');
 css.textContent=`
 html:root{--u:1vh;font-size:2.55vh;--tb-h:12vh}
 body{padding-bottom:4vh}
 .tb{padding:1.6vh 5vw 0;backdrop-filter:none}
 .tb-btn{width:8vh;height:8vh;font-size:4.7vh}
 .tb-panel{right:5vw}
 .tb-full,.tb-awake,.nb.hint::after{display:none!important}
 .app{width:84vw}
 .tray{width:80vw}
 .slot{min-width:0;min-height:0}
 .strip{width:max-content}
 .strip .nb{width:calc(var(--nh)*1.1);height:var(--nh)}
 .nb.hint,.gem{animation:none}
 .show{--it:10vh;--bn:12vh}
 .show.six{--it:7vh;--bn:9vh}
 .show.many{--bn:9vh}
 .tb-btn:focus,body :focus:not(#numpop){outline:.6vh solid #25154f!important;outline-offset:.25vh!important;box-shadow:0 0 0 1.24vh #fff!important;z-index:2}
 .gem:focus,.it:focus{border-radius:24%;background:#fff5be}
 #numpop:focus{outline:none}
 .tb-panel button:focus{z-index:99}
 `;
 document.head.append(css);
 if(one('.numtap'))one('.numtap').textContent='Tryk OK for at lege';
 const visible=el=>!el.disabled&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
 const list=s=>Array.from(document.querySelectorAll(s)).filter(visible);
 const mark=el=>el?.focus({preventScroll:true});
 const panel=()=>one('.tb-panel:not([hidden])');
 const number=()=>one('#numpop:not([hidden])');
 function controls(){
   if(number())return [number()];
   if(panel())return list('.tb-panel button');
   const pieces=list('#field .it');
   pieces.forEach(el=>{if(el.tabIndex!==0)el.tabIndex=0});
   return [...list('.nb,.balloon,.ans,#tray .gem:not([data-used]):not(.fade)'),...pieces,...list('#again,#av,.tb-home,.tb-gear')];
 }
 function ensure(){
   const buttons=controls();
   if(!buttons.includes(document.activeElement))mark(buttons[0]);
   return buttons;
 }
 window.riyanaBack=()=>{
   if(panel()){Topbar.closeMenu();mark(one('.tb-gear'));return true}
   if(number()){number().click();return true}
   return false;
 };
 function move(key,buttons){
   const horizontal=/Left|Right/.test(key), sign=/Left|Up/.test(key)?-1:1;
   const cur=document.activeElement, a=cur.getBoundingClientRect();
   let best,score=Infinity;
   for(const b of buttons){
     const r=b.getBoundingClientRect(), x=(r.left+r.right-a.left-a.right)/2,y=(r.top+r.bottom-a.top-a.bottom)/2;
     const along=sign*(horizontal?x:y), across=Math.abs(horizontal?y:x);
     if(along<4)continue;
     if(!horizontal && (cur.parentElement===b.parentElement) && Math.abs(y)<a.height*.55)continue;
     if(horizontal && across>Math.min(r.height,a.height)*.65)continue;
     const cost=along+across*(horizontal?2:.45);
     if(cost<score){score=cost;best=b}
   }
   mark(best);
 }
 window.addEventListener('keydown',e=>{
   const k=e.key;
   if(!/^(Arrow(Left|Right|Up|Down)|Enter|Select|Escape|Backspace| )$/.test(k))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(k.startsWith('Arrow'))move(k,ensure());
   else if(!e.repeat){
     if(k==='Escape'||k==='Backspace'){if(!window.riyanaBack())one('.tb-home').click()}
     else{ensure();document.activeElement.click()}
   }
 },true);
 const observer=new MutationObserver(ensure);
 observer.observe(one('#view'),{subtree:true,childList:true,attributes:true,attributeFilter:['data-used']});
 for(const node of [one('.tb-panel'),one('#numpop')])if(node)observer.observe(node,{attributes:true,attributeFilter:['hidden']});
 ensure();
})();
