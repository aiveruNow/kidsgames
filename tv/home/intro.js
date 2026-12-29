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
 const logo=header.cloneNode(true);
 logo.querySelectorAll('.letters path').forEach((letter,i)=>letter.style.setProperty('--n',i));
 intro.append(logo);
 const sparks=document.createElement('div');
 sparks.className='sparks';
 sparks.innerHTML='<i></i><i></i><i></i><i></i><i></i>';
 intro.append(sparks);
 root.append(intro);
 const origin=header.getBoundingClientRect(),frame=root.getBoundingClientRect();
 const width=frame.width*.55;
 const dx=origin.left-frame.left+origin.width/2-frame.width/2;
 const dy=origin.top-frame.top+origin.height/2-frame.height/2;
 intro.style.setProperty('--dock','translate('+dx+'px,'+dy+'px) scale('+(origin.width/width)+')');
 header.style.visibility='hidden';
 let timer;
 function finish(){
   clearTimeout(timer);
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
