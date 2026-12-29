// Only declarative profiles travel from a game to the phone.
const remote=(()=>{
 const art={numbers:0,balloons:1,stars:2,gems:3};
 const effects={tap:[390,220,.065],pop:[360,1040,.1],swoosh:[170,770,.16],spark:[930,1400,.09],glass:[1400,950,.13]};
 let state=null,manual=false,game='',jump=false,muted=false,audio,cleanup,epoch=0;
 const grid=el('tiles'),tools=el('tools'),controls=document.querySelector('.controls');
 // One mask keeps simultaneous directions and actions in sync.
 const pad=document.createElement('section');
 pad.id='arcadePad';pad.hidden=true;
 pad.innerHTML=`<style>
 #arcadePad{flex:1;display:grid;align-content:center;justify-items:center;gap:4vmin;touch-action:none}
 #arcadePad div{display:flex;gap:3vmin}
 #arcadePad button{width:min(25vw,17dvh);height:min(25vw,17dvh);border-radius:30%;font-size:clamp(18px,5vmin,30px);background:#334674;box-shadow:0 6px #152348;touch-action:none}
 #arcadePad .jumpKey{background:#75f5cb;color:#102537;box-shadow:0 6px #239c90}
 #arcadePad .runKey{background:#ffcf61;color:#352451;box-shadow:0 6px #be753b}
 #arcadePad .smallKey{height:44px;width:110px;border-radius:22px;font-size:16px;box-shadow:none;background:#ffffff20}
 #arcadePad button.held{transform:translateY(5px);box-shadow:none;filter:brightness(.86)}
 @media(orientation:landscape){#arcadePad{grid-template-columns:1fr 1fr;align-items:center;gap:2vmin}#arcadePad button{width:min(12vw,22dvh);height:min(12vw,22dvh)}#arcadePad div:last-child{grid-column:span 2}}
 </style><div><button data-bit="1" aria-label="Venstre">◀</button><button data-bit="4" aria-label="Ned">▼</button><button data-bit="2" aria-label="Højre">▶</button></div>
 <div><button data-bit="16" class="runKey">Løb</button><button data-bit="8" class="jumpKey">Hop</button></div>
 <div><button data-bit="32" class="smallKey">Start</button><button data-bit="64" class="smallKey">Pause</button></div>`;
 controls.before(pad);
 const fingers=new Map();
 let refresh;
 function sendMask(){
  if(!state||pad.hidden)return;
  let mask=0;
  for(const key of fingers.values())mask|=Number(key.dataset.bit);
  send('p'+state.round+':'+mask);
  clearInterval(refresh);
  if(mask)refresh=setInterval(sendMask,200);
 }
 function clearPad(){
  clearInterval(refresh);
  for(const key of fingers.values())key.classList.remove('held');
  if(fingers.size){fingers.clear();sendMask()}
 }
 for(const key of pad.querySelectorAll('button')){
  key.onpointerdown=e=>{
   if(pad.hidden||!state)return;
   e.preventDefault();
   if(key.dataset.bit==='64'){clearPad();send('p'+state.round+':64');return}
   key.setPointerCapture(e.pointerId);
   fingers.set(e.pointerId,key);key.classList.add('held');sendMask();
  };
  key.onpointerup=key.onpointercancel=key.onlostpointercapture=e=>{
   if(!fingers.delete(e.pointerId))return;
   if(![...fingers.values()].includes(key))key.classList.remove('held');
   sendMask();
  };
 }
 function color(v,f){return /^#[0-9a-f]{6}$/i.test(v)?v:f}
 function sound(){
  const fx=effects[state?.profile.sound];
  if(muted||!Array.isArray(fx))return;
  try{
   audio??=new (window.AudioContext||window.webkitAudioContext)();
   if(audio.state==='suspended')audio.resume().catch(()=>{});
   const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
   osc.frequency.setValueAtTime(fx[0],t);
   osc.frequency.exponentialRampToValueAtTime(fx[1],t+fx[2]);
   gain.gain.setValueAtTime(.001,t);
   gain.gain.exponentialRampToValueAtTime(.075,t+.006);
   gain.gain.exponentialRampToValueAtTime(.001,t+fx[2]);
   osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+fx[2]);
  }catch{}
 }
 function stop(){
  clearPad();
  window.kuttiSpeech?.stop();
  window.kuttiDraw?.stop();
  epoch++;cleanup?.();cleanup=null;
  for(const b of tools.querySelectorAll('[data-sensor]'))b.setAttribute('aria-pressed','false');
 }
 async function sensor(button,type){
  const was=button.getAttribute('aria-pressed')==='true';
  stop();
  if(was)return;
  const id=epoch;
  let last=0;
  function trigger(key){
   if(id!==epoch||Date.now()-last<650||document.hidden||!el('quiz').hidden||manual||document.querySelector('dialog[open]'))return;
   last=Date.now();send(key);if(key==='ok')send('release');
  }
  try{
   if(type==='tilt'){
    const api=window.DeviceOrientationEvent;
    if(api.requestPermission&&await api.requestPermission()!=='granted')throw Error();
    if(epoch!==id)return;
    let zero,armed=true;
    const move=e=>{
     if(e.gamma==null)return;
     zero??=e.gamma;
     const delta=e.gamma-zero;
     if(Math.abs(delta)<9)armed=true;
     if(armed&&Math.abs(delta)>24){armed=false;trigger(delta>0?'right':'left')}
    };
    addEventListener('deviceorientation',move);
    cleanup=()=>removeEventListener('deviceorientation',move);
   }else{
    const ctx=new AudioContext();
    let stream,raf;
    const close=()=>{cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());ctx.close().catch(()=>{})};
    cleanup=close;
    await ctx.resume();
    if(epoch!==id)return;
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if(epoch!==id){stream.getTracks().forEach(t=>t.stop());return}
    const meter=ctx.createAnalyser();
    meter.fftSize=512;
    ctx.createMediaStreamSource(stream).connect(meter);
    const data=new Float32Array(512);
    let armed=true;
    const listen=()=>{
     meter.getFloatTimeDomainData(data);
     const level=Math.sqrt(data.reduce((s,n)=>s+n*n,0)/data.length);
     if(level<.04)armed=true;
     if(armed&&level>.22){armed=false;trigger('ok')}
     raf=requestAnimationFrame(listen);
    };
    listen();
   }
   button.setAttribute('aria-pressed','true');
  }catch{if(epoch===id){stop();el('hint').textContent='Ingen adgang · brug knapperne'}}
 }
 function panel(p){
  tools.querySelectorAll('[data-sensor]').forEach(b=>b.remove());
  el('sound').hidden=!Array.isArray(effects[p.sound]);
  if(isSecureContext&&Array.isArray(p.sensors)){
   for(const type of ['tilt','loud']){
    if(!p.sensors.includes(type)||!(type==='tilt'?window.DeviceOrientationEvent:navigator.mediaDevices?.getUserMedia))continue;
    const b=document.createElement('button');b.dataset.sensor=type;
    b.textContent=type==='tilt'?'Vip':'Mikrofon';
    b.onclick=()=>sensor(b,type);
    tools.append(b);
   }
  }
 }
 function paint(){
  const p=state?.profile||{};
  const theme=['jungle','numbers','balloons','stars','gems'].includes(p.theme)?p.theme:'home';
  const root=document.body;
  root.dataset.theme=theme;
  root.style.setProperty('--glow',color(p.background,'#154261'));
  root.style.setProperty('--accent',color(p.accent,'#61eed2'));
  root.style.setProperty('--base',color(p.base,'#102535'));
  el('gameTitle').textContent=String(p.title||titles[game]||'Forside').slice(0,42);
  el('scene').replaceChildren();
  if(Object.prototype.hasOwnProperty.call(art,theme)){
   const svg=royalCover(art[theme]).firstElementChild;
   svg.setAttribute('viewBox','40 0 380 200');
   el('scene').append(svg);
  }
  panel(p);
 }
 function render(){
  const p=state?.profile||{},items=state?.items||[],quiz=!el('quiz').hidden;
  const tiles=!!items.length&&['numbers','balloons','stars','gems'].includes(p.layout);
  const solo=jump&&p.layout==='jump';
  grid.hidden=quiz||manual||!tiles;
  const speech=window.kuttiSpeech?.render(quiz?null:state);
  const drawing=window.kuttiDraw?.render(quiz?null:state);
  const party=kuttiParty.render(quiz?null:state);
  pad.hidden=quiz||game!=="regneliv"||p.layout!=="arcade";
  controls.hidden=!pad.hidden||quiz||!grid.hidden||!!speech||!!drawing||party;
  controls.classList.toggle('solo',solo&&!manual);
  el('toggle').hidden=quiz||!(tiles||solo);
  el('toggle').textContent=manual?'Spil':'Pile';
  tools.hidden=quiz||party||(!tiles&&!solo&&!state);
  el('hint').hidden=!tools.hidden;
  if(grid.hidden)return;
  if(grid.dataset.round===String(state.round)&&grid.dataset.kind===p.layout)return;
  grid.dataset.round=state.round;
  grid.dataset.kind=p.layout;
  grid.style.setProperty('--cols',Math.min(items.length,items.length<=4?2:items.length===10?5:items.length<=9?3:items.length<=16?4:5));
  grid.style.setProperty('--wide',Math.min(items.length,items.length<=6?6:items.length<=12?Math.ceil(items.length/2):Math.ceil(items.length/3)));
  grid.replaceChildren();
  const ticket=state.round;
  items.forEach((v,i)=>{
   const b=document.createElement('button');
   b.textContent=String(v).slice(0,10);
   b.style.setProperty('--i',i%5);
   b.onclick=()=>{if(state?.round===ticket){sound();send('p'+ticket+':'+i)}};
   grid.append(b);
  });
 }
 function layout(data){
  if(data&&(data.game!==game||data.profile?.version!==1||!Array.isArray(data.items)||data.items.length>30||!Number.isSafeInteger(data.round)))return;
  const changed=!data||!state||JSON.stringify(state.profile)!==JSON.stringify(data.profile);
  if(state?.round!==data?.round)clearPad();
  state=data;
  if(changed){manual=false;stop();paint()}
  render();
 }
 function mode(value){
  const next=value.split(':')[0],h=value==='hej-banan:hop';
  if(game!==next){
   game=next;manual=false;state=null;stop();paint();
   if(game!=='hej-banan'&&!el('quiz').hidden)showQuiz(null);
  }
  if(jump!==h){manual=false;stop()}
  jump=h;
  const label=h?'HOP':'OK';
  if(el('action').textContent!==label)el('action').textContent=label;
  el('action').classList.toggle('jump',h);
  el('hint').textContent=!el('quiz').hidden?'Tryk på ordet for lyd på TV':game==='menu'?'Vælg med pilene':'Vælg med OK';
  render();
 }
 el('toggle').onclick=()=>{stop();manual=!manual;render()};
 el('sound').onclick=()=>{
  muted=!muted;
  el('sound').textContent=muted?'Lyd fra':'Lyd til';
  el('sound').setAttribute('aria-pressed',String(!muted));sound();
 };
 addEventListener('pagehide',stop);
 return {layout,mode,stop,sound};
})();
