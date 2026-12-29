// Unordered stroke templates. Each pair of digits is an x,y point on a 10 by 10 grid.
// Spaces start a new stroke. Compare the shapes in both directions, independent of pen order.
const kuttiInk=(()=>{
 const paths={
  0:['502011031728587997937050','5020030628598996938050','5020030628598996938050 1881'],
  10:['0009 60403336598996938060','0009 62423436578796948262','022029 70504346597999939070'],
  1:['5059','235059','235059 2989','325059','3059'],
  2:['03112040515436191999','031130516336190999','0320508092850999','1321508092841889','1260809284581999','12407183853518396999'],
  3:['03214060717345859697792908','031140607274459597792908','0220507092834565959779591908','1090458496994918','113070938565849698794919'],
  4:['70065696 7079','101696 7079','100595 8089','701595 7079'],
  5:['90101535758698793908','9000042464859799591907','90101454749598792918'],
  6:['8020040628597987957363441506','701204072959899683632315','80201305285979879573532305'],
  7:['009029','109039 2565','00808249','00907839 2585'],
  8:['45230220407092458497795919072445','451302305080938545 450527295989978545','449270300214448697795929061444'],
  9:['9491703002143565849399','849270200214356583928749','9491703002143565849009'],
  A:['095099 2585','094089 2676'],B:['092061724485976909','09004061727435558597792909','0900507182732595976909','090060928454049495976909','0009 006081835404 0464967909'],
  C:['92301207195998','917030120306295989'],D:['0900508193965909','0009 006092977909'],
  E:['90000999 0474'],F:['900009 0474'],G:['9170301203072959899555'],H:['0009 9099 0494','2008 9069 0696','1009 9079 0393'],
  I:['0090 5059 0999','5059'],J:['009097693907','00907388592907','909689592907','1090 60683818'],K:['0009 900499'],
  L:['000999'],M:['0900569099','0900458099'],N:['09009990','09217990','09106990'],O:['5020030628598996938050'],
  P:['09007092846404'],Q:['5020030628598996938050 5599'],R:['09007092846404 4599'],
  S:['91703002143574859879591907','912003149597792908'],T:['0090 5059'],U:['00061839798990','000729699790'],
  Æ:['09404999 4090 1585','09204999 2090 0585','09505999 5090 2595'],
  Ø:['5020030628598996938050 0990','42120406274776644342 0990','42130416276785745242 0990'],
  Å:['094399 2686 3042605030','095299 2686 403152716040','094398 1787 304262705030'],
  V:['005990','012990','007991'],W:['0029547990'],X:['0099 9009'],Y:['004590 4549','005590 5559','004490 4459'],Z:['00701999','00800898','00900999','00900999 2474']
 };
 function shape(strokes){
  const all=strokes.flat(),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  const scale=Math.max(w,h);
  if(!scale)return null;
  // Fit each axis separately, except for near-straight strokes. Keep the
  // true proportions and path length as independent comparison features.
  const sx=Math.max(w,scale*.32),sy=Math.max(h,scale*.32);
  const pts=[];
  let length=0;
  for(const stroke of strokes){
   let last,rest=0;
   const start=pts.length;
   for(const [a,b] of stroke){
    const u=(a-x-w/2)/sx,v=(b-y-h/2)/sy;
    if(last){
     const dx=u-last[0],dy=v-last[1],d=Math.hypot(dx,dy);
     length+=d;
     if(length>36)return null;
     if(!d)continue;
     // Uniform spacing keeps slow corners from outweighing fast straight lines.
     for(;rest<d;rest+=.04)pts.push([last[0]+dx*rest/d,last[1]+dy*rest/d]);
     rest-=d;
    }
    last=[u,v];
   }
   if(pts.length===start)continue;
   pts.push(last);
   for(let i=start;i<pts.length;i++){
    const a=pts[Math.max(start,i-2)],b=pts[Math.min(pts.length-1,i+2)];
    const dx=b[0]-a[0],dy=b[1]-a[1],norm=Math.hypot(dx,dy)||1;
    pts[i].push(dx/norm,dy/norm);
   }
  }
  return {pts,aspect:(w-h)/scale,length};
 }
 const templates=Object.entries(paths).flatMap(([letter,list])=>list.map(path=>({
  letter,model:shape(path.split(' ').map(line=>line.match(/../g).map(pair=>[+pair[0],+pair[1]])))
 })));
 function cost(a,b){
  let sum=0;
  for(const [x,y,tx,ty] of a){
   let d=2;
   // Tangent axis distinguishes a horizontal bar from a crossing diagonal.
   for(let i=0;i<b.length;i++){
    const q=b[i],r=(x-q[0])**2+(y-q[1])**2;
    if(r<d)d=Math.min(d,r+.022*(tx*q[3]-ty*q[2])**2);
   }
   sum+=d;
  }
  return sum/a.length;
 }
 return (lines,letters)=>{
  const input=shape(lines);
  if(!input||!input.pts.length)return '?';
  // A ten needs a separate leading stroke to avoid matching a single loop.
  const splitTen=!letters&&lines.length>1&&lines.some((line,i)=>{
   if(line.length<2)return false;
   const xs=line.map(p=>p[0]),ys=line.map(p=>p[1]);
   const right=Math.max(...xs),height=Math.max(...ys)-Math.min(...ys);
   return right-Math.min(...xs)<height*.55&&lines.every((other,j)=>
    i===j||other.every(([x])=>x>right));
  });
  let best=.033,answer='?';
  for(const {letter,model} of templates){
   if(letter==='10'&&!splitTen)continue;
   if((letter>='A')!==letters)continue;
   const score=.5*(cost(model.pts,input.pts)+cost(input.pts,model.pts))
    +.008*(input.aspect-model.aspect)**2
    +.014*Math.min(1,Math.log(input.length/model.length)**2);
   if(score<best){best=score;answer=letter}
  }
  return answer;
 };
})();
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
 let round,letters=false,lines=[],timer,pointer,count;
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
   const guess=big&&count<1600?kuttiInk(lines,letters):'?';
   out.textContent=guess==='?'?'Prøv at skrive lidt tydeligere':'Mit gæt er '+guess;
   emit(guess==='?'?38:symbols.indexOf(guess));
  },950);
 };
 canvas.onpointercancel=()=>reset(true);
 return {stop,render(data){
  const next=data?.game==='skriv-og-gaet'&&data.profile?.layout==='ink'?data.round:null;
  if(round!==next){
   round=next;box.hidden=!next;document.body.classList.toggle('inkGame',!!next);
   letters=false;reset(false);
  }
  return !!next;
 }};
})();
