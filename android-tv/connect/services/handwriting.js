// Unordered stroke templates. Each pair of digits is an x,y point on a 10 by 10 grid.
// Spaces start a new stroke. Compare the shapes in both directions, independent of pen order.
globalThis.KuttiHandwriting=(()=>{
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
 function classify(lines,letters){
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

 function recognize(lines, mode='numbers'){
  if(!['numbers','letters'].includes(mode))throw RangeError('mode');
  if(!Array.isArray(lines)||!lines.length||lines.length>30)return null;
  let points=0;
  for(const stroke of lines){
   if(!Array.isArray(stroke)||(points+=stroke.length)>1600)return null;
   for(const p of stroke){
    if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))return null;
   }
  }
  if(points<2)return null;
  const value=classify(lines.filter(line=>line.length),mode==='letters');
  return value==='?'?null:value;
 }
 return Object.freeze({version:1,recognize});
})();
