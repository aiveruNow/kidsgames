from pathlib import Path

def inject(s):
    s=s.replace('</style>',(Path('tools/tv-picker')/'picker.css').read_text()+'</style>',1).replace('</span></header>','''</span><button id="tvOpen" aria-label="Vælg TV"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="2" y="4" width="20" height="14" rx="3"/><path d="M8 21h8"/></svg></button></header>''',1)

    s=s.replace('<section id="lost"',(Path('tools/tv-picker')/'picker.html').read_text()+'<section id="lost"',1).replace('<button id="retry">','<button id="tvChoose">Vælg TV</button>\n<button id="retry">',1)

    s=s.replace('let socket,timer,pulse,attempts=0,lastSeen=0;', 'let socket,timer,pulse,attempts=0,lastSeen=0;\n'+(Path('tools/tv-picker')/'picker.js').read_text())

    s=s.replace("   token=key;","   remember(key);token=key;").replace("    token='';","    screens.delete(token);saveScreens();token='';").replace("   code=fresh;","   if(closed)return;\n   remember(fresh);code=fresh;")

    s=s.replace('Vælg Connect på TV’et, og scan koden for at gemme denne enhed.', 'Åbn Connect på TV’et. Vælg TV for at bruge en pinkode, eller scan QR-koden.')

    s=s.replace("function connect(){\n clearTimeout(timer);","function connect(){\n if(socket)return;\n clearTimeout(timer);",1)
    s=s.replace("if(document.hidden)suspend();else if(!socket){if(el('lost').hidden)attempts=0;connect()}","clearTimeout(backgroundTimer);clearTimeout(probeTimer);\n if(document.hidden){\n  remote.stop();send('release');\n  backgroundTimer=setTimeout(()=>{if(document.hidden)suspend()},4500);\n }else if(!paused){\n  if(socket?.readyState===1){\n   const current=socket,started=Date.now();\n   send('ping');\n   probeTimer=setTimeout(()=>{if(socket===current&&lastSeen<started)current.close()},1200);\n  }else if(!socket){attempts=0;connect()}\n }",1)
    s=s.replace("if(!paused&&token){suspend();attempts=1;connect()}","if(!paused&&token&&socket?.readyState!==1){suspend();attempts=1;searching()}",1)
    s=s.replace("send('p'+state.round+':'+mask);","if(socket?.readyState===1)socket.move('p'+state.round+':'+mask);",1)
    s=s.replace("let pc,dc,closed=false","let pc,dc,motion,closed=false",1)
    s=s.replace("  close(){\n   if(closed)return;\n   closed=true;clearTimeout(timer);","  move(value){\n   if(motion?.readyState==='open')motion.send(value);\n   else ws.send(value);\n  },\n  async stats(){\n   if(closed||!pc)return;\n   const report=await pc.getStats();\n   let pair;\n   report.forEach(r=>{if(r.type==='transport'&&r.selectedCandidatePairId)pair=report.get(r.selectedCandidatePairId)});\n   if(!pair)report.forEach(r=>{if(r.type==='candidate-pair'&&r.nominated&&r.state==='succeeded')pair=r});\n   if(pair)return {type:report.get(pair.localCandidateId)?.candidateType,rtt:pair.currentRoundTripTime};\n  },\n  close(){\n   if(closed)return;\n   closed=true;clearTimeout(timer);",1)
    s=s.replace("  ws.onmessage?.({data});","  if(data==='features motion1'){\n   if(!motion&&pc)try{motion=pc.createDataChannel('motion1')}catch{}\n   return;\n  }\n  ws.onmessage?.({data});",1)
    s=s.replace("timer=setTimeout(()=>ws.close(),35000)","timer=setTimeout(()=>ws.close(),18000)",1)
    s=s.replace("  if(await outdated(code,saved)||closed)return;","  if(code===saved)outdated(code,saved).catch(()=>{});\n  else if(await outdated(code,saved)||closed)return;",1)
    s=s.replace("const request=await call('offer',code,{sdp});","const request=await Connect17.offer(code,sdp);",1)
    s=s.replace("const request=await call('offer',saved,{sdp:await local(p,await p.createOffer())});","const request=await Connect17.offer(saved,await local(p,await p.createOffer()));",1)
    s=s.replace(" return {random,call,delay,peer,local};"," async function offer(secret,sdp){\n  let res;\n  try{res=await call('offer_fast',secret,{sdp})}catch(err){\n   if(!/^Signal (400|404)$/.test(err.message))throw err;\n  }\n  if(!res)return call('offer',secret,{sdp});\n  if(/^kp-wake-[a-f0-9-]{36}$/.test(res.topic)){\n   const message={topic:res.topic,event:'wake',payload:{},private:false};\n   fetch(endpoint.split('/rest/')[0]+'/realtime/v1/api/broadcast',{method:'POST',credentials:'omit',\n    headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({messages:[message]})}).catch(()=>{});\n  }\n  return res.request;\n }\n return {random,call,delay,peer,local,offer};",1)
    s=s.replace("await delay(n<4?600:1400);","await delay(n<3?200:n<7?450:1050);",1)
    s=s.replace("Date.now()-lastSeen>12000","Date.now()-lastSeen>5000",1)
    s=s.replace("  attempts++;\n  searching();","  attempts++;retries++;\n  searching();",1)
    s=s.replace("Math.min(5000,500*attempts)","Math.min(4500,250*2**Math.min(5,attempts-1))+Math.random()*180",1)
    s=s.replace(" const ws=connectRTC(token);"," if(!dialing)dialing=performance.now();\n const ws=connectRTC(token);",1)
    s=s.replace("   remember(key);token=key;","   connectedIn=performance.now()-dialing;dialing=0;\n   remember(key);token=key;",1)
    s=s.replace("function findTV(){\n stopReader();","function findTV(){\n dialing=0;stopReader();",1)
    s=s.replace("remove('brief'),5500","remove('brief'),2200",1)
    s=s.replace(" panel.hidden=!title;"," document.body.classList.toggle('seeking',busy);\n panel.hidden=!title;",1)
    s=s.replace(" let held=null;"," let held=null;\n document.addEventListener('visibilitychange',()=>{if(document.hidden){held=null;button.classList.remove('hit')}});",1)
    s=s.replace("await delay(600);answer=await call('receive',saved","await delay(n<3?220:680);answer=await call('receive',saved",1)
    s=s.replace("if(!request)throw Error('not paired');","if(!request){\n   if(!closed){paused=true;el('guide').textContent='Parringen er fjernet. Vælg TV, eller scan en ny kode.'}\n   throw Error('not paired');\n  }",1)
    s=s.replace("   remember(fresh);code=fresh;","   code=fresh;",1)
    s=s.replace("   try{localStorage.setItem(storageKey,code)}catch{}","   // Persist only after the TV acknowledges the connection.",1)
    return controls(inject_host(s))

