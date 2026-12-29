// Party games: every phone shows its own screen, described by the TV as plain data.
const kuttiParty=(()=>{
 const box=document.createElement('section');
 box.id='party';box.hidden=true;box.setAttribute('aria-live','polite');
 box.innerHTML=`<style>
 body.partyGame{background:var(--mine) radial-gradient(ellipse at 50% 0%,#ffffff40,transparent 65%)}
 .partyGame #banner,.partyGame #tools,.partyGame #hint,.partyGame #install{display:none!important}
 .partyGame main{padding-top:max(12px,env(safe-area-inset-top))}
 .partyGame #status{color:var(--ink)!important;margin:auto}
 .partyGame:not(.partyExit) footer{visibility:hidden}
 #party{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.4dvh;text-align:center;color:var(--ink)}
 #party h2{margin:0;font-size:clamp(26px,8vmin,46px);line-height:1.1;letter-spacing:-.02em;text-wrap:balance}
 #party p{margin:0;font-size:clamp(17px,4.8vmin,26px);line-height:1.35;max-width:26ch;text-wrap:balance}
 #party>img{width:min(62vw,38dvh);height:min(62vw,38dvh);object-fit:contain;padding:3vmin;border-radius:32px;background:#fffdf4;box-shadow:0 8px #0003}
 #party button{touch-action:manipulation}
 #party .pick{display:grid;grid-template-columns:1fr 1fr;gap:3.2vmin;width:min(90vw,56dvh)}
 #party .pick button{aspect-ratio:1;padding:9%;border:0;border-radius:26px;background:#fffdf4;box-shadow:0 7px #0003;display:block;min-width:0}
 #party .pick button:active{transform:translateY(4px);box-shadow:0 3px #0003}
 #party .pick button:disabled{opacity:.3}
 #party .pick img{width:100%;height:100%;object-fit:contain;display:block;pointer-events:none}
 #party .go{display:flex;flex-direction:column;gap:14px;width:min(84vw,360px)}
 #party .go button{border:0;border-radius:100px;padding:18px 26px;font-size:clamp(19px,5.4vmin,27px);font-weight:800;color:#14202e;background:#fffdf4;box-shadow:0 6px #0003}
 #party .go button+button{background:#0000;color:var(--ink);box-shadow:inset 0 0 0 2px currentColor;padding:12px 22px;font-size:17px}
 #party .even button+button{color:#14202e;background:#fffdf4;box-shadow:0 6px #0003;padding:18px 26px;font-size:clamp(19px,5.4vmin,27px)}
 @media(orientation:landscape) and (max-height:560px){
  #party{flex-flow:column wrap;align-content:center;column-gap:5vw}
  #party>img{width:46dvh;height:46dvh}
  #party .pick{grid-template-columns:repeat(4,1fr);width:min(92vw,170dvh)}
 }
 </style><h2></h2><p></p>`;
 document.querySelector('.controls').before(box);
 const [heading,text]=[box.querySelector('h2'),box.querySelector('p')];
 const hex=(v,f)=>/^#[0-9a-f]{6}$/i.test(v)?v:f;
 const picture=v=>/^data:image\/(png|webp);base64,[a-z0-9+/=]+$/i.test(v)?v:'';
 let shown,lock;
 // Phones that sleep lose the connection. Only available over HTTPS.
 function awake(on){
  if(!on){lock?.then(l=>l?.release()).catch(()=>{});lock=null;return}
  if(!lock&&!document.hidden)lock=navigator.wakeLock?.request('screen').then(l=>{l.onrelease=()=>{lock=null};return l}).catch(()=>{lock=null});
 }
 function press(round,n,all){
  remote.sound();
  if(all)for(const b of box.querySelectorAll('button'))b.disabled=true;
  send('p'+round+':'+n);
 }
 return {render(state){
  const on=state?.profile?.layout==='party'&&!!state.party;
  box.hidden=!on;
  document.body.classList.toggle('partyGame',on);
  if(on)awake(true);else if(shown!==undefined)awake(false);
  if(!on){shown=undefined;return false}
  if(shown===state.round)return true;
  shown=state.round;
  const p=state.party,round=state.round;
  document.body.classList.toggle('partyExit',!!p.exit);
  document.body.style.setProperty('--mine',hex(p.color,'#15607a'));
  document.body.style.setProperty('--ink',hex(p.ink,'#ffffff'));
  heading.textContent=String(p.title||'').slice(0,60);
  text.textContent=String(p.text||'').slice(0,140);
  box.querySelectorAll(':scope>img,.pick,.go').forEach(n=>n.remove());
  if(picture(p.image)){
   const img=new Image();img.alt=String(p.alt||'').slice(0,40);img.src=p.image;heading.before(img);
  }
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
    const b=document.createElement('button');b.textContent=String(label).slice(0,30);
    b.onclick=()=>press(round,90+i,true);row.append(b);
   });
   box.append(row);
  }
  return true;
 }};
})();
