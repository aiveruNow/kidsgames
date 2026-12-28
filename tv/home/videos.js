'use strict';
// Five reusable slots keep navigation stable while the feed loads.
function addVideos({section,channel}){
 const row=document.createElement('section'), heading=document.createElement('h2');
 const nav=document.createElement('nav'), info=document.createElement('small');
 heading.textContent=section;
 heading.append(info);
 nav.setAttribute('aria-label',section);
 row.className='videos';
 row.append(heading,nav);
 $('rows').append(row);
 const line=[],slots=[];
 rows.push(line);
 let items=[],offset=0,loading=false;
 function label(i){
   const item=items[offset+i];
   info.textContent=item?'YouTube  ·  '+(offset+i+1)+' / '+items.length+'    '+item.title:'YouTube';
 }
 function paint(){
   line.length=0;
   slots.forEach(({btn,cover,caption,id},i)=>{
     const item=items[offset+i];
     btn.hidden=!item&&i!==0;
     if(!btn.hidden)line.push(id);
     cover.textContent='▶';
     if(!item){
       caption.textContent=loading?'Henter videoer …':'Prøv igen';
       return;
     }
     btn.setAttribute('aria-label',item.title);
     caption.textContent=item.title.split('|')[0].trim();
     const img=new Image();
     img.alt='';
     img.onerror=()=>img.remove();
     img.src='https://i.ytimg.com/vi/'+item.id+'/mqdefault.jpg';
     cover.append(img);
   });
   label(Math.max(0,line.indexOf(index)));
 }
 async function refresh(){
   if(loading)return;
   loading=true;paint();
   try{
     const response=await fetch('/feed/'+channel,{cache:'no-store'});
     if(!response.ok)throw Error();
     items=(await response.json()).filter(v=>/^[\w-]{11}$/.test(v.id)&&v.title);
   }catch{items=[]}
   loading=false;paint();
   if(!items.length)info.textContent='YouTube er utilgængelig. Tjek nettet, og tryk OK.';
 }
 for(let i=0;i<5;i++){
   const btn=document.createElement('button'),cover=document.createElement('span'),caption=document.createElement('span');
   btn.className='tile';cover.className='cover';caption.className='caption';
   btn.append(cover,caption);nav.append(btn);
   slots.push({btn,cover,caption,id:buttons.length});
   buttons.push(btn);
   btn.addEventListener('focus',()=>{if(items.length)label(i)});
   btn.onclick=()=>{
     if(!items.length){refresh();return}
     location.href='/watch/'+channel+'/'+items[offset+i].id;
   };
 }
 line.shiftVideo=dir=>{
   if(offset+dir<0||offset+dir+5>items.length)return;
   offset+=dir;paint();
 };
 refresh();
}
