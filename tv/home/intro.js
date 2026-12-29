'use strict';
// Local H.264 playback. The 0.9 content store transports media as JSON.
(()=>{
 const query=new URLSearchParams(location.search);
 if(query.get('intro')==='0'||query.get('last')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const video=document.createElement('video');
 video.className='intro';
 video.muted=true;
 video.playsInline=true;
 video.disablePictureInPicture=true;
 video.setAttribute('aria-hidden','true');
 document.querySelector('main').append(video);
 const request=new AbortController();
 let url,finished=false;
 let timer=setTimeout(finish,4200);
 function finish(){
   if(finished)return;
   finished=true;
   clearTimeout(timer);
   request.abort();
   window.removeEventListener('keydown',skip,true);
   window.skipKuttiIntro=null;
   video.pause();
   video.remove();
   video.removeAttribute('src');
   video.load();
   if(url)URL.revokeObjectURL(url);
 }
 function skip(e){
   if(!['Enter','Select',' ','Escape','Backspace','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
   e.preventDefault();
   e.stopImmediatePropagation();
   finish();
 }
 window.skipKuttiIntro=()=>{finish();return true};
 window.addEventListener('keydown',skip,true);
 video.onclick=finish;
 video.onended=finish;
 video.onerror=finish;
 video.onplaying=()=>{
   clearTimeout(timer);
   timer=setTimeout(finish,3500);
 };
 async function start(){
   try{
     const response=await fetch('intro.json',{signal:request.signal});
     if(!response.ok)throw Error('Missing intro');
     const {mp4}=await response.json();
     if(finished)return;
     const raw=atob(mp4);
     const bytes=new Uint8Array(raw.length);
     for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
     url=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));
     video.src=url;
     await video.play();
   }catch{finish()}
 }
 start();
})();
