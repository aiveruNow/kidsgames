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
 body.retroPlay{background:linear-gradient(155deg,#252934,#0c1018)}
 .retroPlay #banner,.retroPlay #hint{display:none!important}
 #arcadePad{flex:1;min-height:0;display:grid;place-items:center;touch-action:none;width:100%;user-select:none;-webkit-touch-callout:none}
 #arcadePad .shell{width:min(100%,155dvh,940px);height:min(57vw,64dvh,450px);background:#252528;box-shadow:inset 0 0 0 1.7vmin #dfded7,0 1.1vmin #87888a,0 3vmin 4vmin #0006;display:grid;grid-template-columns:37% 26% 37%;grid-template-rows:28% 72%;align-items:center;justify-items:center;border-radius:3vmin;position:relative}
 #arcadePad em{grid-column:3;color:#ff4543;font:bold italic clamp(15px,4.7vmin,32px) system-ui;letter-spacing:-.04em}
 #arcadePad button{touch-action:none;padding:0;border:0;border-radius:0;color:#fff;box-shadow:none;background:none;transform:none;font:bold clamp(13px,3.8vmin,26px) system-ui}
 #arcadePad .cross{grid-area:1/1/3/2;position:relative;width:min(28vw,43dvh,242px);aspect-ratio:1;margin-top:12%}
 #arcadePad .cross:before,#arcadePad .cross:after{content:'';position:absolute;inset:0;background:#e5e3db;clip-path:polygon(32% 0,68% 0,68% 32%,100% 32%,100% 68%,68% 68%,68% 100%,32% 100%,32% 68%,0 68%,0 32%,32% 32%)}
 #arcadePad .cross:after{inset:2.5%;background:radial-gradient(circle,#08090b 0 13%,#35363a 14%,#101013 18%);pointer-events:none}
 #arcadePad .cross button{position:absolute;width:43%;height:43%;z-index:2;color:#8e9096;font-size:5vmin}
 #arcadePad .cross .held{color:white;text-shadow:0 0 12px white}
 #arcadePad .left{top:29%;left:-4%}#arcadePad .right{top:29%;right:-4%}#arcadePad .down{bottom:-4%;left:29%}#arcadePad .up{top:-4%;left:29%}
 #arcadePad .middle{grid-area:1/2/3/3;width:100%;height:92%;background:repeating-linear-gradient(#777779 0 11%,transparent 11% 15%);display:flex;align-items:center;padding-top:12%}
 #arcadePad .middle button{width:50%;height:clamp(50px,15vmin,95px);background:#dad9d2;color:#a41b28;font:900 clamp(10px,2.7vmin,20px) monospace;text-transform:uppercase}
 #arcadePad .middle button:after{content:'';width:68%;height:3.4vmin;border-radius:2vmin;background:#1f1f22;box-shadow:0 .6vmin #888}
 #arcadePad .middle button.held:after{transform:translateY(.5vmin);box-shadow:none}
 #arcadePad .actions{grid-area:2/3;display:flex;gap:2vmin}
 #arcadePad .actions button{width:min(13vw,20dvh,122px);height:auto;gap:2vmin}
 #arcadePad .actions b{width:100%;aspect-ratio:1;background:radial-gradient(circle at 50% 50%,#ff5750,#df102a 63%,#8c0f1b 65% 69%,#e0dfd9 70%);display:grid;place-items:center;font-size:6vmin;border-radius:10%;text-shadow:0 2px #911}
 #arcadePad .actions .held b{transform:translateY(.65vmin);filter:brightness(.76)}
 @media(orientation:portrait){
 #arcadePad .shell{height:min(109vw,64dvh);grid-template-columns:50% 50%;grid-template-rows:22% 52% 26%}
 #arcadePad em{grid-area:1/1/2/3;font-size:6vmin}
 #arcadePad .cross{grid-area:2/1;width:min(37vw,27dvh);margin:0}
 #arcadePad .actions{grid-area:2/2;transform:rotate(-8deg)}
 #arcadePad .actions button{width:min(18vw,13dvh);transform:rotate(8deg)}
 #arcadePad .actions .jumpKey{margin-top:-4vw}
 #arcadePad .middle{grid-area:3/1/4/3;width:56%;padding:0;background:none;align-self:start}
 #arcadePad .middle button{font-size:3.4vw;border-radius:1vw}
 }
 </style><div class="shell"><em>Regneliv</em><div class="cross"><button class="left" data-bit="1" aria-label="Venstre">◀︎</button><button class="up" data-bit="8" aria-label="Hop">▲</button><button class="down" data-bit="4" aria-label="Ned">▼</button><button class="right" data-bit="2" aria-label="Højre">▶︎</button></div>
 <div class="middle"><button data-bit="64">Pause</button><button data-bit="32">Start</button></div>
 <div class="actions"><button data-bit="16" class="runKey"><b>B</b>Løb</button><button data-bit="8" class="jumpKey"><b>A</b>Hop</button></div></div>`;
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
  document.body.classList.toggle('retroPlay',!pad.hidden);
  controls.hidden=!pad.hidden||quiz||!grid.hidden||!!speech||!!drawing||party;
  controls.classList.toggle('solo',solo&&!manual);
  el('toggle').hidden=quiz||!(tiles||solo);
  el('toggle').textContent=manual?'Spil':'Pile';
  tools.hidden=!pad.hidden||quiz||party||(!tiles&&!solo&&!state);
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
