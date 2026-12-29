// HTTPS controller only. Keep the transcript on the phone and send a round event.
window.kuttiSpeech=(()=>{
 const box=document.createElement('section');
 box.id='speech';
 box.hidden=true;
 box.innerHTML=`<style>
 #speech{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:min(2.5dvh,18px);overflow:auto}
 #speech button{background:#61eed2;color:#081729;border-radius:48px;display:flex;align-items:center;justify-content:center;gap:12px;padding:14px 26px;font-size:21px}
 #speech button[aria-pressed=true]{background:#ffcb60}
 #speech select{font:inherit;background:#17314c;color:white;border:1px solid #ffffff44;padding:8px;border-radius:10px}
 #speech output{font-size:clamp(16px,4.6vw,23px);line-height:1.45;max-width:95%}
 #speech progress{width:100%;accent-color:#61eed2}#speech small{display:block;max-width:34ch;color:#c1d5e6;line-height:1.35}
 @media(orientation:landscape) and (max-height:540px){#speech{display:grid;grid-template-columns:1fr 1fr;justify-items:center;align-content:center;gap:8px}#speech button{padding:9px 16px}}
 </style>
 <output aria-live="polite"></output>
 <button id="speak" aria-pressed="false"><svg width="24" height="30" viewBox="0 0 24 30" aria-hidden="true"><rect x="7" y="1" width="10" height="17" rx="5" fill="currentColor"/><path d="M3 13a9 9 0 0 0 18 0m-9 9v6m-5 0h10" stroke="currentColor" fill="none" stroke-width="2.5" stroke-linecap="round"/></svg><span></span></button>
 <select aria-label="Sprog til talegenkendelse"><option value="local">Lokal lydtest</option><option value="ta-IN">Tamilsk · Indien</option><option value="ta-LK">Tamilsk · Sri Lanka</option><option value="en-IN">Engelsk · Indien (test)</option><option value="da-DK">Dansk · test</option></select>
 <button type="button" id="wordImport" style="background:#17314c;color:white;font-size:15px;padding:10px 18px" hidden>Indlæs ordfil</button>
 <input type="file" id="wordFile" accept=".json,application/json" hidden>
 <div><progress hidden aria-label="Lydniveau" max="1" value="0"></progress><small>Din browser kan sende lyd til sin taletjeneste. KuttiPlay gemmer ingen optagelse.</small></div>`;
 document.querySelector('.controls').before(box);
 const button=box.querySelector('button'),label=button.querySelector('span'),lang=box.querySelector('select'),out=box.querySelector('output');
 const API=window.SpeechRecognition||window.webkitSpeechRecognition;
 const ua=navigator.userAgent;
 const ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const meter=box.querySelector("progress"),notice=box.querySelector("small"),standard=notice.textContent;
 if(ios)lang.value='en-IN';
 const browser=ios&&[['GSA/','Google'],['CriOS/','Chrome'],['FxiOS/','Firefox'],['EdgiOS/','Edge']].find(([tag])=>ua.includes(tag))?.[1];
 const micHelp=browser?'Indstillinger → Apps → '+browser+' → Mikrofon. Genindlæs siden.'
  :ios?'Tjek mikrofonadgang for den åbne browser og for dette websted.':'Tjek mikrofonadgang i browseren og på enheden.';
 let endSpeech,active,round,timer,checking,granted=false;
 const test=()=>lang.value==='da-DK';
 const readyText=()=>test()?'Sig “hej” for at teste tale på mobilen.':lang.value==='en-IN'?'Sig Vanakkam. Vi tester ordet med engelsk talegenkendelse.':'Tryk og sig வணக்கம்';
 lang.onchange=()=>{if(updateLocal())return;idle();out.textContent=granted?readyText():'Tryk for at give adgang til mikrofonen.'};
 function idle(){
  if(local()){localIdle();return}
  label.textContent=granted?(test()?'Sig hej':'Sig Vanakkam'):'Aktivér mikrofon';
  button.setAttribute('aria-pressed','false');
  lang.disabled=false;
 }
 function stop(){
  if(cancelLocal){cancelLocal();cancelLocal=null;meter.hidden=true;out.textContent='Stoppet. Tryk igen.'}
  const old=active;active=null;endSpeech=null;
  clearTimeout(timer);
  try{old?.abort()}catch{}
  if(checking||old)out.textContent='Stoppet. Tryk igen.';
  checking=null;
  idle();
 }
 function render(data){
  const next=data?.game==='vanakkam'&&data.profile.layout==='speech'?data.round:null;
  if(next!==round){
   stop();round=next;box.hidden=!next;
   example=null;
   if(next&&data.profile.localWord)lang.value='local';
   if(next&&updateLocal())return true;
   button.disabled=false;
   out.textContent=granted?readyText():'Tryk for at give adgang til mikrofonen.';
  }
  return !!next;
 }
 async function checkMic(emit){
  const request=checking={};
  label.textContent='Annuller';lang.disabled=true;
  out.textContent='Venter på mikrofonadgang …';
  timer=setTimeout(()=>{
   if(checking!==request)return;
   stop();out.textContent='Intet svar. '+micHelp;emit(4);
  },20000);
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error();
   const stream=await navigator.mediaDevices.getUserMedia({audio:true});
   const live=stream.getAudioTracks().some(track=>track.readyState==='live');
   stream.getTracks().forEach(track=>track.stop());
   if(checking!==request)return;
   if(!live)throw Error();
   granted=true;stop();
   if(!API){
    out.textContent='Mikrofon OK. Talegenkendelse mangler. Åbn linket i Safari.';
    button.disabled=true;emit(4);return;
   }
   out.textContent=(test()||lang.value==='en-IN')?readyText():'Mikrofon OK. Tryk på Sig Vanakkam.';
  }catch(error){
   if(checking!==request)return;
   stop();emit(4);
   out.textContent=error.name==='NotAllowedError'?'Mikrofon afvist. '+micHelp:'Kan ikke åbne mikrofonen. Luk andre lydapps og prøv i Safari.';
  }
 }
 let cancelLocal,example,examples=null;
 const importBtn=box.querySelector('#wordImport'),picker=box.querySelector('#wordFile');
 importBtn.onclick=()=>{
  if(examples){examples=null;updateLocal();return}
  picker.click();
 };
 picker.onchange=async()=>{
  const file=picker.files[0];picker.value='';
  if(!file)return;
  try{
   if(file.size>160000)throw Error();
   const data=JSON.parse(await file.text()),list=data.examples;
   if(data.format!=='kp-vanakkam-v1'||!Array.isArray(list)||!list.length||list.length>10||
      !list.every(seq=>Array.isArray(seq)&&seq.length>=15&&seq.length<=146&&
       seq.every(row=>Array.isArray(row)&&row.length===16&&
        row.every(x=>Number.isFinite(x)&&x>=-45&&x<=0))))throw Error();
   if(cancelLocal||!local())return;
   examples=list;example=null;
   if(round)updateLocal();
  }catch{out.textContent='Vælg en gyldig Vanakkam.json-fil.'}
 };

 const local=()=>lang.value==='local';
 function localIdle(){
  button.disabled=false;lang.disabled=false;meter.hidden=true;
  importBtn.disabled=false;
  importBtn.textContent=examples?'Fjern ordfil':'Indlæs ordfil';
  label.textContent=examples?'Sig Vanakkam':example?'Gentag ordet':'Giv eksempel';
  button.setAttribute('aria-pressed','false');
 }
 function updateLocal(){
  button.disabled=false;
  importBtn.hidden=!local();
  notice.textContent=local()&&examples?'Ordfilen bruges kun på mobilen, indtil du genindlæser siden.':local()?'Lyden bliver på mobilen. Testen sammenligner kun lyde.':'';
  if(!local()){example=null;notice.textContent=standard;return false}
  localIdle();
  out.textContent=examples?examples.length+' eksempler klar. Sig Vanakkam, når måleren vises.':'Tryk og sig Vanakkam, når måleren vises.';
  return true;
 }
 function listenLocal(emit){
  if(cancelLocal){stop();emit(8);return}
  button.setAttribute('aria-pressed','true');lang.disabled=true;
  label.textContent='Annuller';out.textContent='Starter mikrofon …';
  importBtn.disabled=true;
  cancelLocal=localWord.capture(value=>{
   if(meter.hidden){
    meter.hidden=false;meter.style.display='';emit(0);
    out.textContent='Sig Vanakkam nu …';
   }
   meter.value=value;
  },(sample,failed)=>{
   cancelLocal=null;localIdle();
   if(failed){out.textContent='Mikrofonen kunne ikke starte. '+micHelp;emit(4);return}
   if(!sample){out.textContent='Ingen tydelig lyd. Tal tættere på mikrofonen.';emit(3);return}
   if(!example&&!examples){
    example=sample;localIdle();out.textContent='Tryk og gentag Vanakkam med samme stemme.';emit(9);return;
   }
   // Experimental multi-take threshold, tuned on three examples from one speaker.
   const match=examples?examples.some(seq=>localWord.distance(seq,sample)<7.15):localWord.distance(example,sample)<6.3;
   out.textContent=match?'✓ Det ligner dit eksempel!':'Lydene er forskellige. Prøv igen.';
   emit(match?10:11);
  });
 }
 button.onclick=()=>{
  if(!round||!document.body.classList.contains('online')){out.textContent='Forbind til TV’et igen.';return}
  const diagnostic=test();
  const emit=n=>!diagnostic&&send('p'+round+':'+n);
  if(local()){listenLocal(emit);return}
  if(checking){stop();return}
  if(!granted){checkMic(emit);return}
  if(!API){out.textContent='Talegenkendelse mangler. Åbn linket i Safari.';return}
  if(active){endSpeech?.();return}
  let rec;
  const finish=(n,text)=>{
   if(active!==rec)return;
   stop();out.textContent=text;emit(n);
  };
  try{
   rec=active=new API();
   rec.lang=lang.value;rec.continuous=false;rec.interimResults=true;rec.maxAlternatives=1;
   let partial='',ending=false,heardSpeech=false;
   const evaluateWord=heard=>{
    const word=heard.toLowerCase().replace(/[.,!?।…]+$/u,'').trim();
    if(diagnostic)return finish(0,'Dansk tale virker. Jeg hørte “'+heard.slice(0,32)+'”.');
    const latin=rec.lang==='en-IN'&&/^va[nṇ]ak[ -]?kam$/.test(word);
    if(latin||word==='வணக்கம்'||word==='vanakkam'||word==='vaṇakkam')finish(1,'✓ Vanakkam!');
    else finish(2,'Jeg hørte “'+heard.slice(0,55)+'”. Prøv igen.');
   };
   const noResult=()=>{
    if(active!==rec)return;
    if(partial)return evaluateWord(partial);
    if(heardSpeech)return finish(5,'Tale registreret, men intet ord genkendt.');
    finish(6,'Ingen tekst fra taletjenesten. Prøv igen.');
   };
   endSpeech=()=>{
    if(ending||active!==rec)return;
    ending=true;clearTimeout(timer);
    label.textContent='Vent …';out.textContent='Behandler tale …';
    timer=setTimeout(noResult,3500);
    try{rec.stop()}catch{noResult()}
   };
   rec.onstart=()=>{
    if(active!==rec||ending)return;
    clearTimeout(timer);out.textContent='Jeg lytter …';emit(0);
    label.textContent='Færdig';
    timer=setTimeout(endSpeech,10000);
   };
   rec.onspeechstart=()=>{
    if(active!==rec||ending)return;
    heardSpeech=true;out.textContent='Tale registreret …';emit(7);
   };
   rec.onresult=e=>{
    if(active!==rec)return;
    const results=Array.from(e.results);
    const text=results.map(r=>r[0]?.transcript||'').join(' ').trim().normalize('NFC');
    if(!text)return;
    partial=text;
    if(results.some(r=>r.isFinal===false)){
     if(!heardSpeech)emit(7);
     heardSpeech=true;out.textContent='Hører “'+text.slice(0,55)+'” …';return;
    }
    evaluateWord(text);
   };
   rec.onerror=e=>{
    if(active!==rec)return;
    if(e.error==='no-speech')return partial||heardSpeech?noResult():finish(3,'Ingen tale registreret. Prøv igen.');
    if(ending&&e.error==='aborted')return noResult();
    const errors={
     'not-allowed':'Talegenkendelse afvist. Tjek browserens tilladelser.',
     'service-not-allowed':ios&&lang.value.startsWith('ta-')?'Tamilsk tale er utilgængelig. Prøv Engelsk · Indien (test).':ios?'Taletjenesten afviste forsøget. Tjek Diktering og Siri.'+(diagnostic?'':' Prøv Dansk · test.'):'Taletjenesten er blokeret. Tjek browserens taleindstillinger.',
     'language-not-supported':'Denne variant understøttes ikke. Prøv den anden.',
     'audio-capture':'Mikrofonen kunne ikke startes igen. Tryk for at teste.',
     network:'Taletjenesten svarer ikke. Tjek internetforbindelsen.',
     aborted:'Talegenkendelsen blev afbrudt. Tryk igen.'
    };
    if(e.error==='audio-capture'||e.error==='not-allowed')granted=false;
    finish(4,errors[e.error]||'Talegenkendelse fejlede ('+e.error+').');
   };
   rec.onend=noResult;
   label.textContent='Stop';lang.disabled=true;button.setAttribute('aria-pressed','true');
   out.textContent='Starter talegenkendelse …';
   timer=setTimeout(()=>finish(4,'Mikrofon OK. Talegenkendelsen startede ikke. Tjek Diktering og Siri.'),12000);
   rec.start();
  }catch{stop();emit(4);out.textContent='Kan ikke starte talegenkendelse. Prøv i Safari.'}
 };
 return {render,stop};
})();
