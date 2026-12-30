// Keep each remote credential on this browser. Never publish a list of household devices.
const screens=new Map(), picker=el('picker'), listKey='kp.screens.v1';
let refreshTimer,joining=false;
function remember(key,info){
 if(!/^[a-zA-Z0-9_-]{24}$/.test(key))return;
 let row=screens.get(key);
 if(!row){
  row={key,name:'TV '+(screens.size+1)};
  screens.set(key,row);
 }
 if(info)row.id=info.id;
 saveScreens();
 return row;
}
function saveScreens(){
 try{localStorage.setItem(listKey,JSON.stringify([...screens.values()].map(({key,name,id})=>({key,name,id}))))}catch{}
}
try{
 for(const item of JSON.parse(localStorage.getItem(listKey)||'[]')){
  if(/^[a-zA-Z0-9_-]{24}$/.test(item.key)&&typeof item.name==='string')screens.set(item.key,item);
 }
 remember(localStorage.getItem(storageKey)||'');
}catch{}
function pickScreen(key){
 picker.close();
 window.kpSession=token=key;invitation='';
 findTV();
}
function renderScreens(){
 const rows=[];
 for(const row of screens.values()){
  const wrap=document.createElement('div'),select=document.createElement('button'),edit=document.createElement('button'),state=document.createElement('small');
  wrap.className='tvRow';select.className='tvPick';
  select.textContent=row.name;
  const active=row.key===token&&document.body.classList.contains('online');
  state.textContent=active?'Forbundet':row.status||'Tjekker …';
  if(active||row.status==='Tilgængelig')state.dataset.live='';
  select.append(state);
  select.onclick=()=>active?picker.close():pickScreen(row.key);
  edit.textContent='✎';edit.setAttribute('aria-label','Omdøb '+row.name);
  edit.onclick=()=>{
   const value=prompt('Navn på TV',row.name)?.trim().slice(0,32);
   if(value){row.name=value;saveScreens();renderScreens()}
  };
  wrap.append(select,edit);rows.push(wrap);
 }
 el('tvRows').replaceChildren(...rows);
}
async function refreshScreens(){
 clearTimeout(refreshTimer);
 await Promise.all([...screens.values()].map(async row=>{
  try{
   const info=await Connect17.call('screen',row.key);
   if(!info){
    if(row.key!==token||!document.body.classList.contains('online'))screens.delete(row.key);
    return;
   }
   row.id=info.id;row.status=info.online?'Tilgængelig':'Offline';
  }catch{row.status='Status ukendt'}
 }));
 saveScreens();
 if(picker.open){showMetrics();renderScreens();refreshTimer=setTimeout(refreshScreens,5500)}
}
function chooseTV(){
 el('tvNote').textContent='';el('tvPin').value='';
 remote.stop();send('release');renderScreens();picker.showModal();el('tvClose').focus();refreshScreens();
}
el('tvOpen').onclick=el('tvChoose').onclick=chooseTV;
el('tvClose').onclick=()=>picker.close();
picker.onclose=()=>clearTimeout(refreshTimer);
el('tvScan').onclick=()=>{picker.close();el('scan').click()};
el('tvPair').onsubmit=async e=>{
 e.preventDefault();
 if(joining)return;
 const pin=el('tvPin').value.replace(/\s/g,''),note=el('tvNote');
 if(!/^\d{8}$/.test(pin)){note.textContent='Indtast alle 8 cifre.';return}
 joining=true;el('tvJoin').disabled=true;note.textContent='Tjekker koden …';
 try{
  const fresh=Connect17.random();
  const result=await Connect17.call('join_pin',fresh,{pin,known:[...screens.values()].map(r=>r.id).filter(Boolean)});
  if(result==='limited'){note.textContent='For mange forsøg. Vent et minut.';return}
  if(!result){el('tvPin').select();note.textContent='Koden er forkert eller udløbet. Se koden på TV’et.';return}
  const row=result.existing?[...screens.values()].find(r=>r.id===result.existing):remember(fresh,result);
  if(row&&picker.open)pickScreen(row.key);
 }catch{note.textContent='Kunne ikke tjekke koden. Prøv igen.'}
 finally{joining=false;el('tvJoin').disabled=false}
};
el('tvShowCode').onclick=()=>{
 if(socket?.readyState!==1)return;
 send('release');
 send('showpin');
 picker.close();
};

let dialing=0,connectedIn=0,retries=0,backgroundTimer,probeTimer;
async function showMetrics(){
 if(!el('tvStats').open)return;
 const current=socket;
 let info;
 try{info=await current?.stats?.()}catch{}
 if(current!==socket)return;
 const parts=[document.body.classList.contains('online')?(info?.type==='host'?'Direkte':'WebRTC'):'Afbrudt'];
 if(Number.isFinite(info?.rtt))parts.push('Ping '+Math.round(info.rtt*1000)+' ms');
 if(connectedIn)parts.push('Seneste forbindelse '+(connectedIn/1000).toFixed(1)+' s');
 parts.push('Nye forsøg '+retries);
 el('tvMetrics').textContent=parts.join(' · ');
}
el('tvStats').ontoggle=showMetrics;
el('tvPin').oninput=e=>{
 const digits=e.target.value.replace(/[^0-9]/g,'').slice(0,8);
 e.target.value=digits.length>4?digits.slice(0,4)+' '+digits.slice(4):digits;
 if(digits.length===8&&!joining)el('tvPair').requestSubmit();
};
if(!token&&screens.size===1){token=screens.keys().next().value;window.kpSession=token}
