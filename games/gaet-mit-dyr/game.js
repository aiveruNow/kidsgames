'use strict';
// Gæt mit dyr: én spiller mimer et hemmeligt dyr, de andre gætter på deres egne telefoner.
// TV'et styrer spillet. Hver telefon får kun sin egen skærm gennem KuttiRemote.players.
(()=>{
const $=id=>document.getElementById(id);
const GOAL=10,GUESS_SECONDS=60,TRIES=2,WAIT=3000,REVEAL=5000,ABSENT=15000;
const colors=[
 {name:'Rød',c:'#e5434f',d:'#9c1c30',ink:'#ffffff'},{name:'Blå',c:'#2f86e8',d:'#124f9c',ink:'#ffffff'},
 {name:'Gul',c:'#ffd23f',d:'#b88208',ink:'#33260a'},{name:'Grøn',c:'#4cc66f',d:'#1b7a3c',ink:'#0a2c16'}];
const animals=[['🐘','en elefant'],['🦒','en giraf'],['🦁','en løve'],['🐅','en tiger'],['🐒','en abe'],['🐍','en slange'],
 ['🐸','en frø'],['🐇','en kanin'],['🐕','en hund'],['🐈','en kat'],['🐄','en ko'],['🐖','en gris'],['🐎','en hest'],['🐑','et får'],
 ['🐔','en høne'],['🦆','en and'],['🐊','en krokodille'],['🐢','en skildpadde'],['🐧','en pingvin'],['🦘','en kænguru'],
 ['🐟','en fisk'],['🦈','en haj'],['🦀','en krabbe'],['🦋','en sommerfugl'],['🐝','en bi'],['🐻','en bjørn'],['🦉','en ugle'],['🐁','en mus']];
const remote=window.KuttiRemote,ready=typeof remote?.players==='function';
const {tone}=KidsSynth.create(()=>false);
const later=ms=>new Promise(done=>setTimeout(done,ms));

const canvas=document.createElement('canvas');canvas.width=canvas.height=320;
const pen=canvas.getContext('2d',{willReadFrequently:true}),cache=new Map();
function paint(emoji){
 pen.clearRect(0,0,320,320);
 pen.font='250px "Noto Color Emoji",sans-serif';pen.textAlign='center';pen.textBaseline='middle';
 pen.fillText(emoji,160,176);
}
function picture(emoji){
 if(!cache.has(emoji)){paint(emoji);cache.set(emoji,canvas.toDataURL('image/webp',.85))}
 return cache.get(emoji);
}
// Older Android versions lack some emoji and draw a colourless box instead.
const deckAll=animals.filter(([emoji])=>{
 paint(emoji);
 const d=pen.getImageData(0,0,320,320).data;
 for(let i=0;i<d.length;i+=64)if(d[i+3]>200&&Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2])>12)return true;
 return false;
});
function shuffle(list){
 const a=[...list];
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a;
}

const players=colors.map((color,i)=>({n:i+1,color,joined:false,score:0,tries:0,wrong:[],wait:false,gain:0}));
const joined=()=>players.filter(p=>p.joined);
let phase='lobby',actor=null,animal=null,options=[],deck=[],deadline=0,online=new Set(),missing=0,solver=null,ticket=0;

function draw(){
 if(!deck.length)deck=shuffle(deckAll).filter(a=>a!==animal);
 animal=deck.pop();
 options=shuffle([animal,...shuffle(deckAll.filter(a=>a!==animal)).slice(0,3)]);
}
function chime(notes,type='triangle'){notes.forEach((f,i)=>tone(f,.2,type,.13,i*.11))}

function join(p){
 p.joined=true;p.score=0;p.tries=0;p.wrong=[];
 chime([440+p.n*90,660+p.n*90]);
}
function start(){
 if(joined().length<2)return;
 for(const p of players)p.score=p.gain=0;
 actor=null;
 turn();
}
function turn(){
 ticket++;
 const list=joined();
 // The next seat after the current one that belongs to a player.
 actor=list.find(p=>actor&&p.n>actor.n)||list[0];
 for(const p of players){p.tries=0;p.wrong=[];p.wait=false;p.gain=0}
 solver=null;missing=0;
 draw();
 phase='ready';
 chime([523,659]);
 update();
}
function begin(){
 phase='guess';
 deadline=Date.now()+GUESS_SECONDS*1000;
 chime([659,784,988]);
 update();
}
async function finish(p){
 phase='reveal';solver=p;
 const mine=++ticket;
 if(p){
  p.gain=2;actor.gain=1;p.score+=2;actor.score+=1;
  chime([523,659,784,1047]);
 }else chime([392,330,262],'sine');
 update();
 await later(REVEAL);
 if(mine!==ticket)return;
 if(Math.max(...joined().map(q=>q.score))>=GOAL){
  phase='win';
  chime([523,659,784,1047,784,1047,1319]);
  update();
 }else turn();
}
function guess(p,i){
 if(p===actor||p.wait||p.tries>=TRIES||p.wrong.includes(i)||!options[i])return;
 if(options[i]===animal){finish(p);return}
 p.tries++;p.wrong.push(i);
 tone(200,.25,'sawtooth',.06);
 const left=joined().filter(q=>q!==actor&&online.has(q.n)&&q.tries<TRIES);
 if(!left.length){finish(null);return}
 if(p.tries<TRIES){
  p.wait=true;
  const mine=ticket;
  setTimeout(()=>{if(mine===ticket){p.wait=false;update()}},WAIT);
 }
 update();
}

