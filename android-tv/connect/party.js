// Party games: every phone shows its own screen, described by the TV as plain data.
// Pictures carry the meaning, so children who cannot read yet can play. The words are for the grown-ups.
const kuttiParty=(()=>{
 const box=document.createElement('section');
 box.id='party';box.hidden=true;box.setAttribute('aria-live','polite');
 box.innerHTML=`<style>
 body.partyGame{background:var(--mine) radial-gradient(ellipse at 50% 0%,#ffffff40,transparent 65%)}
 .partyGame #banner,.partyGame #tools,.partyGame #hint,.partyGame #install{display:none!important}
 .partyGame main{padding-top:max(12px,env(safe-area-inset-top))}
 .partyGame #status{color:var(--ink)!important;margin:auto}
 .partyGame #status svg{color:var(--ink)}
 .partyGame:not(.partyExit) footer{visibility:hidden}
 #party{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.4dvh;text-align:center;color:var(--ink)}
 #party h2{margin:0;font-size:clamp(24px,7vmin,42px);line-height:1.1;letter-spacing:-.02em;text-wrap:balance}
 #party p{margin:0;font-size:clamp(16px,4.4vmin,24px);line-height:1.3;max-width:26ch;text-wrap:balance}
 #party .art svg{display:block;height:min(56vw,34dvh);width:min(70vw,42dvh);overflow:visible}
 #party .bananas{display:flex;justify-content:center;gap:2vmin}
 #party .bananas svg{width:min(20vw,12dvh);height:min(20vw,12dvh);animation:partyPop .4s ease-out both}
 #party .bananas svg+svg{animation-delay:.18s}
 #party>img{width:min(62vw,38dvh);height:min(62vw,38dvh);object-fit:contain;padding:3vmin;border-radius:32px;background:#fffdf4;box-shadow:0 8px #0003}
 #party button{touch-action:manipulation}
 #party .pick{display:grid;grid-template-columns:1fr 1fr;gap:3.2vmin;width:min(90vw,56dvh)}
 #party .pick button{aspect-ratio:1;padding:9%;border:0;border-radius:26px;background:#fffdf4;box-shadow:0 7px #0003;display:block;min-width:0}
 #party .pick button:active{transform:translateY(4px);box-shadow:0 3px #0003}
 #party .pick button:disabled{opacity:.3}
 #party .pick img{width:100%;height:100%;object-fit:contain;display:block;pointer-events:none}
 #party .go{display:flex;justify-content:center;gap:4vmin;width:min(90vw,430px)}
 #party .go button{flex:1;min-width:0;border:0;border-radius:30px;padding:3vmin 2vmin 2.4vmin;font-size:clamp(17px,4.8vmin,25px);font-weight:800;line-height:1.1;color:#14202e;background:#fffdf4;box-shadow:0 7px #0003;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.6vmin}
 #party .go button svg{width:min(28vw,17dvh);height:min(28vw,17dvh);display:block}
 #party .go:not(.even) button+button{flex:0 0 31%;font-size:clamp(14px,3.9vmin,20px)}
 #party .go:not(.even) button+button svg{width:min(17vw,10.5dvh);height:min(17vw,10.5dvh)}
 #party .go button:active,#party .ideas button:active{transform:translateY(5px);box-shadow:0 2px #0003}
 #party .go button:disabled{opacity:.55}
 #party .ideas{display:grid;grid-template-columns:repeat(3,1fr);gap:2.6vmin;width:min(92vw,470px)}
 #party .ideas button{min-width:0;border:0;border-radius:22px;padding:2.4vmin 1.4vmin;background:#fffdf4;color:#14202e;box-shadow:0 6px #0003;font-size:clamp(13px,3.5vmin,18px);font-weight:700;line-height:1.15;display:flex;flex-direction:column;align-items:center;gap:1.4vmin}
 #party .ideas svg{width:min(21vw,12.5dvh);height:min(21vw,12.5dvh);display:block}
 #party .ideas .on{box-shadow:0 0 0 5px #ffd23f,0 6px 0 5px #0003}
 #party .say{position:absolute;right:0;top:0;width:54px;height:54px;padding:12px;border:0;border-radius:50%;background:#fffdf4;color:#14202e;box-shadow:0 4px #0003}
 #party .say svg{display:block;width:100%;height:100%}
 .partyGame main{position:relative}
 #party{position:relative}
 #party .go svg,#party .art svg{animation:partyPop .32s ease-out}
 @keyframes partyPop{0%{transform:scale(.6)}70%{transform:scale(1.07)}}
 @media(prefers-reduced-motion:reduce){#party *{animation:none!important}}
 @media(orientation:landscape) and (max-height:560px){
  #party{flex-flow:column wrap;align-content:center;column-gap:5vw}
  #party{column-gap:6vw;row-gap:2dvh}
  #party>img,#party .art svg{width:44dvh;height:44dvh}
  #party h2{max-width:36vw;font-size:clamp(20px,7dvh,34px)}
  #party p{max-width:36vw}
  #party .go,#party .ideas{width:min(46vw,400px)}
  #party .go button svg{width:22dvh;height:22dvh}
  #party .ideas svg{width:18dvh;height:18dvh}
  #party .pick{grid-template-columns:repeat(4,1fr);width:min(92vw,170dvh)}
 }
 </style><h2></h2><p></p>`;
 document.querySelector('.controls').before(box);
 const [heading,text]=[box.querySelector('h2'),box.querySelector('p')];
 const hex=(v,f)=>/^#[0-9a-f]{6}$/i.test(v)?v:f;
 const picture=v=>/^data:image\/(png|webp);base64,[a-z0-9+/=]+$/i.test(v)?v:'';
 const seats=[['#e5434f','#9c1c30'],['#2f86e8','#124f9c'],['#ffd23f','#b88208'],['#4cc66f','#1b7a3c']];
 const svg=(body,view='0 0 100 100')=>`<svg viewBox="${view}" aria-hidden="true">${body}</svg>`;
 const disc=(color,body)=>svg(`<circle cx="50" cy="50" r="47" fill="${color}"/><g fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">${body}</g>`);
 const line=(d,c,w=6)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
 const fill=(d,c)=>`<path d="${d}" fill="${c}"/>`;
 const paw=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})" fill="#8a5a3c"><ellipse cy="13" rx="19" ry="16"/><ellipse cx="-23" cy="-5" rx="7.500" ry="10.500"/><ellipse cx="-8.500" cy="-18" rx="8" ry="11.500"/><ellipse cx="8.500" cy="-18" rx="8" ry="11.500"/><ellipse cx="23" cy="-5" rx="7.500" ry="10.500"/></g>`;
 const icons={
  yes:disc('#35b45c','<path d="M27 52l16 16 31-34"/>'),
  no:disc('#e4574d','<path d="M33 33l34 34M67 33L33 67"/>'),
  play:disc('#35b45c','<path d="M42 31l27 19-27 19z" fill="#fff"/>'),
  swap:disc('#6a7f92','<path stroke-width="9" d="M28 45a23 23 0 0 1 41-9M72 55a23 23 0 0 1-41 9M71 22v15H56M29 78V63h15"/>'),
  skip:disc('#6a7f92','<path stroke-width="9" d="M24 62q24-38 48-6M75 36v21H54"/>'),
  guess:svg('<circle cx="50" cy="50" r="47" fill="#ffd23f"/><path fill="#fff" stroke="#33260a" stroke-width="5" stroke-linejoin="round" d="M39 65c0-9-11-12-11-27a22 22 0 0 1 44 0c0 15-11 18-11 27z"/><path fill="none" stroke="#33260a" stroke-width="6" stroke-linecap="round" d="M41 74h18M45 83h10"/>'),
  say:svg('<path fill="currentColor" d="M8 36h20L54 14v72L28 64H8z"/><path fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" d="M68 35q10 15 0 30M82 22q20 28 0 56"/>'),
  // Pictures for the questions.
  family:svg(paw(37,42,1.15)+paw(77,76,.62)),
  tail:svg(line('M68 62Q94 62 88 38 84 22 70 26','#e4574d',11)+fill('M22 50Q24 44 34 44H62Q74 46 74 60V88H62V74H38V88H26V66z','#c98a4b')+'<circle cx="24" cy="42" r="18" fill="#c98a4b"/>'+fill('M10 34L9 14 25 26zM38 34L39 14 24 26z','#c98a4b')+'<circle cx="17" cy="40" r="3" fill="#222"/><circle cx="30" cy="40" r="3" fill="#222"/>'+line('M19 49q4 4 8 0','#222',3)),
  wing:svg(fill('M10 26Q52 6 92 14 88 28 74 30 82 34 82 38 74 48 62 46 68 52 66 56 56 64 46 58 48 66 44 70 16 66 10 26z','#4aa3e0')+line('M22 34Q48 24 74 22M27 45Q44 38 62 38','#fff',5)),
  water:svg(fill('M2 56q12-12 24 0t24 0 24 0 24 0v38H2z','#3f9fe0')+line('M10 76q10-9 20 0t20 0 20 0 20 0','#bfe4ff',5)+fill('M28 34Q44 12 66 32L82 20V46L66 38Q44 56 28 34z','#ff9d3c')+'<circle cx="41" cy="32" r="3.500" fill="#33260a"/>'),
  big:svg(fill('M30 90V50Q30 26 56 26 86 26 88 52V90H74V72H54V90z','#8d9db0')+'<circle cx="40" cy="38" r="20" fill="#8d9db0"/>'+line('M26 44Q18 62 24 74','#8d9db0',10)+fill('M44 26Q62 22 60 42 54 54 44 48z','#71829a')+'<circle cx="33" cy="35" r="3" fill="#222"/>'+'<ellipse cx="10" cy="87" rx="7" ry="4.500" fill="#c98a4b"/>'),
  fur:svg(fill('M14 30L20 8 36 18zM86 30L80 8 64 18z','#8a5a3c')+fill('M50 6l9 11 13-6 3 14 14 1-4 14 11 9-11 9 5 14-14 2-2 14-14-5-10 11-10-11-14 5-2-14-14-2 5-14L3 49l11-9-4-14 14-1 3-14 13 6z','#c98a4b')+'<circle cx="36" cy="44" r="5" fill="#222"/><circle cx="64" cy="44" r="5" fill="#222"/>'+fill('M42 54h16l-8 9z','#6b4226')+line('M50 62v6M22 52l-10 2M24 62l-8 6M78 52l10 2M76 62l8 6M44 20v9M56 20v9','#8a5a3c',4)),
  meat:svg(line('M66 66L84 84','#fffdf4',12)+'<circle cx="88" cy="80" r="8" fill="#e9dfc8"/><circle cx="80" cy="88" r="8" fill="#e9dfc8"/>'+line('M66 66L80 80','#e9dfc8',12)+fill('M16 20Q40-2 62 20 84 44 68 68 44 84 20 62 0 40 16 20z','#d9604f')+fill('M24 27Q40 14 54 28 66 44 57 56 44 64 28 52 14 38 24 27z','#f08f7c')),
  home:svg(fill('M18 48h64v42H18z','#ffd9a0')+fill('M8 52L50 12l42 40z','#e4574d')+fill('M41 62h18v28H41z','#8a5a3c')),
  egg:svg(fill('M50 8C68 8 80 38 80 58A30 32 0 0 1 20 58C20 38 32 8 50 8z','#fff3d8')+'<g fill="#e3c08a"><circle cx="40" cy="44" r="5"/><circle cx="60" cy="56" r="6"/><circle cx="42" cy="70" r="4"/></g>'+line('M50 8C68 8 80 38 80 58A30 32 0 0 1 20 58C20 38 32 8 50 8z','#c9a266',4)),
  legs:svg(fill('M22 34H80Q92 36 92 48V58H22z','#c98a4b')+fill('M4 22Q4 10 18 10L34 12V44H18Q4 40 4 22z','#c98a4b')+fill('M24 12L30 2 36 14z','#8a5a3c')+'<circle cx="17" cy="24" r="3" fill="#222"/>'+line('M29 58V84M44 58V84M70 58V84M85 58V84','#e4574d',11)),
  sun:svg('<circle cx="50" cy="42" r="24" fill="#ffb52e"/>'+fill('M0 66Q50 54 100 66V96H0z','#d9a04a')+line('M72 74V38','#6b4226',6)+fill('M46 40Q72 16 98 40 72 46 46 40z','#4f9a3c')),
  jump:svg(line('M8 82Q28 8 50 50 66 14 84 40','#35b45c',8)+line('M86 22v20H66','#35b45c',8)+line('M4 92h92','#8a5a3c',7))
 };
 function monkey(who,mood){
  const [c,d]=seats[who]||seats[0],bubble={ask:'?',guess:'!',think:'…'}[mood];
  const eyes=mood==='sleep'?'<path d="M-18-12Q-12-6-6-12M6-12Q12-6 18-12M-5 6Q0 9 5 6" fill="none" stroke="#291b21" stroke-width="3" stroke-linecap="round"/>'
   :'<g fill="#291b21"><ellipse cx="-12" cy="-15" rx="5.400" ry="7.400"/><ellipse cx="12" cy="-15" rx="5.400" ry="7.400"/><path d="M-12 0Q0 5 12 0 0 21-12 0"/></g><g fill="#fff"><circle cx="-10" cy="-18" r="2.400"/><circle cx="14" cy="-18" r="2.400"/></g>';
  // A white rim keeps the monkey visible on a phone in its own color.
  const shape=`<path fill="none" stroke-linecap="round" stroke-width="17" d="${mood==='wave'?'M-22 22Q-58 10-52-52M22 22Q58 10 52-52':'M-22 22Q-50 34-34 56M22 22Q50 34 34 56'}M-16 56Q-24 70-30 76M16 56Q24 70 30 76"/><ellipse stroke="none" cy="38" rx="30" ry="34"/><g stroke="none"><circle cx="-41" cy="-12" r="15"/><circle cx="41" cy="-12" r="15"/><circle cy="-14" r="39"/></g>`;
  return svg(`<g fill="#fffdf4" stroke="#fffdf4"><g stroke-width="8"><ellipse cy="38" rx="32" ry="36"/><circle cx="-41" cy="-12" r="16"/><circle cx="41" cy="-12" r="16"/><circle cy="-14" r="40"/></g>${shape.replace('stroke-width="17"','stroke-width="27"')}</g><g fill="${c}" stroke="${d}">${shape}</g><ellipse cy="42" rx="18" ry="22" fill="#ffe3b8"/><g fill="#ffbd8f"><circle cx="-42" cy="-12" r="8"/><circle cx="42" cy="-12" r="8"/></g><path d="M0-32C-26-52-36-16-26-6-42 30 42 30 26-6 36-16 26-52 0-32" fill="#ffe3b8"/>${eyes}${bubble?`<path fill="#fffdf4" d="M56-92h34a14 14 0 0 1 14 14v22a14 14 0 0 1-14 14H64L46-30l4-18a14 14 0 0 1-8-12v-18a14 14 0 0 1 14-14z"/><text x="73" y="-54" text-anchor="middle" font-family="system-ui,sans-serif" font-size="38" font-weight="900" fill="#14202e">${bubble}</text>`:''}`,bubble?'-76 -98 190 184':'-80 -72 160 158');
 }
 const banana=svg('<g stroke="#b9780f" stroke-width="2.500" stroke-linejoin="round"><path fill="#f3b61f" d="M45 17C24 26 12 48 17 74q3 6 8 3C27 55 37 38 54 28z"/><path fill="#ffd23f" d="M46 16C36 34 34 62 46 87q6 4 9-2C49 64 51 42 59 26z"/><path fill="#ffe06b" d="M50 16C60 28 70 50 68 78q3 6 8 2C86 56 78 32 60 18z"/></g><path fill="#7a5218" d="M43 6h14l3 15q-9 6-18 0z"/>');
 const cup=svg('<path d="M24 24H8q0 28 22 30M76 24h16q0 28-22 30" fill="none" stroke="#fffdf4" stroke-width="8" stroke-linecap="round"/><path d="M22 12h56q2 48-28 52-30-4-28-52z" fill="#ffd23f" stroke="#fffdf4" stroke-width="4"/><path d="M44 62h12v14H44z" fill="#fffdf4"/><rect x="28" y="75" width="44" height="13" rx="5" fill="#fffdf4"/>');
 const icon=name=>typeof name==='string'&&Object.prototype.hasOwnProperty.call(icons,name)?icons[name]:'';
 function picked(art,who){
  if(['wave','sit','ask','guess','think','sleep'].includes(art))return monkey(Number(who),art);
  return art==='cup'?cup:icon(art);
 }
 // Reads aloud when a child taps. Needs a Danish voice on the phone.
 const talker=window.speechSynthesis;
 talker?.getVoices();
 const danish=()=>talker?.getVoices().find(v=>/^da\b/i.test(v.lang));
 // Some phones list their voices late. The language alone is enough then.
 const talks=()=>!!talker&&(!talker.getVoices().length||!!danish());
 function talk(words){
  const voice=danish();
  if(!talks())return false;
  const u=new SpeechSynthesisUtterance(String(words).slice(0,160));
  if(voice)u.voice=voice;
  u.lang='da-DK';u.rate=.9;
  talker.cancel();talker.speak(u);
  return true;
 }
 let shown,lock,since=0;
 // Phones that sleep lose the connection. Only available over HTTPS.
 function awake(on){
  if(!on){lock?.then(l=>l?.release()).catch(()=>{});lock=null;return}
  if(!lock&&!document.hidden)lock=navigator.wakeLock?.request('screen').then(l=>{l.onrelease=()=>{lock=null};return l}).catch(()=>{lock=null});
 }
 function press(round,n,all){
  if(Date.now()-since<250)return; // The finger may still be on the last screen's button.
  talker?.cancel();
  remote.sound();
  if(all)for(const b of box.querySelectorAll('button'))b.disabled=true;
  send('p'+round+':'+n);
 }
 return {render(state){
  const on=state?.profile?.layout==='party'&&!!state.party;
  box.hidden=!on;
  document.body.classList.toggle('partyGame',on);
  if(on)awake(true);else if(shown!==undefined)awake(false);
  if(!on){if(shown!==undefined)talker?.cancel();shown=undefined;return false}
  if(shown===state.round)return true;
  shown=state.round;since=Date.now();
  const p=state.party,round=state.round;
  document.body.classList.toggle('partyExit',!!p.exit);
  document.body.style.setProperty('--mine',hex(p.color,'#15607a'));
  document.body.style.setProperty('--ink',hex(p.ink,'#ffffff'));
  heading.textContent=String(p.title||'').slice(0,60);
  text.textContent=String(p.text||'').slice(0,140);
  box.querySelectorAll(':scope>img,.pick,.go,.art,.ideas,.bananas,.say').forEach(n=>n.remove());
  if(picture(p.image)){
   const img=new Image();img.alt=String(p.alt||'').slice(0,40);img.src=p.image;heading.before(img);
  }
  else if(p.art){
   const drawing=picked(p.art,p.who);
   if(drawing){const d=document.createElement('div');d.className='art';d.innerHTML=drawing;heading.before(d)}
  }
  const won=Math.min(3,Math.max(0,Math.floor(Number(p.bananas)||0)));
  if(won){const d=document.createElement('div');d.className='bananas';d.innerHTML=banana.repeat(won);text.after(d)}
  if(Array.isArray(p.ideas)){
   text.textContent='';
   const grid=document.createElement('div');grid.className='ideas';
   p.ideas.slice(0,3).forEach(idea=>{
    const b=document.createElement('button'),words=String(idea?.text||'').slice(0,60),label=document.createElement('span');
    b.innerHTML=icon(idea?.icon);label.textContent=words;b.append(label);
    b.onclick=()=>{
     grid.querySelectorAll('.on').forEach(n=>n.classList.remove('on'));
     b.classList.add('on');
     if(!talk(words))remote.sound();
    };
    grid.append(b);
   });
   box.append(grid);
  }
  if(p.say&&talks()){
   const b=document.createElement('button');b.className='say';b.setAttribute('aria-label','Læs højt');
   b.innerHTML=icons.say;b.onclick=()=>talk(p.say);
   box.append(b);
  }
  text.hidden=!text.textContent;
  if(Array.isArray(p.choices)){
   const grid=document.createElement('div');grid.className='pick';
   p.choices.slice(0,4).forEach((c,i)=>{
    const b=document.createElement('button'),img=new Image();
    img.alt=String(c.label||'').slice(0,40);img.src=picture(c.image);
    b.disabled=!!c.off;b.append(img);b.onclick=()=>press(round,i,true);grid.append(b);
   });
   box.append(grid);
  }
  if(Array.isArray(p.buttons)){
   const row=document.createElement('div');row.className=p.even?'go even':'go';
   p.buttons.slice(0,2).forEach((label,i)=>{
    const b=document.createElement('button'),words=document.createElement('span');
    words.textContent=String(label).slice(0,30);b.innerHTML=icon(p.icons?.[i]);b.append(words);
    b.onclick=()=>press(round,90+i,true);row.append(b);
   });
   box.append(row);
  }
  return true;
 }};
})();
