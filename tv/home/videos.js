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
   const entries=Array.from(panel.querySelectorAll('button'));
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
   if(e.key==='ArrowUp' && i>=columns)next-=columns;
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
   const list=document.createElement('div');
   list.className='video-entries';
   list.style.setProperty('--columns',columns);
   panel.append(list);
   document.querySelector('main').inert=true;
   document.body.append(panel);
   panel.tabIndex=-1;
   panel.focus();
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
       btn.append(img);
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