// What each phone shows. Only the actor's screen contains the secret.
function screen(p){
 if(!p.joined)return {title:'Du er '+p.color.name.toLowerCase(),text:'Vil du være med i Gæt mit dyr?',buttons:['Jeg er med!'],exit:phase==='lobby'};
 if(phase==='lobby')return joined().length<2
  ?{title:'Du er med!',text:'Venter på en spiller mere …',exit:true}
  :{title:'Du er med!',text:'Tryk, når alle er klar.',buttons:['Start spillet'],exit:true};
 const who=actor.color.name;
 if(phase==='ready')return p===actor
  ?{title:'Du er '+animal[1],text:'Hemmeligt! Vis det uden at sige navnet.',image:picture(animal[0]),alt:animal[1],buttons:['Jeg er klar','Et andet dyr']}
  :{title:'Kig på '+who.toLowerCase()+'!',text:who+' skal lege et dyr om lidt.'};
 if(phase==='guess'){
  if(p===actor)return {title:'Vis '+animal[1],text:'Brug kroppen og lyde, men sig ikke navnet.',image:picture(animal[0]),alt:animal[1]};
  if(p.tries>=TRIES)return {title:'Ikke denne gang',text:'Se, om en af de andre gætter det.'};
  if(p.wait)return {title:'Næsten!',text:'Kig igen. Du får et forsøg til om lidt.'};
  return {title:'Hvilket dyr er det?',text:p.tries?'Sidste forsøg':'',choices:options.map((o,i)=>({image:picture(o[0]),label:o[1],off:p.wrong.includes(i)}))};
 }
 if(phase==='reveal')return {title:p.gain?'+'+p.gain+' point!':'Det var '+animal[1],text:p.gain?'Det var '+animal[1]+'.':'',image:picture(animal[0]),alt:animal[1]};
 const best=Math.max(...joined().map(q=>q.score));
 return {title:p.score===best?'Du vandt! 🏆':'Godt spillet!',text:p.score+' point',buttons:['Spil igen'],exit:true};
}
let seq=Date.now();
const rounds=[],sent=[];
let packets=['null','null','null','null'];
function phones(){
 if(!ready)return;
 let changed=false;
 players.forEach((p,i)=>{
  const party={...screen(p),color:p.color.c,ink:p.color.ink},key=JSON.stringify(party);
  if(sent[i]===key)return;
  sent[i]=key;changed=true;
  rounds[i]=++seq;
  packets[i]=JSON.stringify({game:'gaet-mit-dyr',round:rounds[i],items:[],party,
   profile:{version:1,title:'Gæt mit dyr',layout:'party',sound:'pop',accent:'#ffda55',base:'#0c4a4c',background:'#2c9c86'}});
 });
 if(changed)remote.players(JSON.stringify(packets));
}

