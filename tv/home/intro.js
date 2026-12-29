'use strict';
// A fresh activity requests the ident once. Older shells only supply "last".
(()=>{
 const query=new URLSearchParams(location.search);
 if(query.get('intro')==='0'||query.get('last')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const header=document.querySelector('header .brand');
 const root=document.querySelector('main');
 const intro=document.createElement('div');
 intro.className='intro';
 intro.setAttribute('aria-hidden','true');
 // Move three static HTML layers. Animating individual SVG paths forces
 // repeated vector painting on some TV WebViews.
 const logo=document.createElement('div');
 logo.className='brand';
 for(const [name,x,width] of [['bird',0,166],['kutti',176,320],['play',498,262]]){
   const layer=document.createElement('div');
   layer.className='logo-'+name;
   layer.style.left=(100*x/760)+'%';
   layer.style.width=(100*width/760)+'%';
   const svg=header.firstElementChild.cloneNode(true);
   svg.setAttribute('viewBox',x+' 0 '+width+' 166');
   svg.style.overflow='hidden';
   layer.append(svg);
   logo.append(layer);
 }
 intro.append(logo);
 root.append(intro);
 header.style.visibility='hidden';
 let timer;
 function start(){
   if(!intro.isConnected)return;
   const origin=header.getBoundingClientRect(),frame=root.getBoundingClientRect();
   const dx=origin.left-frame.left+origin.width/2-frame.width/2;
   const dy=origin.top-frame.top+origin.height/2-frame.height/2;
   intro.style.setProperty('--dock','translate('+dx+'px,'+dy+'px) scale('+(origin.width/(frame.width*.55))+')');
   intro.classList.add('running');
   clearTimeout(timer);
   timer=setTimeout(finish,2300);
 }
 function ready(){
   requestAnimationFrame(()=>requestAnimationFrame(start));
 }
 window.addEventListener('kutti-menu-ready',ready,{once:true});
 function finish(){
   clearTimeout(timer);
   window.removeEventListener('kutti-menu-ready',ready);
   header.style.visibility='';
   intro.remove();
   window.removeEventListener('keydown',skip,true);
   window.skipKuttiIntro=null;
 }
 function skip(e){
   if(!['Enter','Select',' ','Escape','Backspace','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
   e.preventDefault();
   e.stopImmediatePropagation();
   finish();
 }
 window.skipKuttiIntro=()=>{finish();return true};
 window.addEventListener('keydown',skip,true);
 intro.onclick=finish;
 intro.addEventListener('animationend',e=>{if(e.animationName==='dockLogo')finish()});
 timer=setTimeout(finish,3200);
})();
