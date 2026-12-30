'use strict';
// Hosted exclusively in the bundled TV WebView. Never navigate this view to remote code.
const TV17=(()=>{
 const {call,peer,local}=Connect17;
 const peers=new Map(),pending=new Set(),messages={mode:'menu',layout:'null',quiz:'null'},own={}; // own: a private layout per slot
 let key='',invite='',timer,busy=false,again=false,active=true;
 function send(slot,msg){
  const dc=peers.get(slot)?.dc;
  if(dc?.readyState!=='open')return;
  try{
   while(msg.length>8000){
    const len=/[\uD800-\uDBFF]/.test(msg[7999])?7999:8000;
    dc.send('+'+msg.slice(0,len));msg=msg.slice(len);
   }
   dc.send('='+msg);
  }catch{drop(slot)}
 }
 function update(type,data){
  if(type.startsWith('own')){
   const slot=Number(type.slice(3));
   if(own[slot]!==data){own[slot]=data;send(slot,'layout '+data)}
   return;
  }
  if(type==='layout')for(const slot in own)delete own[slot];
  messages[type]=data;
  for(const slot of peers.keys())send(slot,type+' '+data);
 }
 function drop(slot){
  const p=peers.get(slot);
  if(!p)return;
  peers.delete(slot);
  p.pc.close();
  Bridge17.input(slot,'release');
  Bridge17.status(slot,false);
 }
 async function respond(row){
  const {slot,request,offer}=row;
  if(!offer||pending.has(request)||peers.get(slot)?.request===request)return;
  pending.add(request);
  drop(slot);
  const pc=peer(),p={pc,request,remote:row.remote};
  peers.set(slot,p);
  const valid=()=>peers.get(slot)===p;
  const end=()=>{if(valid())drop(slot)};
  const timeout=setTimeout(()=>{if(!p.ready)end()},30000);
  try{
   pc.onconnectionstatechange=()=>{if(['closed','failed'].includes(pc.connectionState))end()};
   pc.ondatachannel=event=>{
    if(!valid()||p.dc||event.channel.label!=='kuttiplay'){event.channel.close();return}
    const dc=p.dc=event.channel;
    dc.onclose=end;
    dc.onopen=()=>{
     if(!valid()||p.ready)return;
     clearTimeout(timeout);p.ready=true;
     send(slot,'hello '+slot+' '+messages.mode);
     send(slot,'layout '+(own[slot]??messages.layout));
     if(messages.quiz!=='null')send(slot,'quiz '+messages.quiz);
     Bridge17.status(slot,true);
    };
    if(dc.readyState==='open')dc.onopen();
    let last=0,count=0;
    dc.onmessage=({data})=>{
     if(!valid()||typeof data!=='string'||data.length>24)return;
     if(Date.now()-last>=1000){last=Date.now();count=0}
     if(++count>40)return;
     if(data==='ping')send(slot,'mode '+messages.mode);
     else if(data[0]==='c')send(slot,invite&&data.slice(1)===invite.slice(0,20)?'here':'other');
     else Bridge17.input(slot,data);
    };
   };
   await pc.setRemoteDescription({type:'offer',sdp:offer});
   const sdp=await local(pc,await pc.createAnswer());
   if(valid()&&!await call('answer',key,{request,sdp}))end();
  }catch{end()}finally{pending.delete(request)}
 }
 async function listen(){
  if(!active||!key)return;
  clearTimeout(timer);
  if(busy){again=true;return}
  busy=true;
  try{
   const rows=await call('listen',key);
   if(Array.isArray(rows)){
    for(const row of rows){
     if(!Bridge17.accept(row.slot,row.remote))continue;
     if(row.offer)respond(row).catch(()=>{});
    }
   }
  }catch{}finally{
   busy=false;
   timer=setTimeout(listen,again?50:invite?1100:peers.size?9000:4800);
   again=false;
  }
 }
 async function open(code,slot){
  invite=code;
  try{
   const pin=await call('display',key,{code,slot});
   if(!pin)throw Error();
   if(invite!==code){call('cancel',key,{code}).catch(()=>{});return}
   Bridge17.showPin(code,pin);listen();
  }catch{if(invite===code)Bridge17.failed()}
 }
 function cancel(){
  const code=invite;invite='';
  if(code)call('cancel',key,{code}).catch(()=>{});
 }
 async function forget(slot,remote){
  try{
   if(!await call('forget',key,{remote}))throw Error();
   send(slot,'forgotten');drop(slot);
   Bridge17.forgot(slot,remote);
  }catch{Bridge17.failed()}
 }
 return {init(secret,watch){key=secret;if(watch)listen()},update,open,cancel,forget};
})();
