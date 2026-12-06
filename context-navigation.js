/* Shared return trail, adapted from Nihongo captureContext/restoreContext. */
const ContextNavigation=(()=>{
  const trail=[];let pending=null;
  const bar=document.createElement('nav');bar.id='context-return';bar.hidden=true;bar.setAttribute('aria-label','Retour au point de départ');document.querySelector('#main').before(bar);
  const hash=()=>location.hash||'#lecons';
  function update(){const last=trail.at(-1);bar.innerHTML=last?`<a class="return-pill rp-${esc(last.group||'methode')}" href="${esc(last.hash)}" data-context-back aria-label="${esc(last.label)}"><span class="rp-arrow" aria-hidden="true">←</span><span>${esc(last.label)}</span></a>`:'';sync();}
  // Retours (3 décembre 2026, CilMac) : un retour propre à la page (lien [data-page-return] : sommaire du Guide,
  // fiches de grammaire, liste des expressions) reste toujours à sa place ; le retour général du haut s'efface quand
  // il mène exactement au même endroit. Le lien de la page restaure alors l'état mémorisé, comme le retour général.
  // Appelé aussi juste après le rendu de #main (app.js), pour éviter tout clignotement.
  function sync(){const last=trail.at(-1);bar.hidden=!last||[...document.querySelectorAll('#main [data-page-return]')].some(a=>a.getAttribute('href')===last.hash);}
  // Libellé : l'endroit exact où l'on revient (fiche, expression, chapitre), sinon la rubrique ; couleur : celle du groupe.
  const GROUP={lecons:'methode',dictionnaire:'methode',grammaire:'methode',atelier:'methode',guide:'guide',expressions:'expressions',favoris:'outils',recherche:'outils'};
  function where(){const {tab,id,detail}=route();
    if(tab==='guide'&&/^\d+$/.test(id||''))return 'Retour au chapitre';
    if(tab==='grammaire'&&id)return id==='prepositions'?'Retour au tableau':id==='francais'?'Retour à la comparaison':'Retour à la fiche';
    if(tab==='expressions'&&(detail||id&&!['methode','quotidien','familier'].includes(id)))return 'Retour à l’expression';
    return ({lecons:'Retour à la leçon',dictionnaire:'Retour au dictionnaire',guide:'Retour au guide',expressions:'Retour aux expressions',grammaire:'Retour à la grammaire',favoris:'Retour aux favoris',recherche:'Retour à la recherche',atelier:'Retour à l’atelier'})[tab]||'Retour';}
  function capture(link){
    const panel=link.closest('#corpus-search')?'Retour à la recherche':link.closest('#saved')?'Retour aux favoris':link.closest('#settings')?'Retour aux réglages':'';
    // Réglages · Mes données (6 décembre 2026, demande de CilMac) : le retour rouvre les Réglages à la même position.
    const box=link.closest('#settings');
    return {hash:hash(),label:panel||where(),group:panel?'outils':GROUP[route().tab]||'methode',scroll:scrollY,focus:link.getAttribute('href'),lesson:settings.lesson,
      panels:window.CarnetShell?.capture(),settingsPanel:box?{scroll:box.scrollTop}:null,globals:{search,page,category,favoritesOnly},dictionary:DictionaryView.captureState(),expressions:ExpressionView.captureState(),guide:GuideView.captureState(),
      details:[...document.querySelectorAll('#main details')].map((el,index)=>({index,open:el.open})),
      scrolls:[...document.querySelectorAll('#main .table-wrap')].map((el,index)=>({index,left:el.scrollLeft,top:el.scrollTop}))};
  }
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href^="#"]');if(!link||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.defaultPrevented)return;
    const destination=link.getAttribute('href');if(!/^#(lecons|dictionnaire|guide|expressions|favoris|recherche|grammaire|atelier)(\/|$)/.test(destination)||destination===hash())return;
    const ancestor=trail.findLastIndex(item=>item.hash===destination);
    if(link.hasAttribute('data-context-back')||ancestor>=0&&link.closest('#main,#corpus-search,#saved,#settings'))pending={destination,restore:ancestor};
    else if(link.closest('#main,#corpus-search,#saved,#settings'))pending={destination,source:capture(link)};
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
      if(saved.settingsPanel){const box=document.querySelector('#settings');document.querySelector('[data-action="display"]')?.click();if(box)requestAnimationFrame(()=>{box.scrollTop=saved.settingsPanel.scroll;});}
    }));return true;
  }
  return {handle,update,sync};
})();
window.ContextNavigation=ContextNavigation;
