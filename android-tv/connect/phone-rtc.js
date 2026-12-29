'use strict';
// A tab can stay open for weeks. Load the newest page before connecting, or new games only show arrows.
const pageBuild='PAGE_BUILD';
let buildChecked=-1e9;
async function outdated(code,saved){
 if(performance.now()-buildChecked<15000)return false;
 buildChecked=performance.now();
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),1500);
 try{
  const r=await fetch('./version.txt',{cache:'no-store',signal:abort.signal});
  const latest=r.ok?(await r.text()).trim():'';
  if(!/^[0-9a-f]{12}$/.test(latest)||latest===pageBuild||sessionStorage.getItem('kp.build')===latest)return false;
  if(code!==saved){
   if(code===window.kpSession)return false; // The pairing only lives in this tab.
   history.replaceState(null,'',location.pathname+'#'+code);
  }
  sessionStorage.setItem('kp.build',latest);
  location.reload();
  return true;
 }catch{return false}finally{clearTimeout(timer)}
}
function connectRTC(code){
 const {call,random,peer,delay,local}=Connect17;
 let pc,dc,closed=false,buffer='',timer;
 const ws={
  readyState:0,
  send(value){if(dc?.readyState==='open')dc.send(value)},
  close(){
   if(closed)return;
   closed=true;clearTimeout(timer);ws.readyState=3;
   dc?.close();pc?.close();ws.onclose?.();
  }
 };
 timer=setTimeout(()=>ws.close(),35000);
 function receive({data}){
  if(closed||typeof data!=='string')return;
  if(data.startsWith('+')){buffer+=data.slice(1);if(buffer.length>320000)ws.close();return}
  if(data.startsWith('=')){data=buffer+data.slice(1);buffer=''}
  if(data.startsWith('hello '))data=data.replace(/^hello (\d) /,'ready $1 '+code+' ');
  ws.onmessage?.({data});
 }
 function use(p,channel){
  pc=p;dc=channel;
  dc.onclose=()=>ws.close();
  pc.onconnectionstatechange=()=>{if(['closed','failed'].includes(pc.connectionState))ws.close()};
  dc.onmessage=receive;
 }
 function opened(){clearTimeout(timer);ws.readyState=1;lastSeen=Date.now()}
 // A saved phone that scans again keeps its seat, if the TV with the code is the one that knows it.
 async function returning(saved){
  const p=peer(),channel=p.createDataChannel('kuttiplay'),early=[];
  let found=false;
  try{
   const result=new Promise(resolve=>{
    channel.onopen=()=>channel.send('c'+code.slice(0,20));
    channel.onclose=()=>resolve(false);
    channel.onmessage=e=>{
     if(e.data==='=here')resolve(true);
     else if(e.data==='=other')resolve(false);
     else early.push(e);
    };
   });
   const request=await call('offer',saved,{sdp:await local(p,await p.createOffer())});
   if(!request)return false;
   let answer;
   for(let n=0;!closed&&!answer&&n<8;n++){await delay(600);answer=await call('receive',saved,{request})}
   if(!answer||closed)return false;
   await p.setRemoteDescription({type:'answer',sdp:answer});
   call('done',saved,{request}).catch(()=>{});
   found=await Promise.race([result,delay(4000)])===true&&!closed;
   if(!found)return false;
   code=token=saved;invitation='';
   history.replaceState(null,'',location.pathname);
   use(p,channel);opened();
   early.forEach(receive);
   return true;
  }catch{return false}finally{if(!found){channel.onclose=null;p.close()}}
 }
 async function connect(){
  let saved='';
  try{saved=localStorage.getItem(storageKey)}catch{}
  if(await outdated(code,saved)||closed)return;
  if(code!==saved&&code!==window.kpSession){
   if(/^[-_a-zA-Z0-9]{24}$/.test(saved)&&await returning(saved))return;
   if(closed)return;
   const fresh=random();
   let slot=await call('claim',fresh,{code});
   if(!slot){paused=true;el('guide').textContent='Koden er udløbet. Åbn Connect på TV’et igen.';throw Error('expired')}
   code=fresh;
   window.kpSession=code;
   token=code;invitation='';
   try{localStorage.setItem(storageKey,code)}catch{}
   history.replaceState(null,'',location.pathname);
  }
  if(closed)return;
  const p=peer();
  use(p,p.createDataChannel('kuttiplay'));
  dc.onopen=opened;
  const sdp=await local(pc,await pc.createOffer());
  if(closed)return;
  const request=await call('offer',code,{sdp});
  if(!request)throw Error('not paired');
  for(let n=0;!closed&&n<19;n++){
   await delay(n<4?600:1400);
   if(closed)return;
   const answer=await call('receive',code,{request});
   if(!answer)continue;
   await pc.setRemoteDescription({type:'answer',sdp:answer});
   call('done',code,{request}).catch(()=>{});
   return;
  }
  ws.close();
 }
 Promise.resolve().then(connect).catch(()=>ws.close());
 return ws;
}
