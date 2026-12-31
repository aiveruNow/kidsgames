window.kuttiDraw=(()=>{
 const box=document.createElement('section');
 box.id='sketch';box.hidden=true;
 box.innerHTML=`<style>
 body.inkGame{background:#073b3e radial-gradient(ellipse at top,#126362,transparent 70%)}
 .inkGame main{align-items:center;padding-top:max(12px,env(safe-area-inset-top))}
 .inkGame #banner,.inkGame #tools,.inkGame #hint{display:none!important}
 .inkGame footer{position:absolute;top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left))}
 .inkGame footer button[data-key]{background:none;border:none;box-shadow:none;padding:10px;font-size:16px}
 #sketch{height:100%;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2dvh;padding-top:42px}
 #sketch button{border-radius:100px;padding:12px 24px;font-size:17px;box-shadow:none;border:0;background:#ffffff14;touch-action:manipulation}
 #sketch nav[hidden]{display:none}
 #sketch nav{display:flex;padding:5px;border-radius:100px;background:#082f34}
 #sketch nav button{background:none;color:#b4d8da}
 #sketch button[aria-pressed=true]{background:#ffda66;color:#153237}
 #sketch canvas{box-sizing:border-box;touch-action:none;width:min(88vw,54dvh,580px);height:auto;aspect-ratio:1;border:3px solid #fff9db;border-radius:24px;box-shadow:0 6px #0003;background-color:#fffced;background-image:radial-gradient(#bacfc9 1.4px,transparent 1.5px);background-size:8% 8%;background-position:center}
 #sketch output{font-size:clamp(17px,4.6vw,24px);text-align:center;color:#fff4ba}
 #sketch .wipe{border:1px solid #ffffff44;min-width:145px}
 @media(max-height:600px) and (orientation:portrait){#sketch canvas{width:49dvh}#sketch button{padding:9px 18px}}
 @media(orientation:landscape){#sketch{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(3,auto);justify-items:center;align-content:center;padding:48px 0 0;gap:2vh}#sketch canvas{grid-area:1/2/4/3;width:min(43vw,calc(100dvh - 78px))}#sketch button{padding:10px 14px;font-size:16px}#sketch output{font-size:18px}}
 </style>
 <nav aria-label="Vælg tegn"><button aria-pressed="true">Tal</button><button aria-pressed="false">Bogstaver</button></nav>
 <canvas width="720" height="720" aria-label="Skrivefelt"></canvas>
 <output aria-live="polite"></output><button class="wipe">↻ Skriv igen</button>`;
 document.querySelector('.controls').before(box);
 const canvas=box.querySelector('canvas'),ctx=canvas.getContext('2d'),out=box.querySelector('output');
 const modes=box.querySelectorAll('nav button');
 const symbols=[...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',null,null,null,'Æ','Ø','Å','10'];
 let game,round,letters=false,lines=[],timer,pointer,count;
 const emit=n=>{if(round&&document.body.classList.contains('online'))send('p'+round+':'+n)};
 function stop(){clearTimeout(timer);pointer=null}
 function reset(announce){
  stop();lines=[];count=0;ctx.clearRect(0,0,720,720);
  modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!i===letters)));
  out.textContent=letters?'Skriv et stort bogstav (A–Å)':'Skriv et tal fra 0 til 10';
  if(announce)emit(letters?37:36);
 }
 modes.forEach((b,i)=>b.onclick=()=>{letters=!!i;reset(true)});
 box.querySelector('.wipe').onclick=()=>reset(true);
 function draw(e){
  if(e.pointerId!==pointer||count>=1600)return;
  const b=canvas.getBoundingClientRect(),line=lines[lines.length-1];
  const x=(e.clientX-b.left)*720/b.width,y=(e.clientY-b.top)*720/b.height;
  if(x<0||y<0||x>720||y>720)return;
  const last=line[line.length-1];
  if(last&&Math.hypot(x-last[0],y-last[1])<4)return;
  ctx.lineWidth=24;ctx.lineCap='round';ctx.strokeStyle='#184956';
  ctx.beginPath();ctx.moveTo(...(last||[x,y]));ctx.lineTo(x,y);ctx.stroke();
  line.push([x,y]);count++;
 }
 canvas.onpointerdown=e=>{
  if(pointer!==null||!round||lines.length>=30)return;
  clearTimeout(timer);pointer=e.pointerId;canvas.setPointerCapture(pointer);
  lines.push([]);out.textContent='Jeg gætter …';draw(e);
 };
 canvas.onpointermove=draw;
 canvas.onpointerup=e=>{
  if(pointer!==e.pointerId)return;
  draw(e);pointer=null;
  timer=setTimeout(()=>{
   const pts=lines.flat(),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
   const big=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))>55;
   const guess=big&&count<1600?(KuttiHandwriting.recognize(lines,letters?'letters':'numbers')??'?'):'?';
   out.textContent=guess==='?'?'Prøv at skrive lidt tydeligere':'Mit gæt er '+guess;
   emit(guess==='?'?38:symbols.indexOf(guess));
  },950);
 };
 canvas.onpointercancel=()=>reset(true);
 return {stop,render(data){
  const next=data?.profile?.layout==='ink'?data.round:null;
  if(round!==next||game!==data?.game){
   game=data?.game;
   round=next;box.hidden=!next;document.body.classList.toggle('inkGame',!!next);
   const mode=data?.profile?.inkMode;
   letters=mode==='letters';
   box.querySelector('nav').hidden=['letters','numbers'].includes(mode);
   reset(false);
  }
  return !!next;
 }};
})();
