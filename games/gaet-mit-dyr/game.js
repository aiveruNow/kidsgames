'use strict';
// Gæt mit dyr: én spiller har et hemmeligt dyr. De andre skiftes til at stille ja/nej-spørgsmål højt, gætte eller melde pas.
// TV'et styrer spillet. Hver telefon får kun sin egen skærm gennem KuttiRemote.players.
(()=>{
const $=id=>document.getElementById(id);
const GOAL=10,ANSWER=1900,REVEAL=5500,ABSENT=15000;
const colors=[
 {name:'Rød',c:'#e5434f',d:'#9c1c30',ink:'#ffffff'},{name:'Blå',c:'#2f86e8',d:'#124f9c',ink:'#ffffff'},
 {name:'Gul',c:'#ffd23f',d:'#b88208',ink:'#33260a'},{name:'Grøn',c:'#4cc66f',d:'#1b7a3c',ink:'#0a2c16'}];
const animals=[['🐘','en elefant'],['🦒','en giraf'],['🦁','en løve'],['🐅','en tiger'],['🐒','en abe'],['🐍','en slange'],
 ['🐸','en frø'],['🐇','en kanin'],['🐕','en hund'],['🐈','en kat'],['🐄','en ko'],['🐖','en gris'],['🐎','en hest'],['🐑','et får'],
 ['🐔','en høne'],['🦆','en and'],['🐊','en krokodille'],['🐢','en skildpadde'],['🐧','en pingvin'],['🦘','en kænguru'],
 ['🐟','en fisk'],['🦈','en haj'],['🦀','en krabbe'],['🦋','en sommerfugl'],['🐝','en bi'],['🐻','en bjørn'],['🦉','en ugle'],['🐁','en mus']];
const remote=window.KuttiRemote,ready=typeof remote?.players==='function';
const {tone}=KidsSynth.create(()=>false);
// Inspiration for the player who asks.
const hints=[['tail','Har det en hale?'],['wing','Kan det flyve?'],['water','Bor det i vand?'],['big','Er det stort?'],['fur','Har det pels?'],['meat','Spiser det kød?'],
 ['home','Kan man have det derhjemme?'],['egg','Lægger det æg?'],['legs','Har det fire ben?'],['family','Er det et pattedyr?'],['sun','Bor det i Afrika?'],['jump','Kan det hoppe?']];
// Three new pictures every turn.
const ideas=()=>[0,1,2].map(i=>hints[(hint*3+i)%hints.length]).map(([icon,text])=>({icon,text}));
let hint=0;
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

const players=colors.map((color,i)=>({n:i+1,color,joined:false,score:0,passed:false,gain:0}));
const joined=()=>players.filter(p=>p.joined);
let phase='lobby',actor=null,animal=null,deck=[],asker=null,asked=0,said='',answers=[],online=new Set(),missing=0,solver=null,ticket=0;

function draw(){
 if(!deck.length)deck=shuffle(deckAll).filter(a=>a!==animal);
 animal=deck.pop();
}
function chime(notes,type='triangle'){notes.forEach((f,i)=>tone(f,.2,type,.13,i*.11))}

function join(p){
 p.joined=true;p.score=0;p.passed=false;
 chime([440+p.n*90,660+p.n*90]);
}
function start(){
 if(joined().length<2)return;
 for(const p of players)p.score=p.gain=0;
 actor=null;
 remote.playing?.();
 turn();
}
function turn(){
 ticket++;
 const list=joined();
 // The next seat after the current one that belongs to a player.
 actor=list.find(p=>actor&&p.n>actor.n)||list[0];
 for(const p of players){p.passed=false;p.gain=0}
 solver=asker=null;asked=0;answers=[];said='';hint=Math.floor(Math.random()*hints.length);missing=0;
 round++;
 draw();
 phase='ready';
 chime([523,659]);
 update();
}
// The next player who has not passed, starting after the last one who asked.
function nextAsker(){
 const list=joined().filter(p=>p!==actor&&!p.passed),from=(asker||actor).n;
 asker=list.find(p=>p.n>from)||list[0]||null;
 missing=0;said='';hint++;
 if(!asker){finish(null);return}
 phase='ask';
 update();
}
function begin(){
 chime([659,784,988]);
 nextAsker();
}
async function answer(yes){
 const mine=++ticket;
 said=yes?'Ja':'Nej';
 if(phase==='guess'&&yes){finish(asker);return}
 if(phase==='ask'){asked++;answers.push(yes)}
 phase='said';
 yes?chime([523,784]):chime([330,262],'sine');
 update();
 await later(ANSWER);
 if(mine===ticket)nextAsker();
}
function pass(p){
 ticket++;
 p.passed=true;
 tone(260,.25,'sine',.1);
 nextAsker();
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
// What each phone shows. Only the actor's screen contains the secret, and say, which is read aloud, never does.
// Pictures and icons are drawn by the phone (android-tv/connect/party.js). Older phone pages show the words alone.
function screen(p){
 if(!p.joined)return {title:'Du er '+p.color.name.toLowerCase(),text:'Vil du være med i Gæt mit dyr?',art:'wave',who:p.n-1,buttons:['Jeg er med!'],icons:['play'],say:'Du er '+p.color.name.toLowerCase()+'. Tryk på den grønne knap for at være med.',exit:phase==='lobby'};
 if(phase==='lobby')return joined().length<2
  ?{title:'Du er med!',text:'Venter på en spiller mere …',art:'sit',who:p.n-1,say:'Du er med! Vi venter på en spiller mere.',exit:true}
  :{title:'Du er med!',text:'Tryk, når alle er klar.',art:'sit',who:p.n-1,buttons:['Start spillet'],icons:['play'],say:'Er alle klar? Så tryk på den grønne knap.',exit:true};
 const who=actor.color.name;
 if(phase==='ready')return p===actor
  ?{title:'Du tænker på '+animal[1],text:'Hemmeligt! Sig det ikke til nogen.',image:picture(animal[0]),alt:animal[1],buttons:['Jeg er klar','Et andet dyr'],icons:['play','swap'],say:'Det er dit hemmelige dyr. Sig det ikke til nogen! Tryk på den grønne knap, når du er klar. Tryk på den grå knap for at få et andet dyr.'}
  :{title:who+' tænker på et dyr',text:'Find på et godt spørgsmål.',art:'think',who:actor.n-1,say:who+' tænker på et dyr. Hvad mon det er?'};
 if(['ask','guess','said'].includes(phase)){
  const name=asker.color.name;
  if(p===actor){
   const mine={image:picture(animal[0]),alt:animal[1]};
   if(phase==='ask')return {...mine,title:name+' spørger',text:'Passer det på '+animal[1]+'?',buttons:['Ja','Nej'],icons:['yes','no'],even:true,say:name+' spørger om dit dyr. Tryk på grøn for ja, og rød for nej.'};
   if(phase==='guess')return {...mine,title:'Gættede '+name.toLowerCase()+' rigtigt?',text:'Det er '+animal[1]+'.',buttons:['Ja, rigtigt!','Nej'],icons:['yes','no'],even:true,say:name+' gætter. Er det dit dyr? Tryk på grøn for ja, og rød for nej.'};
   return {...mine,title:said+'!',text:'Næste spørgsmål kommer nu.'};
  }
  if(p===asker){
   if(phase==='ask')return {title:'Din tur! Spørg om noget',text:'For eksempel: '+ideas()[0].text,ideas:ideas(),buttons:['Jeg vil gætte','Pas'],icons:['guess','skip'],
    say:'Det er din tur. Stil et spørgsmål, eller tryk på et billede for at få en idé. Ved du, hvad det er? Så tryk på den gule pære.'};
   if(phase==='guess')return {title:'Sig dit gæt højt!',text:who+' svarer på sin telefon.',art:'guess',who:p.n-1,say:'Sig højt, hvilket dyr du tror, det er.'};
   return {title:said+'!',text:'',art:said==='Ja'?'yes':'no'};
  }
  if(p.passed)return {title:'Du har meldt pas',text:'Svaret kommer, når runden er slut.',art:'sleep',who:p.n-1,say:'Du har meldt pas. Snart får du svaret.'};
  return {title:phase==='said'?said+'!':phase==='guess'?name+' gætter':name+' spørger',text:'Lyt godt efter. Det bliver snart din tur.',
   ...phase==='said'?{art:said==='Ja'?'yes':'no'}:{art:phase,who:asker.n-1,say:name+(phase==='guess'?' gætter nu.':' stiller et spørgsmål. Lyt godt efter.')}};
 }
 if(phase==='reveal')return {title:p.gain?'+'+p.gain+' point!':'Det var '+animal[1],text:p.gain?'Det var '+animal[1]+'.':'',image:picture(animal[0]),alt:animal[1],bananas:p.gain,say:'Det var '+animal[1]+'.'+(p.gain?' Du får '+p.gain+' point.':'')};
 const best=Math.max(...joined().map(q=>q.score));
 return {title:p.score===best?'Du vandt!':'Godt spillet!',text:p.score+' point',art:p.score===best?'cup':'wave',who:p.n-1,buttons:['Spil igen'],icons:['play'],say:(p.score===best?'Du vandt!':'Godt spillet!')+' Tryk på den grønne knap for at spille igen.',exit:true};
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

// Graphics. Everything is drawn once and then only moved.
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
function move(node,frames,duration,options){
 if(calm)return null;
 return node.animate(frames,{duration,easing:'ease-out',...options});
}
function monkey(c,d){
 return `<svg viewBox="-70 -90 140 170"><g fill="none" stroke="${d}" stroke-width="17" stroke-linecap="round"><path d="M-22 22Q-62-6-9-76M22 22Q60 6 9-46M-16 56Q-42 70-8 78M16 56Q42 62 8 66"/><path stroke-width="9" d="M18 60Q72 84 62 42Q58 26 48 36"/></g><ellipse cy="38" rx="30" ry="34" fill="${c}"/><path d="M-27 52a30 34 0 0 0 54 0q-27 14-54 0" fill="${d}" opacity=".35"/><ellipse cy="42" rx="18" ry="22" fill="#ffe3b8"/><g fill="${c}"><circle cx="-41" cy="-12" r="15"/><circle cx="41" cy="-12" r="15"/><circle cy="-14" r="39"/></g><path d="M-8-50Q-14-66 0-64 -2-58 4-54 10-62 14-56 12-50 6-48z" fill="${c}"/><g fill="#ffbd8f"><circle cx="-42" cy="-12" r="8"/><circle cx="42" cy="-12" r="8"/></g><path d="M0-32C-26-52-36-16-26-6-42 30 42 30 26-6 36-16 26-52 0-32" fill="#ffe3b8"/><g fill="#ff9d86" opacity=".55"><circle cx="-23" cy="2" r="5"/><circle cx="23" cy="2" r="5"/></g><g fill="#291b21"><ellipse cx="-12" cy="-15" rx="5.4" ry="7.4"/><ellipse cx="12" cy="-15" rx="5.4" ry="7.4"/><path d="M-12 0Q0 5 12 0 0 21-12 0"/></g><path d="M-6 8Q0 5 6 8 0 14-6 8" fill="#f2726b"/><g fill="#fff"><circle cx="-10" cy="-18" r="2.4"/><circle cx="14" cy="-18" r="2.4"/></g></svg>`;
}
const paw='<g><ellipse cy="13" rx="19" ry="16"/><ellipse cx="-23" cy="-5" rx="7.5" ry="10.5" transform="rotate(-24 -23 -5)"/><ellipse cx="-8.500" cy="-18" rx="8" ry="11.5" transform="rotate(-8 -8.5 -18)"/><ellipse cx="8.500" cy="-18" rx="8" ry="11.5" transform="rotate(8 8.5 -18)"/><ellipse cx="23" cy="-5" rx="7.5" ry="10.5" transform="rotate(24 23 -5)"/></g>';
const at=(x,y,k,r)=>`<g transform="translate(${x} ${y}) scale(${k}) rotate(${r})">${paw}</g>`;
const cardBack=mark=>`<svg viewBox="0 0 165 205"><g fill="#fff" opacity=".17">${at(28,34,.55,-24)}${at(136,28,.5,20)}${at(24,168,.5,16)}${at(138,172,.55,-18)}</g>${mark?'<text x="82" y="146" text-anchor="middle" font-size="128" font-weight="900" fill="#fffdf4">?</text>':`<g fill="#fffdf4">${at(82,104,1.75,0)}</g>`}</svg>`;
const check='<path d="M5 13l5 5L20 7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
const cross='<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>';
const stampOf=yes=>`<svg viewBox="0 0 100 100"><circle cx="50" cy="54" r="45" fill="#06292c" opacity=".35"/><circle cx="50" cy="49" r="46" fill="#fffdf4"/><circle cx="50" cy="49" r="39" fill="${yes?'#35b45c':'#e4574d'}"/><g transform="translate(17 16) scale(2.75)">${yes?check:cross}</g></svg>`;
const cup='<svg viewBox="0 0 100 100" style="width:27vh"><path d="M24 24H8q0 28 22 30M76 24h16q0 28-22 30" fill="none" stroke="#e0a21b" stroke-width="8" stroke-linecap="round"/><path d="M22 12h56q2 48-28 52-30-4-28-52z" fill="#ffd23f"/><path d="M32 20q0 26 10 33" fill="none" stroke="#fff3b8" stroke-width="6" stroke-linecap="round"/><path d="M44 62h12v14H44z" fill="#e0a21b"/><rect x="28" y="75" width="44" height="13" rx="5" fill="#b87a12"/></svg>';
const bananas='<svg viewBox="0 0 100 100"><g stroke="#b9780f" stroke-width="2.5" stroke-linejoin="round"><path fill="#f3b61f" d="M45 17C24 26 12 48 17 74q3 6 8 3C27 55 37 38 54 28z"/><path fill="#ffd23f" d="M46 16C36 34 34 62 46 87q6 4 9-2C49 64 51 42 59 26z"/><path fill="#ffe06b" d="M50 16C60 28 70 50 68 78q3 6 8 2C86 56 78 32 60 18z"/></g><path fill="#7a5218" d="M43 6h14l3 15q-9 6-18 0z"/></svg>';
const rope=()=>{
 let leaves='';
 for(let i=0;i<11;i++){const y=78-0+i*50,s=i%2?1:-1;leaves+=`<path d="M24 ${y}q${s*4}-15 ${s*21}-13q-3 15 ${-s*21} 13" fill="${i%2?'#6fb544':'#5a9d39'}"/>`}
 return `<svg viewBox="0 0 48 670" preserveAspectRatio="none"><path d="M24 0V670" stroke="#3b7a2c" stroke-width="13"/><path d="M21 0V670" stroke="#5a9d39" stroke-width="6"/>${leaves}</svg>`;
};
const vines=players.map(p=>{
 const v=document.createElement('div');
 v.className='vine';
 v.style.setProperty('--c',p.color.c);v.style.setProperty('--d',p.color.d);v.style.setProperty('--ink',p.color.ink);
 v.innerHTML='<div class="rope">'+rope()+'</div><div class="goal">'+bananas+'</div><div class="climb"><div class="body">'+monkey(p.color.c,p.color.d)+'</div><div class="say"></div><div class="gain"></div></div><div class="ring"></div><div class="plate">'+p.color.name+'<b></b></div>';
 $('board').append(v);
 const q=c=>v.querySelector(c);
 return {v,climb:q('.climb'),body:q('.body'),say:q('.say'),gain:q('.gain'),goal:q('.goal'),count:q('b'),up:0,state:''};
});
const set=(node,text)=>{if(node.textContent!==text)node.textContent=text};
// One small pull per point.
function climb(x,from,to){
 const steps=Math.max(1,to-from),frames=[];
 for(let i=0;i<=steps;i++){
  frames.push({transform:`translateY(${-5*(from+i)}vh) rotate(0deg)`,easing:'cubic-bezier(.3,0,.3,1)'});
  if(i<steps)frames.push({transform:`translateY(${-5*(from+i+.55)}vh) rotate(${i%2?-7:7}deg)`,easing:'ease-out'});
 }
 move(x.climb,frames,steps*380,{delay:650,fill:'backwards'});
}
function board(){
 const best=Math.max(...players.map(p=>p.score)),playing=phase!=='lobby';
 const mover=phase==='ready'?actor:['ask','guess','said'].includes(phase)?asker:null;
 players.forEach((p,i)=>{
  const x=vines[i],{v}=x,here=online.has(p.n);
  v.style.display=playing&&!p.joined?'none':'';
  v.classList.toggle('none',!p.joined&&!here);
  v.classList.toggle('off',!p.joined||p.passed&&playing&&phase!=='win');
  v.classList.toggle('away',p.joined&&!here);
  set(x.count,p.joined?(playing?String(p.score):'Klar!'):here?'Med?':'–');
  set(x.say,phase==='guess'?'!':phase==='ready'?'…':'?');
  if(p===mover&&!v.classList.contains('turn')){
   move(x.body,[{transform:'none'},{transform:'rotate(-9deg)'},{transform:'rotate(7deg)'},{transform:'none'}],520);
   move(x.say,[{transform:'scale(.2)',opacity:0},{transform:'scale(1.12)',opacity:1,offset:.7},{transform:'none',opacity:1}],260);
  }
  v.classList.toggle('turn',p===mover);
  const state=p.joined?'in':here?'here':'';
  if(state!==x.state){
   if(state==='in'||state==='here'&&!x.state)move(x.body,[{transform:'translateY(-26vh) rotate(16deg)'},{transform:'translateY(2vh) rotate(-8deg)',offset:.6},{transform:'none'}],560);
   x.state=state;
  }
  const up=Math.min(GOAL,p.score);
  if(up!==x.up){
   v.style.setProperty('--up',up);
   if(up>x.up)climb(x,x.up,up);
   x.up=up;
  }
  if(phase==='reveal'&&p.gain&&x.paid!==ticket){
   x.paid=ticket;x.gain.textContent='+'+p.gain;
   move(x.gain,[{transform:'translateY(3vh) scale(.6)',opacity:0},{transform:'none',opacity:1,offset:.2},{transform:'none',opacity:1,offset:.75},{transform:'translateY(-3vh)',opacity:0}],1900,{delay:650});
  }
  if(phase==='win'&&p.joined&&p.score===best&&x.won!==ticket){
   x.won=ticket;
   move(x.body,[{transform:'none'},{transform:'rotate(-10deg)'},{transform:'rotate(10deg) translateY(-1vh)'},{transform:'none'}],620,{iterations:5,easing:'ease-in-out'});
   move(x.goal,[{transform:'none'},{transform:'scale(1.25) rotate(10deg)'},{transform:'none'}],620,{iterations:3,easing:'ease-in-out'});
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
// The card lies face down until the answer is shown. The animal is not on the page before that.
const card=$('card'),back=card.querySelector('.back'),front=card.querySelector('.front');
let shownCard='';
function face(key,color,mark,picture){
 if(key===shownCard)return;
 const first=!shownCard,deal=!picture&&!first;
 shownCard=key;
 const lay=()=>{
  if(key!==shownCard)return;
  card.classList.add('still');card.classList.remove('up');
  back.style.setProperty('--c',color);back.innerHTML=cardBack(mark);front.replaceChildren();
  card.offsetWidth;card.classList.remove('still');
  if(!first)move($('table'),[{transform:'translateY(-70vh) rotate(-14deg)'},{transform:'none'}],420,{easing:'cubic-bezier(.2,1.1,.4,1)'});
 };
 if(picture){
  if(typeof picture==='string'){const img=new Image();img.alt='';img.src=picture;front.replaceChildren(img);(img.decode?.()||Promise.resolve()).catch(()=>{}).then(()=>{if(key===shownCard)card.classList.add('up')})}
  else{front.innerHTML=picture.svg;requestAnimationFrame(()=>{if(key===shownCard)card.classList.add('up')})}
  return;
 }
 const out=deal&&move($('table'),[{transform:'none'},{transform:'translate(-60vw,6vh) rotate(-18deg)'}],240,{easing:'ease-in',fill:'forwards'});
 if(out)out.onfinish=()=>{out.cancel();lay()};else lay();
}
let stamped=-1,logged=0;
function marks(){
 const show=phase==='said',stamp=$('stamp');
 if(show&&stamped!==ticket){
  stamped=ticket;
  stamp.innerHTML=stampOf(said==='Ja');
  stamp.style.opacity=1;
  move(stamp,[{transform:'scale(1.9) rotate(16deg)',opacity:0},{transform:'scale(.92) rotate(-7deg)',opacity:1,offset:.65},{transform:'none',opacity:1}],300);
 }else if(!show)stamp.style.opacity=0;
 const list=answers.slice(-12);
 if(logged!==answers.length){
  $('log').innerHTML=list.map(yes=>`<i class="${yes?'yes':''}"><svg viewBox="0 0 24 24">${yes?check:cross}</svg></i>`).join('');
  if(answers.length>logged)move($('log').lastChild,[{transform:'scale(0)'},{transform:'scale(1.25)',offset:.7},{transform:'none'}],280,{delay:200,fill:'backwards'});
  logged=answers.length;
 }
}
function stage(){
 const who=actor?.color,acting=['ready','ask','guess','said'].includes(phase),lead=phase==='ready'?who:asker?.color;
 let title,text,list=[];
 if(!ready){
  title='Hent den nye app først';text='Gå til forsiden, åbn tandhjulet, og vælg Opdater. Vælg så Installér.';
  face('lobby','#17806a',false);
 }else if(phase==='lobby'){
  const n=joined().length;
  title=n<2?'Find jeres telefoner':'Er alle klar?';
  text=online.size<2?'I skal være mindst to. Hver spiller scanner sin egen kode.':n<2?'Tryk "Jeg er med!" på telefonerne.':'Tryk Start her eller på en telefon.';
  // Pages opened before this game existed only know the arrows.
  if([...online].some(i=>!players[i-1].joined))text='Tryk "Jeg er med!" på telefonen. Ser du pile? Genindlæs siden.';
  if(n>=2)list.push(['Start',start]);
  if(online.size<4)list.push(link);
  face('lobby','#17806a',false);
 }else if(acting){
  const name=lead.name,count=asked===1?'1 spørgsmål':asked+' spørgsmål';
  list=[['Vis svaret',()=>finish(null)]];
  if(phase==='ready'){title=name+' tænker på et dyr';text='Hvad mon det er?';list=[['Spring over',turn]]}
  else if(phase==='ask'){title=name+' stiller et spørgsmål';text=who.name+' svarer ja eller nej.'}
  else if(phase==='guess'){title=name+' gætter!';text='Sig det højt. Er det rigtigt, '+who.name.toLowerCase()+'?'}
  else{title=said+'!';text=count}
  face('round'+round,who.c,true);
  if(phase==='guess'&&teased!==ticket+name){
   teased=ticket+name;
   move($('table'),[{transform:'none'},{transform:'rotate(-4deg)'},{transform:'rotate(4deg)'},{transform:'rotate(-2deg)'},{transform:'none'}],480);
  }
 }else if(phase==='reveal'){
  title='Det var '+animal[1]+'!';
  text=solver?solver.color.name+' gættede det efter '+(asked===1?'1 spørgsmål':asked+' spørgsmål')+'.':'Ingen gættede det denne gang.';
  face('answer'+round,who.c,true,picture(animal[0]));
 }else{
  const best=Math.max(...joined().map(p=>p.score)),top=joined().filter(p=>p.score===best);
  title=top.map(p=>p.color.name).join(' og ')+' vandt!';text='Bananerne er hjemme.';list=[['Spil igen',start]];
  face('win',top[0].color.c,false,{svg:cup});
 }
 set($('title'),title);set($('text'),text);
 marks();
 buttons(list);
 const flakes=$('party');
 if(phase==='win'&&!flakes.firstChild&&!calm)for(let i=0;i<28;i++){
  const f=document.createElement('i');
  f.style.cssText=`left:${2+i*3.5}%;background:${colors[i%4].c}`;
  flakes.append(f);
  f.animate([{transform:'none'},{transform:`translate(${(i%5-2)*3}vw,112vh) rotate(${i%2?620:-540}deg)`}],{duration:2300+i%7*260,delay:i*37%900,easing:'cubic-bezier(.3,.1,.7,.9)',fill:'forwards'});
 }else if(phase!=='win')flakes.replaceChildren();
}
let round=0,teased='';
function update(){board();stage();phones()}

window.KuttiController={press(key,n){
 const p=players[n-1],[round,value]=key.split(':');
 if(!p||round!=='p'+rounds[n-1])return;
 const i=Number(value);
 if(!p.joined){if(i===90)join(p)}
 else if((phase==='lobby'||phase==='win')&&i===90){start();return}
 else if(phase==='ready'&&p===actor){if(i===90){begin();return}if(i===91)draw()}
 else if(p===actor&&(phase==='ask'||phase==='guess')){if(i===90||i===91)answer(i===90);return}
 else if(p===asker&&phase==='ask'){
  if(i===91){pass(p);return}
  if(i===90){phase='guess';chime([659,880])}
 }
 update();
}};

let before=0;
function tick(){
 if(!ready)return;
 const now=Date.now(),step=Math.min(1000,now-before);
 before=now;
 const list=remote.connected(),next=new Set(list?list.split(',').map(Number):[]);
 if([...next].join()!==[...online].join()){online=next;update()}
 // Nobody should wait for a player who has left.
 if(['ready','ask','guess'].includes(phase)){
  const gone=!online.has(actor.n)?actor:phase!=='ready'&&!online.has(asker.n)?asker:null;
  missing=gone?missing+step:0;
  if(missing>ABSENT)gone===asker?pass(asker):phase==='ready'?turn():finish(null);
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
