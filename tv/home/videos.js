'use strict';

function videoCover(){
 const box=document.createElement('span');
 box.className='cover video-cover';
 box.setAttribute('aria-hidden','true');
 box.innerHTML=`<svg viewBox="0 0 300 200">
 <circle cx="150" cy="111" r="95" fill="#ffffff15"/>
 <g fill="#ffe781"><path d="M37 39l6 17 16 6-16 6-6 17-6-17-16-6 16-6ZM250 120l6 17 16 6-16 6-6 17-6-17-16-6 16-6Z"/></g>
 <rect x="68" y="51" width="164" height="111" rx="26" fill="#711849" transform="rotate(7 150 100)"/>
 <rect x="68" y="42" width="164" height="111" rx="26" fill="#fff5e0" transform="rotate(-6 150 100)"/>
 <path d="M133 66Q127 64 127 72V127Q127 134 134 130L182 99Q188 95 181 91Z" fill="#ec3155"/>
 </svg>`;
 return box;
}

const videoList=(()=>{
 let panel,request;
 const previous=new Map();
 function close(){
   if(!panel)return false;
   request.abort();
   panel.remove();
   panel=null;
   document.querySelector('main').inert=false;
   select(index);
   return true;
 }
 const columns=5;
 function key(e){
   if(!panel)return false;
   const back=panel.querySelector('.video-back');
   const entries=Array.from(panel.querySelectorAll('button:not(.video-back)'));
   if(document.activeElement===back){
     if(['Enter','Select',' '].includes(e.key)&&!e.repeat)close();
     if(e.key==='ArrowDown')entries[Number(back.dataset.from)||0]?.focus();
     return true;
   }
   const i=entries.indexOf(document.activeElement);
   if(i<0){entries[0]?.focus();return true}
   if(['Enter','Select',' '].includes(e.key)){
     if(!e.repeat)entries[i].click();
     return true;
   }
   const col=i%columns;
   let next=i;
   if(e.key==='ArrowLeft' && col>0)next--;
   if(e.key==='ArrowRight' && col<columns-1 && i+1<entries.length)next++;
   if(e.key==='ArrowUp'){
     if(i<columns){back.dataset.from=i;back.focus();return true}
     next-=columns;
   }
   if(e.key==='ArrowDown' && i-col+columns<entries.length)
     next=Math.min(i+columns,entries.length-1);
   if(next!==i)entries[next].focus();
   return true;
 }
 async function open(source){
   if(panel)close();
   panel=document.createElement('div');
   panel.className='video-list';
   panel.setAttribute('role','dialog');
   panel.setAttribute('aria-modal','true');
   panel.setAttribute('aria-label',source.section);
   panel.innerHTML=`
     <svg class="video-sky" viewBox="0 0 1200 240" aria-hidden="true">
       <circle cx="858" cy="127" r="77" fill="#ffda91" opacity=".14"/>
       <circle cx="858" cy="127" r="58" fill="#ffe5ae"/>
       <path fill="#327975" d="M470 213L700 115 810 166 967 92 1200 173V240H470Z"/>
       <path fill="#145551" d="M405 240L686 142 795 182 912 137 975 156 1200 80V240Z"/>
       <g fill="#09242c"><use href="#palm" transform="translate(1035 98) rotate(12) scale(1.25)"/><use href="#palm" transform="translate(657 115) rotate(-8) scale(.8)"/>
       <use href="#bird" transform="translate(755 84) rotate(-8) scale(.65)"/><use href="#bird" transform="translate(789 65) scale(.42)"/></g>
       <use href="#crown" fill="#061822" transform="translate(1210 70) scale(1.2)"/>
     </svg>
     <header><button class="video-back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M11 4L3 12l8 8M3 12h18"/></svg>Tilbage</button></header>
     <h2></h2>`;
   panel.querySelector('header').prepend(document.querySelector('main .brand').cloneNode(true));
   panel.querySelector('h2').textContent=source.section;
   const back=panel.querySelector('.video-back');
   back.onclick=close;
   const list=document.createElement('div');
   list.className='video-entries';
   list.style.setProperty('--columns',columns);
   panel.append(list);
   document.querySelector('main').inert=true;
   document.body.append(panel);
   back.focus();
   list.setAttribute('aria-busy','true');
   request=new AbortController();
   const signal=request.signal;
   try{
     const response=await fetch('/feed/'+source.channel,{cache:'no-store',signal});
     if(!response.ok)throw Error();
     const videos=(await response.json()).filter(v=>/^[\w-]{11}$/.test(v.id)&&v.title);
     if(signal.aborted)return;
     if(!videos.length)throw Error();
     list.removeAttribute('aria-busy');
     list.replaceChildren();
     for(const video of videos){
       const btn=document.createElement('button');
       btn.setAttribute('aria-label',video.title);
       const img=new Image();
       img.alt='';
       btn.className='tile';
       const cover=document.createElement('span');
       cover.className='cover';
       cover.append(img);
       btn.append(cover);
       img.onerror=()=>btn.replaceChildren(videoCover());
       img.src='https://i.ytimg.com/vi/'+video.id+'/mqdefault.jpg';
       btn.onfocus=()=>previous.set(source.channel,video.id);
       btn.onclick=()=>{location.href='/watch/'+source.channel+'/'+video.id};
       list.append(btn);
     }
     const saved=videos.findIndex(v=>v.id===previous.get(source.channel));
     list.children[Math.max(0,saved)].focus();
   }catch{
     if(signal.aborted)return;
     list.removeAttribute('aria-busy');
     list.className='video-error';
     list.innerHTML='<p>Kunne ikke hente videoer. Tjek internetforbindelsen.</p><button>Prøv igen</button>';
     list.lastChild.onclick=()=>open(source);
     list.lastChild.focus();
   }
 }
 return {open,close,key};
})();
