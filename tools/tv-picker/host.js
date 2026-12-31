const menuRole=(()=>{
 const colors=['#ff737b','#65aeff','#ffd23f','#62da8b'];
 const install=el('install'),badge=document.createElement('button'),sheet=document.createElement('dialog'),wait=document.createElement('section');
 badge.id='hostBadge';badge.hidden=true;
 badge.innerHTML='<svg viewBox="0 0 24 20" fill="currentColor" aria-hidden="true"><path d="M2 4Q1 3 1 5L4 15H20L23 5Q23 3 21 4L16 8L13 2Q12 0 11 2L8 8Z"/><rect x="4" y="17" width="16" height="2" rx="1"/></svg>';
 el('status').after(badge);
 sheet.id='hostSheet';sheet.setAttribute('aria-labelledby','hostTitle');
 sheet.innerHTML='<h2 id="hostTitle">Giv styringen til</h2><div id="hostChoices"></div><button id="hostCancel">Annuller</button>';
 document.body.append(sheet);
 el('hostCancel').onclick=()=>sheet.close();
 wait.hidden=true;wait.id='hostWait';wait.setAttribute('role','status');
 wait.innerHTML='<h2></h2><p></p>';
 document.querySelector('.controls').before(wait);
 function icon(n){
  const svg=install.querySelector('svg').cloneNode(true);
  svg.querySelector('defs')?.remove();
  svg.style.color=colors[n-1];svg.setAttribute('aria-hidden','true');
  return svg;
 }
 let me=0,host=0,mask=0,menu=false,hold,ignoreClick=false;
 const online=n=>n>0&&!!(mask&(1<<(n-1)));
 function update(){
  const mine=menu&&host===me&&me>0,guest=menu&&host>0&&!mine;
  document.body.classList.toggle('menuHost',mine);
  document.body.classList.toggle('menuGuest',guest);
  wait.hidden=!guest;badge.hidden=!mine;
  if(guest){
   wait.querySelector('svg')?.remove();
   wait.prepend(icon(host));
   wait.querySelector('h2').textContent=online(host)?'Spiller '+host+' vælger spil':'Finder spiller '+host+' igen …';
   wait.querySelector('p').textContent='Du er spiller '+me+'. Din controller er klar, når spillet starter.';
  }
  const peers=colors.map((_,i)=>i+1).filter(n=>online(n)&&n!==me);
  badge.disabled=!peers.length;
  badge.setAttribute('aria-label',peers.length?'Du styrer menuen. Giv styringen videre':'Du styrer menuen');
  if(!mine||!peers.length){clearTimeout(hold);if(sheet.open)sheet.close()}
  if(mine)el('hostChoices').replaceChildren(...peers.map(n=>{
   const b=document.createElement('button');
   b.append(icon(n),'Spiller '+n);
   b.onclick=()=>{if(me===host&&online(n)&&menu)send('give'+n);sheet.close()};
   return b;
  }));
 }
 function open(){if(!badge.hidden&&!badge.disabled&&!sheet.open){send('release');sheet.showModal()}}
 badge.onclick=open;
 install.disabled=false;
 install.addEventListener('pointerdown',e=>{
  ignoreClick=false;clearTimeout(hold);
  if(e.isPrimary&&!badge.hidden&&!badge.disabled)hold=setTimeout(()=>{ignoreClick=true;open()},2000);
 });
 for(const event of ['pointerup','pointercancel','pointerleave'])install.addEventListener(event,()=>clearTimeout(hold));
 install.addEventListener('click',e=>{
  if(ignoreClick){ignoreClick=false;e.stopImmediatePropagation();return}
  if(standalone)open();
 },true);
 document.addEventListener('visibilitychange',()=>clearTimeout(hold));
 return {
  ready(n){me=Number(n);host=mask=0;update()},
  state(n,bits){host=Number(n);mask=Number(bits);update()},
  mode(value){if(menu!==(value==='menu')){menu=value==='menu';update()}},
  reset(){host=mask=me=0;update()}
 };
})();
