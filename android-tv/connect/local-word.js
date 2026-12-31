// One-speaker imitation test. Compare spectral sequences, never infer a word or accent.
globalThis.KuttiSpeechModel=(()=>{
 const edges=[140,260,390,540,720,930,1170,1450,1770,2140,2570,3060,3620,4260,5000,5900,7000];
 function sample(db,hz){
  const bands=[];
  for(let i=1;i<edges.length;i++){
   const a=Math.round(edges[i-1]/hz),b=Math.round(edges[i]/hz);
   let power=0;
   for(let j=a;j<b;j++)power+=10**(db[j]/10);
   bands.push(10*Math.log10(1e-12+power/(b-a)));
  }
  const peak=Math.max(...bands);
  return {peak,bands:bands.map(x=>Math.max(-45,x-peak))};
 }
 function trim(frames){
  const peaks=frames.map(f=>f.peak).sort((a,b)=>a-b);
  if(peaks.length<16)return null;
  const high=peaks[Math.floor(.94*peaks.length)],low=peaks[Math.floor(.12*peaks.length)];
  if(high< -75||high-low<10)return null;
  const voiced=frames.map(f=>f.peak>Math.max(low+6,high-24));
  const first=voiced.indexOf(true),last=voiced.lastIndexOf(true);
  if(voiced.filter(Boolean).length<10||last-first<14||last-first>145)return null;
  return frames.slice(first,last+1).map(f=>f.bands);
 }
 function distance(a,b){
  const ratio=a.length/b.length;
  if(ratio<.5||ratio>2)return Infinity;
  let row=Array(b.length+1).fill(Infinity);row[0]=0;
  for(let i=1;i<=a.length;i++){
   const next=Array(b.length+1).fill(Infinity);
   for(let j=1;j<=b.length;j++){
    if(Math.abs(i/a.length-j/b.length)>.26)continue;
    const cost=a[i-1].reduce((sum,x,k)=>sum+(x-b[j-1][k])**2,0)/a[0].length;
    next[j]=Math.min(row[j-1]+2*cost,row[j]+cost+4,next[j-1]+cost+4);
   }
   row=next;
  }
  return Math.sqrt(row[b.length]/(a.length+b.length));
 }
 function capture(level,done){
  let ctx,stream,timer,interval,closed=false;
  function close(){
   closed=true;clearTimeout(timer);clearInterval(interval);
   stream?.getTracks().forEach(t=>t.stop());
   if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{});
  }
  function finish(data,error){if(!closed){close();done(data,error)}}
  async function begin(){
   ctx=new (window.AudioContext||window.webkitAudioContext)();
   const resume=ctx.resume().catch(()=>null);
   stream=await navigator.mediaDevices.getUserMedia({audio:true});
   if(closed){close();return}
   await resume;
   if(closed)return;
   if(ctx.state!=='running')throw Error();
   const analyser=ctx.createAnalyser();
   analyser.fftSize=2048;analyser.smoothingTimeConstant=0;
   ctx.createMediaStreamSource(stream).connect(analyser);
   const bins=new Float32Array(analyser.frequencyBinCount),frames=[];
   clearTimeout(timer);
   level(0);
   interval=setInterval(()=>{
    analyser.getFloatFrequencyData(bins);
    const frame=sample(bins,ctx.sampleRate/analyser.fftSize);
    frames.push(frame);level(Math.min(1,Math.max(0,(frame.peak+85)/60)));
   },16);
   timer=setTimeout(()=>finish(trim(frames)),3000);
  }
  timer=setTimeout(()=>finish(null,true),20000);
  begin().catch(()=>finish(null,true));
  return close;
 }
 function create(examples,threshold){
  if(!Number.isFinite(threshold)||threshold<=0)throw RangeError('threshold');
  const valid=seq=>Array.isArray(seq)&&seq.length>=15&&seq.length<=146&&
    seq.every(row=>Array.isArray(row)&&row.length===16&&
      row.every(x=>Number.isFinite(x)&&x>=-45&&x<=0));
  if(!Array.isArray(examples)||!examples.length||examples.length>10||!examples.every(valid))
    throw TypeError('Invalid reference data');
  const references=examples.map(seq=>seq.map(row=>row.slice()));
  return Object.freeze({matches(sample){
    return valid(sample)&&references.some(seq=>distance(seq,sample)<threshold);
  }});
 }
 return Object.freeze({version:1,capture,create});
})();
