'use strict';
// HTTPS signalling only. No account, service key, game input or media in the signalling channel.
const Connect17=(()=>{
 const endpoint='https://mewpcmyjctmfbleljxkd.supabase.co/rest/v1/rpc/kp_connect';
 const key='sb_publishable_C3WDCxTXoyIWxi7e5DyXSg_wnKwptUY';
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 function random(){
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g,'-').replace(/\//g,'_');
 }
 async function call(op,secret,args={}){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000);
  try{
   const r=await fetch(endpoint,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({op,secret,args}),signal:abort.signal,credentials:'omit'});
   if(!r.ok)throw Error('Signal '+r.status);
   return r.json();
  }finally{clearTimeout(timer)}
 }
 function peer(){return new RTCPeerConnection({iceServers:[]})}
 async function local(pc,desc){
  await pc.setLocalDescription(desc);
  if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
   const done=()=>{clearTimeout(timer);pc.onicegatheringstatechange=null;resolve()};
   const timer=setTimeout(done,3200);
   pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done()};
  });
  return pc.localDescription.sdp;
 }
 return {random,call,delay,peer,local};
})();
