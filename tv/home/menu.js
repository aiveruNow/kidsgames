'use strict';
const $=id=>document.getElementById(id);
const buttons=[$('play'),$('menu')];
let index=0, column=0;
function select(n){buttons[n].focus({preventScroll:true})}
function openCategory(i,title){
 $('name').textContent=title;
 $('picture').replaceChildren(cover(i));
 $('shade').hidden=false;
 $('return').focus({preventScroll:true});
}
function closeCategory(){
 if(window.skipKuttiIntro?.())return true;
 if(videoList.close())return true;
 if(panel.close())return true;
 if(shelf){
   shelf.panel.remove();
   shelf=null;
   document.querySelector('main').inert=false;
   select(index);
   return true;
 }
 if($('shade').hidden)return false;
 $('shade').hidden=true;
 select(index);
 return true;
}
$('return').onclick=closeCategory;
const params=new URLSearchParams(location.search);

const rows=[];
let connectIndex=-1;
if(params.get('connect')==='1'){
 const connect=document.createElement('button');
 connect.id='connect';
 connect.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="3"/><path d="M10 18h4"/></svg>Connect';
 connect.onclick=()=>{select(0);location.href='/connect'};
 $('menu').before(connect);
 connectIndex=buttons.push(connect)-1;
}

const play=id=>{location.href='/play/'+id};

const panel=(()=>{
 const main=document.querySelector('main'),box=$('panel');
 // Only TV apps with these settings routes ask for the extra tiles.
 if(params.get('console')!=='2')document.querySelectorAll('[data-setting]').forEach(b=>b.remove());
 const items=[...box.querySelectorAll('button')],columns=2;
 if(/^[0-9.]{1,12}$/.test(params.get('app')||''))$('version').textContent='KuttiPlay '+params.get('app');
 let timer;
 const isOpen=()=>main.classList.contains('panel-open');
 function tick(){
   const now=new Date();
   $('date').textContent=now.toLocaleDateString('da-DK',{weekday:'long',day:'numeric',month:'long'});
   $('clock').textContent=now.toLocaleTimeString('da-DK',{hour:'2-digit',minute:'2-digit'});
 }
 function open(){
   if(isOpen())return;
   tick();timer=setInterval(tick,1000);
   box.inert=false;
   main.classList.add('panel-open');
   items[0].focus({preventScroll:true});
 }
 function close(){
   if(!isOpen())return false;
   clearInterval(timer);
   main.classList.remove('panel-open');
   box.inert=true;
   select(index);
   return true;
 }
 function key(e){
   if(!isOpen())return false;
   const i=items.indexOf(document.activeElement);
   if(['Enter','Select',' '].includes(e.key)){if(!e.repeat)items[i]?.click();return true}
   if(e.key==='ArrowLeft'&&i%columns===0){close();return true}
   const next=e.key==='ArrowLeft'?i-1:e.key==='ArrowRight'?(i%columns===0?i+1:i):e.key==='ArrowUp'?i-columns:i+columns;
   items[next]?.focus({preventScroll:true});
   return true;
 }
 items.forEach(b=>{const url=b.dataset.setting?'/settings/'+b.dataset.setting:'/update';b.onclick=()=>{close();location.href=url}});
 $('panel-shade').onclick=close;
 return {open,close,key};
})();
$('menu').onclick=panel.open;
// The remote's Menu button calls this from the TV app.
window.openMenu=()=>{if(!shelf&&!document.querySelector('main').inert&&$('shade').hidden&&!window.skipKuttiIntro)panel.open()};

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

