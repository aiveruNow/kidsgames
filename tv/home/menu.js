'use strict';
const $=id=>document.getElementById(id);
const buttons=[$('play'),$('update')];
let index=0, column=0;
function select(n){buttons[n].focus({preventScroll:true})}
function openCategory(i,title){
 $('name').textContent=title;
 $('picture').replaceChildren(cover(i));
 $('shade').hidden=false;
 $('return').focus({preventScroll:true});
}
function closeCategory(){
 if(videoList.close())return true;
 if($('shade').hidden)return false;
 $('shade').hidden=true;
 select(index);
 return true;
}
$('return').onclick=closeCategory;
const params=new URLSearchParams(location.search);

const rows=[];
const play=id=>{location.href='/play/'+id};
$('update').onclick=()=>{location.href='/update'};

function gameCover(game){
 const icon=['numbers','balloons','stars','chest'].indexOf(game.art);
 if(icon>=0&&!game.cover)return royalCover(icon);
 const box=document.createElement('span');
 box.className='cover fallback';
 box.setAttribute('aria-hidden','true');
 box.textContent=game.title.slice(0,1);
 if(game.cover){
   const image=new Image();
   image.alt='';
   image.onload=()=>box.replaceChildren(image);
   image.src='/games/'+game.id+'/'+game.cover;
 }
 return box;
}

function addRow(label,items){
 const section=document.createElement('section'), heading=document.createElement('h2'), nav=document.createElement('nav');
 heading.textContent=label;
 nav.setAttribute('aria-label',label);
 const track=document.createElement('div');
 track.className='track';
 nav.append(track);
 const line={ids:[],offset:0,track,section};
 rows.push(line);
 for(const item of items){
   const btn=document.createElement('button'),caption=document.createElement('span');
   caption.className='caption';caption.textContent=item.title;btn.className='tile';
   btn.append(item.video?videoCover():item.id?gameCover(item):cover(item.preview),caption);
   const id=buttons.length;
   if(item.id)btn.dataset.game=item.id;
   btn.onclick=()=>{index=id;if(item.video)videoList.open(item.video);else if(item.id)play(item.id);else openCategory(item.preview,item.title)};
   track.append(btn);buttons.push(btn);line.ids.push(id);
 }
 section.append(heading,nav);$('rows').append(section);
 showWindow(line,0);
}

const visibleCards=4;
function showWindow(line,position){
 const start=Math.min(position,Math.max(line.offset,position-visibleCards+1));
 line.offset=start;
 line.section.classList.toggle('more-left',start>0);
 line.section.classList.toggle('more-right',start+visibleCards<line.ids.length);
 line.track.style.transform='translateX(calc('+(-start*100/visibleCards)+'% - '+start+' * var(--gap) / '+visibleCards+'))';
 column=position-start;
}
function at(row){
 const {ids,offset}=rows[row];
 return ids[Math.min(offset+column,ids.length-1)];
}

function render(catalog){
 const hero=catalog.games.find(g=>g.id===catalog.featured);
 $('play').onclick=()=>play(hero.id);
 if(hero.id!=='hej-banan'){
   const heading=document.createElement('h1');
   heading.textContent=hero.title;
   document.querySelector('.title').replaceWith(heading);
   document.querySelector('.meta').textContent=hero.section||'Spil nu';
   document.querySelector('.hero p').textContent=hero.description||'';
   document.querySelector('.art').remove();
   if(hero.cover)document.querySelector('.hero').style.background='linear-gradient(90deg,#080e17 28%,transparent 90%),url(/games/'+hero.id+'/'+hero.cover+') right center/auto 100% no-repeat';
 }
 const groups=new Map();
 for(const game of catalog.games){
   if(game.id===hero.id)continue;
   if(!groups.has(game.section))groups.set(game.section,[]);
   groups.get(game.section).push(game);
 }
 for(const [label,games] of groups){
   addRow(label,games);
 }
 const videos=params.get('videos')==='1'?(catalog.videos||[]).map(video=>({video,title:video.section})):[];
 let preview=0;
 for(const group of catalog.previews){
   const items=group.titles.map(title=>({title,preview:preview++%art.length}));
   if(group.section==='Gå på opdagelse')items.unshift(...videos.splice(0));
   if(items.length)addRow(group.section,items);
 }
 if(videos.length)addRow('Videoer',videos);
 bindNavigation();
 const last=params.get('last');
 select(Math.max(0,buttons.findIndex(b=>b.dataset.game===last)));
}

function bindNavigation(){
buttons.forEach((btn,i)=>btn.onfocus=()=>{
 index=i;
 const row=rows.findIndex(line=>line.ids.includes(i));
 if(row>=0)showWindow(rows[row],rows[row].ids.indexOf(i));
 const shift=row>0?rows[row-1].section.offsetTop-innerWidth*.095:0;
 $('stage').style.transform='translateY('+(-shift)+'px)';
 document.querySelector('header').classList.toggle('scrolled',row>0);

});
document.addEventListener('keydown',e=>{
 const k=e.key;
 if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Enter','Select','Escape','Backspace',' '].includes(k))return;
 e.preventDefault();
 if(k==='Escape'||k==='Backspace'){closeCategory();return}
 if(videoList.key(e))return;
 if(['Enter','Select',' '].includes(k)){
   if(!e.repeat)($('shade').hidden?buttons[index]:$('return')).click();
   return;
 }
 if(!$('shade').hidden)return;
 if(index===1){if(k==='ArrowDown'||k==='ArrowLeft')select(0);return}
 if(index===0){if(k==='ArrowUp'||k==='ArrowRight')select(1);if(k==='ArrowDown')select(rows.length?at(0):0);return}
 const row=rows.findIndex(line=>line.ids.includes(index));
 const position=rows[row].ids.indexOf(index);
 if(k==='ArrowUp')select(row===0?0:at(row-1));
 if(k==='ArrowDown' && rows[row+1])select(at(row+1));
 if(k==='ArrowLeft' && position>0)select(index-1);
 if(k==='ArrowRight' && position<rows[row].ids.length-1)select(index+1);
});

}
fetch('../catalog.json',{cache:'no-store'}).then(response=>response.json()).then(render).catch(()=>{
 $('message').textContent='Kunne ikke åbne spiloversigten. Prøv Opdater.';
 $('update').focus();
});
