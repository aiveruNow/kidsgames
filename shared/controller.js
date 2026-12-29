// The TV owns the buttons. The phone only receives labels and opaque round IDs.
(()=>{
 if(!window.KuttiRemote)return;
 const selectors={numbers:'.strip .nb',balloons:'#sky .balloon',stars:'#answers .ans',gems:'#tray .gem:not([data-used]):not(.fade)'};
 let round=Date.now(),buttons=[],profile,observer;
 const game=location.pathname.split('/games/')[1]?.split('/')[0];
 function current(){
  const blocked=document.querySelector('.tb-panel:not([hidden]),#start:not([hidden]),#numpop:not([hidden]),dialog[open]');
  if(blocked||!selectors[profile.layout])return [];
  return [...document.querySelectorAll(selectors[profile.layout])].filter(b=>!b.disabled&&b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden').slice(0,30);
 }
 function sync(force=false){
  const next=current();
  if(!force&&next.length===buttons.length&&next.every((b,i)=>buttons[i]===b))return;
  buttons=next;
  window.KuttiRemote.layout(JSON.stringify({game,profile,round:++round,items:buttons.map(b=>String(b.dataset.n||b.textContent).trim().slice(0,10))}));
 }
 window.KuttiController=Object.freeze({
  press(cmd){
   if(!profile)return;
   const [key,index]=cmd.split(':');
   sync();
   if(key==='p'+round)buttons[Number(index)]?.click();
  }
 });
 fetch('controller/layout.json',{cache:'no-store'}).then(r=>r.json()).then(data=>{
  if(data.version!==1)return;
  profile=data;
  sync(true);
  if(!selectors[profile.layout])return;
  let queued=false;
  observer=new MutationObserver(()=>{
   if(queued)return;
   queued=true;
   requestAnimationFrame(()=>{queued=false;sync()});
  });
  const watch={subtree:true,childList:true,attributes:true,attributeFilter:['hidden','disabled','data-used','class']};
  for(const node of document.querySelectorAll('#view,#numpop,.tb-panel,#start'))observer.observe(node,watch);
 }).catch(()=>{}); // Ordinary arrow controls remain available.
})();