let shelf=null;
function openShelf(item,last){
 const panel=document.createElement('div');
 panel.className='video-list game-shelf';
 panel.setAttribute('role','dialog');
 panel.setAttribute('aria-modal','true');
 panel.setAttribute('aria-label',item.title);
 panel.innerHTML=`<header><button class="video-back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M11 4L3 12l8 8M3 12h18"/></svg>Tilbage</button></header><section><h2></h2><nav><div class="track"></div></nav></section>`;
 panel.querySelector('header').prepend(document.querySelector('main .brand').cloneNode(true));
 const back=panel.querySelector('button');
 back.onclick=closeCategory;
 const section=panel.querySelector('section'),track=panel.querySelector('.track');
 section.querySelector('h2').textContent=item.title;
 const line={section,track,offset:0,ids:item.games.map(g=>g.id)};
 const entries=item.games.map((game,i)=>{
   const btn=document.createElement('button'),caption=document.createElement('span');
   btn.className='tile';btn.dataset.game=game.id;
   caption.className='caption';caption.textContent=game.title;
   btn.append(gameCover(game),caption);
   btn.onclick=()=>play(game.id);
   btn.onfocus=()=>{item.selected=game.id;showWindow(line,i)};
   track.append(btn);
   return btn;
 });
 document.querySelector('main').inert=true;
 document.body.append(panel);
 shelf={panel,back,entries,line,item};
 entries[Math.max(0,line.ids.indexOf(last||item.selected))].focus({preventScroll:true});
}
function shelfKey(e){
 const {entries,back,line,item}=shelf;
 const i=entries.indexOf(document.activeElement);
 if(['Enter','Select',' '].includes(e.key)){
   if(!e.repeat)(entries[i]||back).click();
   return;
 }
 if(e.key==='ArrowUp')back.focus();
 if(e.key==='ArrowDown'&&i<0)entries[line.ids.indexOf(item.selected)].focus({preventScroll:true});
 if(i>=0&&['ArrowLeft','ArrowRight'].includes(e.key))
   entries[i+(e.key==='ArrowRight'?1:-1)]?.focus({preventScroll:true});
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
   if(item.games)btn.category=item;
   btn.onclick=()=>{index=id;if(item.games)openShelf(item);else if(item.video)videoList.open(item.video);else if(item.id)play(item.id);else openCategory(item.preview,item.title)};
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
 return position-start;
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
 const categories=new Set(catalog.previews.flatMap(group=>group.titles));
 for(const [label,games] of groups){
   if(categories.has(label))continue;
   addRow(label,games);
 }
 const videos=params.get('videos')==='1'?(catalog.videos||[]).map(video=>({video,title:video.section})):[];
 let preview=0;
 for(const group of catalog.previews){
   const items=group.titles.map(title=>({title,games:groups.get(title),preview:preview++%art.length}));
   if(group.section==='Gå på opdagelse')items.unshift(...videos.splice(0));
   if(items.length)addRow(group.section,items);
 }
 if(videos.length)addRow('Videoer',videos);
 bindNavigation();
 const last=params.get('last');
 const parent=buttons.findIndex(b=>b.category?.games.some(g=>g.id===last));
 if(parent>=0){
   select(parent);
   openShelf(buttons[parent].category,last);
 }else select(Math.max(0,buttons.findIndex(b=>b.dataset.game===last)));
}

function bindNavigation(){
buttons.forEach((btn,i)=>btn.onfocus=()=>{
 index=i;
 const row=rows.findIndex(line=>line.ids.includes(i));
 if(row>=0)column=showWindow(rows[row],rows[row].ids.indexOf(i));
 const shift=row>0?rows[row-1].section.offsetTop-innerWidth*.095:0;
 $('stage').style.transform='translateY('+(-shift)+'px)';
 document.querySelector('header').classList.toggle('scrolled',row>0);

});
document.addEventListener('keydown',e=>{
 const k=e.key;
 if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Enter','Select','Escape','Backspace',' '].includes(k))return;
 e.preventDefault();
 if(k==='Escape'||k==='Backspace'){closeCategory();return}
 if(shelf){shelfKey(e);return}
 if(videoList.key(e))return;
 if(panel.key(e))return;
 if(['Enter','Select',' '].includes(k)){
   if(!e.repeat)($('shade').hidden?buttons[index]:$('return')).click();
   return;
 }
 if(!$('shade').hidden)return;
 if(index===1){
   if(k==='ArrowDown')select(0);
   if(k==='ArrowLeft')select(connectIndex>=0?connectIndex:0);
   return;
 }
 if(index===connectIndex){
   if(k==='ArrowRight')select(1);
   if(k==='ArrowDown'||k==='ArrowLeft')select(0);
   return;
 }
 if(index===0){if((k==='ArrowUp'||k==='ArrowRight'))select(connectIndex>=0?connectIndex:1);if(k==='ArrowDown')select(rows.length?at(0):0);return}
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
 panel.open();
});
