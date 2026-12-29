'use strict';
// Local H.264 playback. The 0.9 content store transports media as JSON.
(()=>{
 const query=new URLSearchParams(location.search);
 if(query.get('intro')==='0'||query.get('last')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const stage=document.createElement('div');
 stage.className='intro-stage';
 const video=document.createElement('video');
 // Override the WebView's default play poster before it can enter the DOM.
 video.poster='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#080e17"/></svg>');
 video.className='intro';
 video.muted=true;
 video.playsInline=true;
 video.disablePictureInPicture=true;
 video.setAttribute('aria-hidden','true');
 stage.append(video);
 document.querySelector('main').append(stage);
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
   stage.remove();
   video.pause();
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
 stage.onclick=finish;
 function reveal(){
   if(!finished)stage.classList.add('has-frame');
 }
 // "playing" may fire before a frame has actually been composited.
 function fallback(){
   if(finished||stage.classList.contains('has-frame'))return;
   if(video.readyState>=2 && video.currentTime>0 && !video.paused)
     requestAnimationFrame(reveal);
   else requestAnimationFrame(fallback);
 }
 video.onended=finish;
 video.onerror=finish;
 video.onplaying=()=>{
   clearTimeout(timer);
   timer=setTimeout(finish,3500);
   setTimeout(fallback,video.requestVideoFrameCallback?250:0);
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
     if(video.requestVideoFrameCallback)video.requestVideoFrameCallback(reveal);
     await video.play();
   }catch{finish()}
 }
 start();
})();