root=Path('tools/tv-picker')
def inject_host(s):
 for a,b in [
 ('</style>',(root/'host.css').read_text()+'</style>'),
 ('const mode=remote.mode;', (root/'host.js').read_text()+'const mode=value=>{remote.mode(value);menuRole.mode(value)};'),
 ("  if(type==='ready'){","  if(type==='host'){menuRole.state(player,key);return}\n  if(type==='ready'){\n   menuRole.ready(player);"),
 ("document.body.classList.remove('online');","menuRole.reset();document.body.classList.remove('online');")]:
  assert a in s,a
  s=s.replace(a,b,1 if a=='</style>' else -1)
 return s


def controls(s):
    css="""
 .duelSpectator #banner:after{content:'Du er tilsluttet'}
 .regSetup #tiles[data-kind=numbers]{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;max-height: min(45dvh,310px)}
 .regSetup #tiles[data-kind=numbers] button{border-radius:16px;max-height:none;font-size:clamp(18px,5vmin,30px)}
 .regSetup #tiles[data-kind=numbers] button[aria-pressed]{order:-1;background:#ffffff0d;box-shadow:none;border:1px solid #ffffff44;font-size:clamp(15px,4vmin,21px)}
 .regSetup #tiles[data-kind=numbers] button[aria-pressed=true]{color:#1c203c;background:#ffd35b;border-color:#ffe79e}
 .regSetup #tiles[data-kind=numbers] button[aria-pressed=true]:before{content:'✓ ';margin-right:5px}
 .regSetup #tools,.regSetup #playIcon{display:none!important}
 .regSetup #gameTitle{max-width:100%;font-size:clamp(17px,5.2vmin,26px)}
 @media(orientation:landscape){
 .regSetup #tiles[data-kind=numbers]{grid-template-columns:repeat(4,minmax(0,1fr));max-height:47dvh;gap:8px}
 .regSetup #tiles button[aria-pressed]{grid-column:span 2}
 }
"""
    for a,b in [
        (" .duelPick #tiles[data-kind=numbers]{",css+" .duelPick #tiles[data-kind=numbers]{"),
        ("if(y< -length*.66)bits|=8;","if(y< -length*.66&&state?.profile?.upBit===128)bits|=128;"),
        ("bits&[8,2,4,1]","bits&[128,2,4,1]"),
        ("  const reg=game==='regneliv'","""  const reg=game==='regneliv'
  const setup=reg&&items.length===6&&!!p.playerCount
  document.body.classList.toggle('regSetup',setup)
  document.body.classList.toggle('duelSpectator',reg&&!!p.spectator)
  if(setup||reg&&p.waiting)el('toggle').hidden=true"""),
        ("   b.textContent=String(v).slice(0,10);","""   b.textContent=String(v).slice(0,10);
   if(setup&&i>=4)b.setAttribute('aria-pressed',String(i===p.playerCount+3));""")]:
        assert s.count(a)==1,a
        s=s.replace(a,b)
    return s