function monkey(c,d){
 return `<svg viewBox="-70 -85 140 170"><g fill="none" stroke="${d}" stroke-width="17" stroke-linecap="round"><path d="M-22 22Q-58 0-10-66M22 22Q58 10 8-40M-16 58Q-46 74-6 80M16 58Q46 66 6 70"/><path stroke-width="9" d="M18 62Q72 88 62 44Q58 28 48 38"/></g><ellipse cy="40" rx="30" ry="34" fill="${c}"/><ellipse cy="44" rx="18" ry="23" fill="#ffe3b8"/><g fill="${c}"><circle cx="-41" cy="-10" r="15"/><circle cx="41" cy="-10" r="15"/><circle cy="-12" r="39"/></g><g fill="#ffbd8f"><circle cx="-42" cy="-10" r="8"/><circle cx="42" cy="-10" r="8"/></g><path d="M0-30C-26-50-36-14-26-4-42 32 42 32 26-4 36-14 26-50 0-30" fill="#ffe3b8"/><g fill="#291b21"><ellipse cx="-12" cy="-13" rx="5" ry="7"/><ellipse cx="12" cy="-13" rx="5" ry="7"/><path d="M-12 2Q0 7 12 2 0 23-12 2"/></g><g fill="#fff"><circle cx="-10" cy="-16" r="2.2"/><circle cx="14" cy="-16" r="2.2"/></g></svg>`;
}
const vines=players.map(p=>{
 const v=document.createElement('div');
 v.className='vine';
 v.style.setProperty('--c',p.color.c);v.style.setProperty('--ink',p.color.ink);
 v.innerHTML='<div class="goal">🍌</div><div class="monkey">'+monkey(p.color.c,p.color.d)+'</div><div class="plate">'+p.color.name+'<b></b></div>';
 $('board').append(v);
 return v;
});
function board(){
 const best=Math.max(...players.map(p=>p.score));
 players.forEach((p,i)=>{
  const v=vines[i];
  v.hidden=!p.joined&&phase!=='lobby';
  v.style.display=v.hidden?'none':'';
  v.classList.toggle('off',!p.joined);
  v.classList.toggle('turn',p===actor&&['ready','guess'].includes(phase));
  v.classList.toggle('winner',phase==='win'&&p.joined&&p.score===best);
  v.style.setProperty('--up',Math.min(1,p.score/GOAL));
  v.querySelector('b').textContent=p.joined?(phase==='lobby'?'Klar!':p.score):online.has(p.n)?'Er du med?':'–';
  v.querySelector('.gain')?.remove();
  if(phase==='reveal'&&p.gain){
   const g=document.createElement('div');g.className='gain';g.textContent='+'+p.gain;v.querySelector('.monkey').append(g);
  }
 });
}
let shownButtons='';
function buttons(list){
 const key=list.map(b=>b[0]).join();
 if(key===shownButtons)return;
 shownButtons=key;
 $('buttons').replaceChildren(...list.map(([label,run])=>{
  const b=document.createElement('button');b.textContent=label;b.onclick=run;return b;
 }));
 $('buttons').firstChild?.focus();
}
const link=['Tilslut telefon',()=>{location.href='/connect'}];
function stage(){
 const show=$('show'),who=actor?.color;
 const acting=phase==='ready'||phase==='guess';
 show.className=phase==='reveal'?'reveal':acting?'who':'';
 show.style.setProperty('--who',acting?who.c:'');
 $('time').hidden=phase!=='guess';
 let title,text,art,list=[];
 if(!ready){
  title='Hent den nye app først';text='Gå til forsiden, åbn tandhjulet, og vælg Opdater. Vælg så Installér.';art='📺';
 }else if(phase==='lobby'){
  const n=joined().length;
  art='🐾';
  title=n<2?'Find jeres telefoner':'Er alle klar?';
  text=online.size<2?'I skal være mindst to. Hver spiller scanner sin egen kode.':n<2?'Tryk "Jeg er med!" på telefonerne.':'Tryk Start her eller på en telefon.';
  if(n>=2)list.push(['Start',start]);
  if(online.size<4)list.push(link);
 }else if(phase==='ready'){
  art=monkey(who.c,who.d);title=who.name+' har fået et hemmeligt dyr';text='Alle andre: kig godt efter!';list=[['Spring over',turn]];
 }else if(phase==='guess'){
  art='?';title='Hvilket dyr er '+who.name.toLowerCase()+'?';text='Gæt på jeres telefoner!';list=[['Spring over',turn]];
 }else if(phase==='reveal'){
  art=picture(animal[0]);title='Det var '+animal[1]+'!';
  text=solver?solver.color.name+' gættede det. '+who.name+' var god til at vise det!':'Den var svær. Vi prøver et nyt dyr.';
 }else{
  const best=Math.max(...joined().map(p=>p.score)),top=joined().filter(p=>p.score===best);
  art='🏆';title=top.map(p=>p.color.name).join(' og ')+' vandt!';text='Bananen er hjemme.';list=[['Spil igen',start]];
 }
 $('title').textContent=title;$('text').textContent=text;
 if(show.dataset.art!==art){
  show.dataset.art=art;
  if(art.startsWith('<svg'))show.innerHTML=art;
  else if(art.startsWith('data:')){const img=new Image();img.src=art;show.replaceChildren(img)}
  else show.textContent=art;
 }
 buttons(list);
 const flakes=$('party');
 if(phase==='win'&&!flakes.firstChild)for(let i=0;i<46;i++){
  const f=document.createElement('i');
  f.style.cssText=`left:${Math.random()*100}%;background:${colors[i%4].c};animation-delay:${-Math.random()*3.4}s`;
  flakes.append(f);
 }else if(phase!=='win')flakes.replaceChildren();
}
function update(){board();stage();phones()}

window.KuttiController={press(key,n){
 const p=players[n-1],[round,value]=key.split(':');
 if(!p||round!=='p'+rounds[n-1])return;
 const i=Number(value);
 if(!p.joined){if(i===90)join(p)}
 else if((phase==='lobby'||phase==='win')&&i===90){start();return}
 else if(phase==='ready'&&p===actor){if(i===90){begin();return}if(i===91)draw()}
 else if(phase==='guess'&&i<4){guess(p,i);return}
 update();
}};

let before=0;
function tick(){
 if(!ready)return;
 const now=Date.now(),step=Math.min(1000,now-before);
 before=now;
 const list=remote.connected(),next=new Set(list?list.split(',').map(Number):[]);
 if([...next].join()!==[...online].join()){online=next;update()}
 if(phase==='ready'){
  missing=online.has(actor.n)?0:missing+step;
  if(missing>ABSENT)turn();
 }
 if(phase==='guess'){
  const left=deadline-now;
  $('time').firstChild.style.width=Math.max(0,left/GUESS_SECONDS/10)+'%';
  if(left<=0)finish(null);
 }
}
setInterval(tick,250);
document.addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();
 const list=[...$('buttons').children],i=list.indexOf(document.activeElement);
 (list[i+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)]||list[i]||list[0])?.focus();
});
update();
})();
