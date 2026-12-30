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
 .duelWait #tools,.duelWait #hint,.duelWait footer,.duelWait #playIcon,.duelWait #tiles{display:none!important}
 .duelWait #banner{position:static;transform:none;width:100%;margin:auto;justify-content:center;flex-direction:column;min-height:38dvh}
 .duelWait #banner:after{content:"Vent på din tur";color:#ffd35b;font-size:5vmin}
 .duelWait #gameTitle{max-width:100%;font-size:7vmin}
 .duelPick #tiles[data-kind=numbers]{grid-template-columns:repeat(2,1fr);gap:2vmin}
 .duelPick #tiles[data-kind=numbers] button{font-size:min(7vw,7dvh);border-radius:16px}
 .duelPick #tiles button:last-child{grid-column:1/-1;background:#ffd35b;color:#19203e;font-size:min(5vw,5dvh)}
 .duelActive #arcadePad em{font-size:min(4vw,5vmin)}
 body.mathTurn{background:radial-gradient(ellipse at 50% 40%,#293968,#10162c 74%)}
 .mathTurn #banner,.mathTurn #tools,.mathTurn #hint{display:none!important}
 .mathTurn #tiles[data-kind=numbers]{flex:1;align-content:center;justify-items:center;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:auto;gap:clamp(10px,3vmin,26px);max-height:none;max-width:760px;width:100%;margin:auto;padding:0 1vmin}
 .mathTurn #tiles .equation,.mathTurn #tiles output{grid-column:1/-1;text-align:center}
 .mathTurn #tiles .equation{font:900 min(17vw,12dvh) monospace;color:#fff9dd;text-shadow:0 .06em #805475;line-height:1.2;margin-bottom:3vmin}
 .equation:before{content:'♥  VIND ET LIV';display:block;color:#ffda70;letter-spacing:.13em;font:bold clamp(14px,4vmin,24px) monospace;text-shadow:none;margin-bottom:2vmin}
 .mathTurn #tiles output{color:#e1e9ff;font-weight:800;font-size:clamp(15px,4.6vmin,28px);margin-top:3vmin}
 .mathTurn #tiles[data-kind=numbers] button:nth-child(n){grid-column:auto;width:100%;height:min(29vw,23dvh,158px);max-height:none;--face:#ffd35b;--edge:#ae561b;color:#34213a;background:linear-gradient(160deg,#fff3,transparent 58%),var(--face);border-radius:clamp(11px,3.8vmin,24px);border:2px solid #fff9;font:900 min(12vw,12dvh,78px) monospace;text-shadow:0 2px #fff4;box-shadow:inset 0 4px #fff5,0 7px var(--edge),0 11px #090e23;transition:transform 85ms ease-out,box-shadow 85ms;touch-action:manipulation;animation:tileIn .22s ease-out backwards;animation-delay:calc(var(--i)*40ms)}
 .mathTurn #tiles[data-kind=numbers] button:is(:active,.pushed){transform:translateY(6px) scale(.96);box-shadow:inset 0 2px #0001,0 2px var(--edge),0 4px #090e23}
 .mathTurn #tiles[data-kind=numbers] button.win{--face:#68edb2;--edge:#148061;animation:reward .44s ease-out}
 .mathTurn #tiles[data-kind=numbers] button.miss{--face:#ff8084;--edge:#ac364f;animation:wobble .32s ease-out}
 .mathTurn #tiles[data-kind=numbers] button.dim{opacity:.48}
 @keyframes tileIn{from{opacity:0;transform:translateY(10px)}}
 @keyframes reward{35%{transform:translateY(-8px) scale(1.05)}70%{transform:translateY(2px)}}
 @keyframes wobble{20%,60%{transform:translateX(-4px)}40%,80%{transform:translateX(4px)}}
 @media(orientation:landscape){
 .mathTurn #tiles[data-kind=numbers]{width:75%;gap:2.6vmin 5vmin}
 .mathTurn #tiles .equation{font-size:11dvh;margin:0}
 .mathTurn #tiles output{margin-top:2vmin}
 .equation:before{margin-bottom:1vmin}
 }
 @media(prefers-reduced-motion:reduce){.mathTurn #tiles button{animation:none!important;transition:none!important}}
 body.retroPlay{background:linear-gradient(155deg,#252934,#0c1018)}
 .retroPlay #banner,.retroPlay #hint{display:none!important}
 #arcadePad{flex:1;min-height:0;display:grid;place-items:center;touch-action:none;width:100%;user-select:none;-webkit-touch-callout:none}
 .retroPlay main{overscroll-behavior:none;touch-action:none;-webkit-text-size-adjust:100%}
 .retroPlay main.padFit{position:fixed;top:0;left:0;width:100%;max-width:none;transform-origin:0 0;transform:translate(var(--pad-x),var(--pad-y)) scale(var(--pad-scale))}
 .retroPlay #arcadePad{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
 .retroPlay #arcadePad .shell{min-width:0;min-height:0}
 #arcadePad .shell{width:100%;height:min(64dvh,480px);max-height:100%;border-radius:4vmin;background:linear-gradient(155deg,#36363b,#1b1b20);box-shadow:inset 0 0 0 1.1vmin #dfded7,0 .75vmin #87888a,0 3vmin 4vmin #0006;display:grid;grid-template-columns:37% 26% 37%;align-items:center;justify-items:center}
 #arcadePad button{touch-action:none;padding:0;border:0;border-radius:0;color:white;box-shadow:none;background:none;transform:none;font:bold clamp(14px,4vmin,25px) system-ui}
 #arcadePad .stick{position:relative;width:min(30vw,52dvh,275px);aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#121216 45%,#212126 62%,#111115 63% 65%,#55555b 66%,#16161a 69%);box-shadow:0 2px 2px #ffffff38,inset 0 3px 4px #000;touch-action:none}
 #arcadePad .stick i{position:absolute;inset:23%;border-radius:50%;pointer-events:none;background:radial-gradient(circle at 54% 60%,#37373d 20%,#2b2b30 50%,#49494e 57%,#626268 62%,#151519 68%);box-shadow:0 1.4vmin 2vmin #000b;transition:transform .12s ease-out}
 #arcadePad .stick.active i{transition:none;box-shadow:0 .6vmin 1.5vmin #000c,0 0 0 2px #ff5750}
 #arcadePad .stick span{position:absolute;inset:6%;transform:rotate(var(--angle));pointer-events:none}
 #arcadePad .stick span:before{content:'';display:block;margin:auto;width:9%;height:6%;background:#c1c1c6;clip-path:polygon(50% 0,100% 100%,0 100%)}
 #arcadePad .stick span.lit:before{background:#ff554f}
 #arcadePad .middle{display:grid;width:100%;grid-template-columns:1fr 1fr;gap:3vmin 1.8vmin;align-items:center}
 #arcadePad em{grid-column:span 2;text-align:center;color:#ff5750;font:900 italic clamp(18px,6vmin,38px) system-ui;letter-spacing:-.05em}
 #arcadePad .middle button{height:max(46px,13vmin);background:#dad9d2;border-radius:1.6vmin;color:#871624;font:900 clamp(11px,3vmin,20px) monospace;text-transform:uppercase}
 #arcadePad .middle button:after{content:'';width:65%;height:3vmin;border-radius:2vmin;background:#1f1f22;box-shadow:0 .5vmin #888}
 #arcadePad .middle button.held:after,#arcadePad .middle button:active:after{transform:translateY(.5vmin);box-shadow:none}
 #arcadePad .actions{display:flex;align-items:center;gap:min(4vw,8dvh)}
 #arcadePad .actions button{width:min(12vw,23dvh,120px);gap:1.6vmin}
 #arcadePad .runKey{margin-top:11vmin}
 #arcadePad .jumpKey{margin-bottom:11vmin}
 #arcadePad .actions b{width:100%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 42% 32%,#ff6358,#e10b23 65%,#99091c);box-shadow:0 1vmin #760514,0 .5vmin 0 1.5vmin #111115,0 .6vmin 0 1.7vmin #69696c;display:grid;place-items:center;font-size:7vmin;text-shadow:0 2px #911;pointer-events:none}
 #arcadePad .actions .held b{transform:translateY(.8vmin);filter:brightness(.76)}
 @media(orientation:portrait){
 #arcadePad .shell{height:min(118vw,65dvh);grid-template-columns:51% 49%;grid-template-rows:33% 67%}
 #arcadePad .middle{grid-area:1/1/2/3;width:58%;gap:2vmin 5vmin}
 #arcadePad .stick{width:min(39vw,28dvh)}
 #arcadePad .actions{flex-direction:column-reverse;gap:min(4vw,2.4dvh)}
 #arcadePad .actions button{width:min(18vw,11dvh);margin:0;gap:1.5vmin}
 #arcadePad .actions .jumpKey{margin-left:14vw}
 #arcadePad .actions .runKey{margin-right:14vw}
 }
 </style><div class="shell"><div class="stick" role="group" aria-label="Joystick. Træk til siden for at gå, op for at hoppe og ned for at dukke."><span style="--angle:0deg"></span><span style="--angle:90deg"></span><span style="--angle:180deg"></span><span style="--angle:270deg"></span><i></i></div>
 <div class="middle"><em>Regneliv</em><button data-bit="64">Pause</button><button data-bit="32">Start</button></div>
 <div class="actions"><button data-bit="16" class="runKey"><b>B</b>Løb</button><button data-bit="8" class="jumpKey"><b>A</b>Hop</button></div></div>`;
 controls.before(pad);
 // During gameplay both thumbs belong to the controller. Leave other pages zoomable.
 const viewport=window.visualViewport;
 const surface=pad.closest('main');
 let fitFrame=0;
 function fitPad(){
  fitFrame=0;
  if(pad.hidden||!viewport||viewport.scale<=1.01){
   surface.classList.remove('padFit');
   return;
  }
  const scale=Math.min(1,viewport.width/document.documentElement.clientWidth,viewport.height/surface.offsetHeight);
  surface.style.setProperty('--pad-x',viewport.offsetLeft+'px');
  surface.style.setProperty('--pad-y',viewport.offsetTop+'px');
  surface.style.setProperty('--pad-scale',scale);
  surface.classList.add('padFit');
  if(owner!==null)box=stick.getBoundingClientRect();
 }
 function requestFit(){
  if(!fitFrame)fitFrame=requestAnimationFrame(fitPad);
 }
 viewport?.addEventListener('resize',requestFit);
 viewport?.addEventListener('scroll',requestFit);
 window.addEventListener('resize',requestFit);
 window.addEventListener('pageshow',requestFit);
 function guardGesture(e){
  if(!pad.hidden&&surface.contains(e.target)&&e.cancelable)e.preventDefault();
 }
 for(const type of ['gesturestart','gesturechange','dblclick']){
  surface.addEventListener(type,guardGesture,{passive:false});
 }
 surface.addEventListener('touchmove',e=>{
  if(e.touches.length>1)guardGesture(e);
 },{passive:false});
 const fingers=new Map();
 const stick=pad.querySelector('.stick'),cap=stick.querySelector('i'),arrows=stick.querySelectorAll('span');
 let owner=null,box,axis=0;
 function center(){
  owner=null;axis=0;stick.classList.remove('active');cap.style.transform='';
  arrows.forEach(a=>a.classList.remove('lit'));
 }
 function move(e){
  if(e.pointerId!==owner)return;
  const r=box.width/2,x=(e.clientX-box.left)/r-1,y=(e.clientY-box.top)/r-1;
  const length=Math.hypot(x,y),scale=r*.42/Math.max(.42,length);
  cap.style.transform='translate('+x*scale+'px,'+y*scale+'px)';
  let bits=0;
  if(length>(axis ? .14 : .21)){
   if(Math.abs(x)>length*.45)bits|=x<0?1:2;
   if(y< -length*.66)bits|=8;
   if(y>length*.8)bits|=4;
  }
  if(bits===axis)return;
  axis=bits;
  arrows.forEach((a,i)=>a.classList.toggle('lit',!!(bits&[8,2,4,1][i])));
  sendMask();
 }
 stick.onpointerdown=e=>{
  if(owner!==null||pad.hidden||!state)return;
  e.preventDefault();stick.setPointerCapture(e.pointerId);
  owner=e.pointerId;box=stick.getBoundingClientRect();stick.classList.add('active');move(e);
 };
 stick.onpointermove=move;
 stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
  if(owner===e.pointerId){center();sendMask()}
 };
 window.addEventListener('blur',clearPad);
 window.addEventListener('orientationchange',clearPad);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearPad()});
 let refresh;
 function sendMask(){
  if(!state||pad.hidden)return;
  let mask=axis;
  for(const key of fingers.values())mask|=Number(key.dataset.bit);
  send('p'+state.round+':'+mask);
  clearInterval(refresh);
  if(mask)refresh=setInterval(sendMask,200);
 }
 function clearPad(){
  clearInterval(refresh);
  for(const key of fingers.values())key.classList.remove('held');
  const moving=axis||fingers.size;center();fingers.clear();if(moving)sendMask()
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
  document.body.classList.toggle('retroPlay',!pad.hidden);requestFit();
  controls.hidden=!pad.hidden||quiz||!grid.hidden||!!speech||!!drawing||party;
  controls.classList.toggle('solo',solo&&!manual);
  el('toggle').hidden=quiz||!(tiles||solo);
  el('toggle').textContent=manual?'Spil':'Pile';
  tools.hidden=!pad.hidden||quiz||party||(!tiles&&!solo&&!state);
  el('hint').hidden=!tools.hidden;
  const reg=game==='regneliv'
  document.body.classList.toggle('duelWait',reg&&!!p.waiting)
  document.body.classList.toggle('duelPick',reg&&items.length===5)
  document.body.classList.toggle('duelActive',reg&&!!p.duel)
  pad.querySelector('em').textContent=reg&&p.duel?'P'+p.seat+' · Din tur':'Regneliv'
  const math=game==='regneliv'&&!grid.hidden&&p.layout==='numbers'&&items.length===3;
  document.body.classList.toggle('mathTurn',math);
  if(grid.hidden)return;
  if(grid.dataset.round===String(state.round)&&grid.dataset.kind===p.layout)return;
  grid.dataset.round=state.round;
  grid.dataset.kind=p.layout;
  grid.style.setProperty('--cols',Math.min(items.length,items.length<=4?2:items.length===10?5:items.length<=9?3:items.length<=16?4:5));
  grid.style.setProperty('--wide',Math.min(items.length,items.length<=6?6:items.length<=12?Math.ceil(items.length/2):Math.ceil(items.length/3)));
  grid.replaceChildren();
  const ticket=state.round;
  const result=math&&p.result;
  let waiting=false;
  if(math){
   const sum=document.createElement('div');
   sum.className='equation';sum.textContent=p.title;grid.append(sum);
  }
  items.forEach((v,i)=>{
   const b=document.createElement('button');
   b.textContent=String(v).slice(0,10);
   b.style.setProperty('--i',i%5);
   if(result){
    b.className=i===result.correct?'win':i===result.picked?'miss':'dim';
    b.setAttribute('aria-disabled','true');
   }else{
    if(math){
     b.onpointerdown=()=>b.classList.add('pushed');
     b.onpointercancel=b.onpointerleave=b.onpointerup=()=>b.classList.remove('pushed');
    }
    b.onclick=()=>{
     if(state?.round!==ticket||waiting)return;
     if(math){
      waiting=true;b.classList.add('pushed');
      setTimeout(()=>{waiting=false;b.classList.remove('pushed')},650);
     }
     sound();send('p'+ticket+':'+i);
    };
   }
   grid.append(b);
  });
  if(math){
   const msg=document.createElement('output');
   msg.textContent=!result?'Vælg dit svar':result.picked===result.correct?'Flot! Du vandt et liv ♥':'Svaret er '+items[result.correct]+(p.duel?'. Turen skifter.':'. Vi starter forfra.');
   grid.append(msg);
  }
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
