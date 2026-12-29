// One-touch Vanakkam controller. Keep all microphone data on this device.
window.kuttiSpeech=(()=>{
 const box=document.createElement('section');
 box.id='speech';box.hidden=true;
 box.innerHTML=`<style>
 body.van{background:#201b50 url(../games/vanakkam/sky.svg) center/100% 100%}
 .van main{max-width:none;position:relative;padding:0;gap:0}
 .van main>header,.van #banner,.van #tools,.van #hint{display:none!important}
 .van footer{position:absolute;top:max(14px,env(safe-area-inset-top));left:max(16px,env(safe-area-inset-left));z-index:2}
 .van footer button[data-key]{background:transparent;color:#eeeaff;font:700 16px system-ui;border:none;box-shadow:none;padding:12px}
 #speech{flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:5dvh 4vw 0}
 #speech img{height:min(18dvh,39vw);vertical-align:middle}
 #speech h2{color:white;font-size:min(10vw,6.1dvh);line-height:1.55;margin:1.5dvh 0 0}
 #speech p{color:#a1fff1;font-size:min(5.5vw,3.2dvh);margin:0}
 #speak{width:min(46vw,25dvh);height:auto;aspect-ratio:1;border:2px solid #cafff1;border-radius:50%;margin:7dvh auto 6dvh;position:relative;touch-action:manipulation;color:#122147;background:linear-gradient(#98ffdf,#35dfca);box-shadow:0 7px 0 #139ca5,0 13px 22px #090e394d}
 #speak:before,#speak:after{content:'';position:absolute;inset:-10%;border-radius:50%;background:#79ffee24;border:1px solid #89fff34d;pointer-events:none}
 #speak:after{inset:-19%;background:transparent}
 #speak svg{width:45%;height:45%;position:relative}
 #speak:active{transform:translateY(4px)}
 #speak:disabled{opacity:.55}
 #speech output{display:block;color:white;font-size:clamp(17px,5vw,24px);line-height:1.3;min-height:3em;max-width:28ch;padding:0 6px}
 #speech[data-v=listen] #speak:after{transform:scale(var(--meter,1));border:3px solid #82ffeb;transition:transform 90ms}
 #speech[data-v=win] #speak{background:#ffdf65;box-shadow:0 7px 0 #e69b39;border-color:#fffdbc}
 #speech[data-v=win] img{animation:vp .68s ease-out}
 #speech[data-v=retry] img{animation:vw .6s ease-out}
 #speech[data-v=retry] output{color:#ffdc91}
 #speech[data-v=win] output{color:#fff092}
 @keyframes vp{50%{transform:translateY(-2vh) rotate(12deg) scale(1.15)}}
 @keyframes vw{25%,75%{transform:rotate(-12deg)}50%{transform:rotate(12deg)}}
 @media(orientation:landscape){#speech{display:grid;grid-template-columns:1fr 1fr;padding:0 8vw;align-content:center}#speech img{height:30dvh}#speech h2{font-size:min(5vw,9dvh)}#speech p{font-size:5dvh}#speak{width:min(23vw,42dvh);margin:0 auto}#speech output{grid-column:span 2;margin:9dvh auto 0;min-height:1.4em;font-size:min(4vw,5dvh)}}
 @media(prefers-reduced-motion:reduce){#speech img{animation:none!important}}
 </style>
 <div><img src="../games/vanakkam/star.svg" alt=""><h2 lang="ta">வணக்கம்</h2><p>Vanakkam · Hej</p></div>
 <button id="speak" aria-label="Sig Vanakkam"><svg viewBox="0 0 64 64" aria-hidden="true"><rect x="21" y="4" width="22" height="36" rx="11" fill="currentColor"/><path d="M12 30a20 20 0 0 0 40 0M32 51v9m-10 0h20" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg></button>
 <output aria-live="polite"></output>`;
 document.querySelector('.controls').before(box);
 const button=box.querySelector('button'),out=box.querySelector('output');
 let round,examples,cancel,loading=false;
 function show(state,text){
  box.dataset.v=state;out.textContent=text;
  button.disabled=state==='loading';
  button.setAttribute('aria-label',state==='listen'||state==='start'?'Annuller':state==='error'?'Prøv igen':'Sig Vanakkam');
  if(state!=='listen')button.style.removeProperty('--meter');
 }
 function idle(){show('','Tryk og sig Vanakkam')}
 function stop(){
  if(cancel){cancel();cancel=null;idle()}
 }
 async function load(){
  if(examples){idle();return}
  show('loading','Gør klar …');
  if(loading)return;
  loading=true;
  const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),10000);
  try{
   const response=await fetch('./words/Vanakkam.json',{signal:abort.signal,credentials:'omit'});
   if(!response.ok)throw Error();
   const data=await response.json(),list=data.examples;
   if(data.format!=='kp-vanakkam-v1'||!Array.isArray(list)||!list.length||list.length>10||
      !list.every(seq=>Array.isArray(seq)&&seq.length>=15&&seq.length<=146&&
       seq.every(row=>Array.isArray(row)&&row.length===16&&
        row.every(x=>Number.isFinite(x)&&x>=-45&&x<=0))))throw Error();
   examples=list;idle();
  }catch{show('error','Tjek forbindelsen og tryk igen')}
  finally{clearTimeout(timeout);loading=false}
 }
 function render(data){
  const next=data?.game==='vanakkam'&&data.profile.layout==='speech'?data.round:null;
  if(next!==round){
   stop();round=next;box.hidden=!next;
   document.body.classList.toggle('van',!!next);
   if(next)load();
  }
  return !!next;
 }
 button.onclick=()=>{
  if(!round||!document.body.classList.contains('online'))return;
  if(!examples){load();return}
  const emit=n=>send('p'+round+':'+n);
  if(cancel){stop();emit(8);return}
  show('start','Åbner mikrofonen …');
  cancel=localWord.capture(value=>{
   if(box.dataset.v!=='listen'){show('listen','Jeg lytter …');emit(0)}
   button.style.setProperty('--meter',1+.28*value);
  },(sample,failed)=>{
   cancel=null;
   if(failed){show('error','Tillad mikrofonen i browseren og tryk igen');emit(4);return}
   if(!sample){show('','Tal lidt tættere på mikrofonen');emit(3);return}
   const ok=examples.some(seq=>localWord.distance(seq,sample)<6.6);
   show(ok?'win':'retry',ok?'Flot klaret!':'Prøv igen');
   emit(ok?10:11);
  });
 };
 return {render,stop};
})();
