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
 function focus(btn){
   if(!btn)return;
   btn.focus({preventScroll:true});
   const list=btn.parentNode;
   const top=btn.offsetTop, bottom=top+btn.offsetHeight;
   if(top<list.scrollTop)list.scrollTop=top;
   if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;
 }
 function key(e){
   if(!panel)return false;
   if(['Enter','Select',' '].includes(e.key)){
     if(!e.repeat&&panel.contains(document.activeElement))document.activeElement.click();
   }else if(e.key==='ArrowLeft')close();
   else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
     const entries=Array.from(panel.querySelectorAll('button'));
     const i=entries.indexOf(document.activeElement);
     focus(entries[i+(e.key==='ArrowDown'?1:-1)]);
   }
   return true;
 }
 async function open(source){
   if(panel)close();
   panel=document.createElement('div');
   panel.className='video-list';
   panel.setAttribute('role','dialog');
   panel.setAttribute('aria-modal','true');
   panel.setAttribute('aria-label',source.section);
   panel.innerHTML='<div class="video-top"><button>← Tilbage</button><h1></h1><span>YouTube</span></div><div class="video-entries"></div>';
   panel.querySelector('h1').textContent=source.section;
   const back=panel.querySelector('button'),list=panel.lastChild;
   back.onclick=close;
   document.querySelector('main').inert=true;
   document.body.append(panel);
   back.focus();
   list.textContent='Henter videoer …';
   request=new AbortController();
   const signal=request.signal;
   try{
     const response=await fetch('/feed/'+source.channel,{cache:'no-store',signal});
     if(!response.ok)throw Error();
     const videos=(await response.json()).filter(v=>/^[\w-]{11}$/.test(v.id)&&v.title);
     if(signal.aborted)return;
     if(!videos.length)throw Error();
     panel.querySelector('.video-top span').textContent='YouTube  ·  '+videos.length+' videoer';
     list.replaceChildren();
     for(const video of videos){
       const btn=document.createElement('button');
       btn.innerHTML='<img alt=""><span></span><i>▶</i>';
       const img=btn.firstChild;
       img.onerror=()=>img.style.visibility='hidden';
       img.src='https://i.ytimg.com/vi/'+video.id+'/mqdefault.jpg';
       btn.querySelector('span').textContent=video.title;
       btn.onfocus=()=>previous.set(source.channel,video.id);
       btn.onclick=()=>{location.href='/watch/'+source.channel+'/'+video.id};
       list.append(btn);
     }
     const saved=videos.findIndex(v=>v.id===previous.get(source.channel));
     focus(list.children[Math.max(0,saved)]);
   }catch{
     if(signal.aborted)return;
     list.innerHTML='<p>Kunne ikke hente videoer. Tjek internetforbindelsen.</p><button>Prøv igen</button>';
     list.lastChild.onclick=()=>open(source);
     focus(list.lastChild);
   }
 }
 return {open,close,key};
})();
