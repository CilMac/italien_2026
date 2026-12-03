/* Shared return trail, adapted from Nihongo captureContext/restoreContext. */
const ContextNavigation=(()=>{
  const trail=[];let pending=null;
  const bar=document.createElement('nav');bar.id='context-return';bar.hidden=true;bar.setAttribute('aria-label','Retour au point de départ');document.querySelector('#main').before(bar);
  const hash=()=>location.hash||'#lecons';
  function update(){const last=trail.at(-1);bar.innerHTML=last?`<a href="${esc(last.hash)}" data-context-back aria-label="${esc(last.label)}"><span aria-hidden="true">←</span> <span>${esc(last.label)}</span></a>`:'';sync();}
  // Chapitre du Guide (3 décembre 2026, CilMac) : « Retour au sommaire » reste toujours à sa place au-dessus du titre ;
  // c'est le retour général du haut qui s'efface quand il mène exactement au même endroit (arrivée depuis le sommaire).
  // Le lien du sommaire restaure alors l'état mémorisé (position, accordéons), comme le retour général.
  function sync(){const last=trail.at(-1);bar.hidden=!last||last.hash==='#guide'&&/^#guide\/\d+/.test(hash());}
  function capture(link){
    return {hash:hash(),label:link.closest('#corpus-search')?'Retour à la recherche':link.closest('#saved')?'Retour aux favoris':/^#guide\/\d+/.test(hash())?'Retour au chapitre':({lecons:'Retour à la leçon',dictionnaire:'Retour au dictionnaire',guide:'Retour au guide',expressions:'Retour aux expressions',grammaire:'Retour à la grammaire',favoris:'Retour aux favoris',recherche:'Retour à la recherche'})[route().tab]||'Retour',scroll:scrollY,focus:link.getAttribute('href'),lesson:settings.lesson,
      panels:window.CarnetShell?.capture(),globals:{search,page,category,favoritesOnly},dictionary:DictionaryView.captureState(),expressions:ExpressionView.captureState(),guide:GuideView.captureState(),
      details:[...document.querySelectorAll('#main details')].map((el,index)=>({index,open:el.open})),
      scrolls:[...document.querySelectorAll('#main .table-wrap')].map((el,index)=>({index,left:el.scrollLeft,top:el.scrollTop}))};
  }
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href^="#"]');if(!link||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.defaultPrevented)return;
    const destination=link.getAttribute('href');if(!/^#(lecons|dictionnaire|guide|expressions|favoris|recherche|grammaire|atelier)(\/|$)/.test(destination)||destination===hash())return;
    const ancestor=trail.findLastIndex(item=>item.hash===destination);
    if(link.hasAttribute('data-context-back')||ancestor>=0&&link.closest('#main,#corpus-search,#saved'))pending={destination,restore:ancestor};
    else if(link.closest('#main,#corpus-search,#saved'))pending={destination,source:capture(link)};
    else{trail.length=0;pending=null;update();}
  },true);
  function handle(){
    const action=pending;pending=null;let restore=-1;
    if(action?.destination===hash()){
      if(action.source){trail.push(action.source);if(trail.length>20)trail.shift();update();return false;}
      restore=action.restore;
    }else if(trail.at(-1)?.hash===hash())restore=trail.length-1;
    else{trail.length=0;update();return false;}
    if(restore<0)return false;
    const saved=trail[restore];trail.splice(restore);
    ({search,page,category,favoritesOnly}=saved.globals);settings.lesson=saved.lesson;
    DictionaryView.restoreState(saved.dictionary);ExpressionView.restoreState(saved.expressions);GuideView.restoreState(saved.guide);
    render();update();
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(hash()!==saved.hash)return;
      const details=[...document.querySelectorAll('#main details')];for(const item of saved.details)if(details[item.index])details[item.index].open=item.open;
      const scrolls=[...document.querySelectorAll('#main .table-wrap')];for(const item of saved.scrolls)if(scrolls[item.index]){scrolls[item.index].scrollLeft=item.left;scrolls[item.index].scrollTop=item.top;}
      [...document.querySelectorAll('#main a')].find(a=>a.getAttribute('href')===saved.focus)?.focus({preventScroll:true});window.scrollTo(0,saved.scroll);window.CarnetShell?.restore(saved.panels);
    }));return true;
  }
  return {handle,update,sync};
})();
window.ContextNavigation=ContextNavigation;
