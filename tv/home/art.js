const art=[
 ['#e1ab44','#eb653c','tiger'],['#64d6d1','#02726e','ara'],['#2391cd','#162963','world'],
 ['#ffb4a1','#ce3271','paint'],['#683ca8','#191c4a','night'],
 ['#2259a9','#23155f','123'],['#fb9159','#ad3239','book'],['#ffcc55','#ef5727','அ'],
 ['#35a8ae','#104064','ABC'],['#bf95f0','#523986','puzzle'],
 ['#e58e47','#6e263b','chimpanse'],['#72ded0','#29627e','tukan'],['#f59873','#c7434c','jaguar'],
 ['#4881bc','#30255a','morfo'],['#ffce60','#be6521','duo']
];
function cover(i){
 const [top,bottom,kind]=art[i];
 const box=document.createElement('span');
 box.className='cover';
 box.setAttribute('aria-hidden','true');
 box.style.background='linear-gradient(155deg,'+top+','+bottom+')';
 const c=document.createElement('canvas');c.width=480;c.height=270;box.append(c);
 const g=c.getContext('2d');
 function ellipse(x,y,a,b,color,angle=0){g.fillStyle=color;g.beginPath();g.ellipse(x,y,a,b,angle,0,Math.PI*2);g.fill()}
 function draw(path,color){g.fillStyle=color;g.fill(new Path2D(path))}
 function stamp(x,y,angle,fn){g.save();g.translate(x,y);g.rotate(angle);fn();g.restore()}
 function animal(id,x,y,r,flip=false){
   stamp(x,y,0,()=>{if(flip)g.scale(-1,1);window.BananArter?.draw(g,id,{r,t:.32,mode:id==='ara'||id==='morfo'?'fly':'sit'})})
 }
 function stars(){
   for(let j=0;j<37;j++){let s=1+j%3;ellipse((j*193)%480,(17+j*j*37)%244,s,s,'#fff9')}
   for(const [x,y] of [[85,68],[380,103],[126,190],[337,30]])stamp(x,y,0,()=>draw('M0 -19 Q1 0 16 0 Q1 1 0 19 Q-1 1 -16 0 Q-1 -1 0 -19','#fff4ba'))
 }
 function foliage(){
   for(const side of [0,1])stamp(side*480,270,0,()=>{
     if(side)g.scale(-1,1);
     for(let j=0;j<5;j++)stamp(0,0,j*.32,()=>draw('M0 0Q-30 -90 30 -154Q68 -57 0 0',j%2?'#07213f66':'#061c3155'))
   })
 }
 if(kind==='world'){
   stars();ellipse(240,150,112,112,'#8bdffd');ellipse(240,150,105,105,'#2674da');
   draw('M150 111L177 73 216 55 241 65 201 78 231 114 206 148 179 143 154 131Z M192 149L234 151 255 172 225 214 222 240 202 211Z M265 106L289 85 308 89 339 132 296 117 320 158 286 208 277 179 246 155Z','#78ebbb');
   stamp(236,156,-.32,()=>{g.strokeStyle='#ffdf77';g.lineWidth=7;g.beginPath();g.ellipse(0,0,180,34,0,-.8,3.8);g.stroke();draw('M116 -18L178 -67 157 -14 147 -30 121 -26Z','white')})
 }else if(kind==='night'){
   stars();draw('M260 28A98 98 0 1 0 341 172Q213 189 260 28','#ffdf89');
   for(let j=0;j<10;j++)ellipse(j*55,250+Math.sin(j)*18,75,35,j%2?'#433682':'#362e72')
 }else if(kind==='paint'){
   stamp(240,135,-.4,()=>{draw('M-122 5C-116 -136 122 -117 118 -16C112 52 15 0 37 63C53 126 -135 94 -122 5','#ffe6ab');
   ['#f35c40','#ffaf23','#399579','#4b65bf'].forEach((v,j)=>ellipse(-83+j*52,-25-35*Math.sin(j),18,18,v))});
   stamp(303,160,.8,()=>{draw('M-6 86L-12 -69Q0 -96 12 -69L6 86Z','#453976');draw('M-8 51H8V80H-8Z','white');draw('M-8 80Q-21 94 -2 116Q22 90 8 80Z','#2968aa')})
 }else if(kind==='book'){
   stars();draw('M72 77Q150 37 240 87Q330 37 408 77L399 222Q301 189 240 235Q160 189 81 222Z','#482359');
   for(let j=0;j<2;j++)stamp(240,80,0,()=>{if(j)g.scale(-1,1);draw('M0 0Q-67 -55 -148 -26L-140 107Q-56 79 0 138Z',j?'#ffebc1':'#fff7e2');for(let k=0;k<4;k++)stamp(-117,k*21,0,()=>draw('M0 0Q42 -6 88 12L88 18Q41 0 0 6Z','#d89669'))})
 }else if(kind==='puzzle'){
   for(let j=0;j<4;j++)stamp(240,135,j*Math.PI/2,()=>draw('M-94 -94H-4V-64C-40 -76 -40 -22 -4 -35V-4H-35C-23 32 -76 32 -64 -4H-94Z',['#ffcc4d','#fa7f88','#6aebdc','#caeafa'][j]))
 }else if(['123','ABC','அ'].includes(kind)){
   stars();[...kind].forEach((ch,j)=>stamp(240+(j-(kind.length-1)/2)*112,183+(j%2?-20:0),j%2?.1:-.12,()=>{
     g.textAlign='center';g.font='900 156px sans-serif';g.fillStyle='#19204166';g.fillText(ch,2,10);g.fillStyle=['#fff5cf','#ffe361','#74f5d3'][j];g.fillText(ch,0,0)
   }))
 }else{
   ellipse(237,130,103,103,'#ffecaa88');
   draw('M0 170L91 79 239 224 365 123 480 174V270H0Z','#0a203029');
   if(kind==='duo'){animal('chimpanse',143,163,85);animal('bonobo',345,163,87,true)}
   else animal(kind,236,kind==='ara'?154:145,kind==='ara'?94:110);
   foliage();
 }
 return box
}
function royalCover(i){
 const box=document.createElement('span');
 box.className='cover';
 box.setAttribute('aria-hidden','true');
 box.style.background=['linear-gradient(125deg,#aa508c,#492380)','linear-gradient(135deg,#62ded7,#2171bb)','linear-gradient(135deg,#544db4,#292560)','linear-gradient(135deg,#ef807d,#a42267)'][i];
 const star='<path d="M0 -46L13 -15L47 -13L22 10L29 41L0 25L-29 41L-22 10L-47 -13L-13 -15Z" fill="#ffdb60" stroke="#fff1a9" stroke-width="4"/>';
 const crown='<path d="M-46 16L-57 -26L-25 -9L0 -40L25 -9L57 -26L46 16Z M-44 22H44V32H-44Z" fill="#ffd455"/><path d="M0 -18L11 -4L0 10L-11 -4Z" fill="#f54270"/>';
 const art=[
   '<g transform="translate(230 51) scale(.8)">'+crown+'</g>'+['#fff2dc','#ffdc5a','#73e4e0'].map((c,j)=>'<text transform="translate('+(145+85*j)+' 163) rotate('+((j-1)*9)+')" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="108" fill="'+c+'">'+(j+1)+'</text>').join(''),
   ['#ffb62e','#ef4671','#8245ce'].map((c,j)=>'<g transform="translate('+(130+100*j)+' '+(j===1?73:102)+') rotate('+((j-1)*12)+')"><path d="M0 55Q-22 85 1 152" stroke="white" fill="none" stroke-width="3"/><ellipse rx="48" ry="56" fill="'+c+'"/><ellipse cx="-23" cy="-29" rx="8" ry="12" fill="#fff9"/><text y="23" text-anchor="middle" font-size="64" font-family="sans-serif" font-weight="bold" fill="white">'+[4,7,5][j]+'</text></g>').join(''),
   '<g transform="translate(136 98) rotate(-17)">'+star+'</g><g transform="translate(230 70)">'+star+'</g><g transform="translate(324 98) rotate(17)">'+star+'</g><path d="M186 146 Q230 201 274 146" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/>',
   '<rect x="122" y="58" width="216" height="112" rx="20" fill="#702051" stroke="#ffca4b" stroke-width="9"/><g transform="translate(230 61)">'+crown+'</g><path d="M119 100H341V156Q341 177 318 177H142Q119 177 119 156Z" fill="#ea4984" stroke="#ffce55" stroke-width="9"/><path d="M195 120L211 102H249L265 120L230 155Z" fill="#67e4e4" stroke="white" stroke-width="5"/><path d="M195 120H265L230 155Z" fill="#339ac4"/>'
 ];
 box.innerHTML='<svg viewBox="0 0 460 200"><g fill="#ffffff15"><circle cx="230" cy="145" r="152"/><circle cx="230" cy="145" r="124"/></g><path fill="#fff9" d="M52 48l6 17 13 5-13 5-6 17-5-17-13-5 13-5ZM394 115l6 17 13 5-13 5-6 17-5-17-13-5 13-5Z"/>'+art[i]+'</svg>';
 return box;
}
