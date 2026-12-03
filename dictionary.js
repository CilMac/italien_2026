/* Dictionary reader transposed from Nihongo, with Italian corpus fields. */
const DictionaryView = (() => {
  // Filtres repliables sur téléphone (app.js) ; sans app.js (tests), les filtres restent tels quels.
  const fold=(k,h)=>typeof filterFold==='function'?filterFold(k,h):h;
  const state={query:'',category:'',favorites:false,page:1};
  const pageSize=24;
  let returnState=null;

  function rows() {
    const all=records.filter(r=>r.type==='dictionnaire');
    const {id}=route();
    if(id?.startsWith('vocab-'))return all.filter(r=>r.id===id);
    const query=norm(state.query.trim());
    const score=r=>norm(r.it)===query||norm(r.fr)===query?0:norm(r.it).startsWith(query)?1:norm(r.it).includes(query)||norm(r.fr).includes(query)?2:3;
    return LessonView.dictionaryRows(all).filter(r=>(!query||r.key.includes(query))&&(!state.category||r.cat===state.category)&&(!state.favorites||favorites.has(r.id))).sort((a,b)=>query?score(a)-score(b):0);
  }

  function source(r) {
    const match=r.source?.match(/N(\d+)-(S\d+)/);
    return match?`<a data-dictionary-source href="#lecons/N${Number(match[1])}/${match[2]}">Leçon ${Number(match[1])} · ${esc(match[2])} →</a>`:esc(r.source);
  }

  function entry(r) {
    return `<article class="card dictionary-card" id="${esc(r.id)}">
      <div class="dictionary-card-head"><span class="dictionary-kind">${esc(r.cat||'Vocabulaire')}${r.gender?' · '+esc(r.gender):''}</span>${favoriteButton(r.id)}</div>
      <div class="dictionary-main"><p class="italian">${italian(r.it)}</p>${french(r.fr)}</div>
      ${r.note?`<p class="note">${esc(r.note)}</p>`:''}
      <details class="dictionary-example"><summary>Exemple dans la leçon</summary><div class="example-block"><p class="italian">${italian(r.example?.it||'')}</p>${french(r.example?.fr||'')}<p class="meta">${source(r)}</p></div></details>
    </article>`;
  }

  function body() {
    const list=rows(),pages=Math.max(1,Math.ceil(list.length/pageSize));
    state.page=Math.max(1,Math.min(state.page,pages));
    return {count:`${list.length.toLocaleString('fr-FR')} mot${list.length>1?'s':''}${route().id?.startsWith('vocab-')?' · accès à une fiche':''}`,cards:list.length?list.slice((state.page-1)*pageSize,state.page*pageSize).map(entry).join(''):empty('Aucun mot trouvé. Essaie un autre terme ou retire un filtre.'),pager:pages>1?`<div class="pagination"><button data-dict-page="${state.page-1}" ${state.page===1?'disabled':''}>← Précédent</button><span>${state.page} / ${pages}</span><button data-dict-page="${state.page+1}" ${state.page===pages?'disabled':''}>Suivant →</button></div>`:''};
  }

  function refresh() {
    const content=body();
    if(!document.querySelector('#vocab-results'))return;
    document.querySelector('#result-count').textContent=content.count;
    document.querySelector('#vocab-results').innerHTML=content.cards;
    document.querySelector('#dictionary-pagination').innerHTML=content.pager;
  }

  function render() {
    const {id,detail}=route(),range=id==='plage';
    const [from='N1',to='N100']=(detail||'').split('-');
    const categories=[...new Set(records.filter(r=>r.type==='dictionnaire').map(r=>r.cat).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
    const options=value=>lessons.map(l=>`<option value="${l.id}" ${l.id===value?'selected':''}>Leçon ${l.id.slice(1)} — ${esc(l.fr)}</option>`).join('');
    const content=body();
    return LessonView.returnLink()+intro('Le dictionnaire','Le sens des mots, leurs formes et leurs exemples en contexte.','COMPRENDRE · RETROUVER',false,'dictionnaire')+`
      <div class="toolbar dictionary-filters">
        <input id="vocab-search" type="search" value="${esc(state.query)}" placeholder="Un mot en italien ou français…" aria-label="Rechercher dans le dictionnaire">
        ${fold('dictionnaire',`        <select id="vocab-lesson" aria-label="Filtrer par leçon"><option value="">Toutes les leçons</option><option value="plage" ${range?'selected':''}>Plage de leçons…</option>${options(id)}</select>
        ${range?`<div class="dictionary-range"><label>De <select id="vocab-from" aria-label="Première leçon du dictionnaire">${options(from)}</select></label><label>à <select id="vocab-to" aria-label="Dernière leçon du dictionnaire">${options(to)}</select></label></div>`:''}
        <select id="vocab-category" aria-label="Catégorie grammaticale"><option value="">Toutes les catégories</option>${categories.map(c=>`<option value="${esc(c)}" ${state.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select>
        <label class="dictionary-favorite-filter"><input type="checkbox" id="dict-favorites" ${state.favorites?'checked':''}> Mes favoris</label>`)}
      </div>
      <div class="dictionary-view-bar"><p id="result-count" role="status">${content.count}</p><button id="dictionary-compact" role="switch" aria-checked="${!!settings.dictionaryCompact}" aria-controls="vocab-results">Mode compressé <span>${settings.dictionaryCompact?'ON':'OFF'}</span></button></div>
      <div id="vocab-results" class="dictionary-grid ${settings.dictionaryCompact?'dictionary-compact':''}">${content.cards}</div><div id="dictionary-pagination">${content.pager}</div>`;
  }

  function updateOrLeaveEntry() {
    state.page=1;
    if(route().id?.startsWith('vocab-'))location.hash='dictionnaire';else refresh();
  }

  document.addEventListener('input',e=>{
    if(e.target.id==='vocab-search'){state.query=e.target.value;updateOrLeaveEntry();}
  });
  document.addEventListener('change',e=>{
    const {id,value,checked}=e.target;
    if(id==='vocab-category'){state.category=value;updateOrLeaveEntry();}
    if(id==='dict-favorites'){state.favorites=checked;updateOrLeaveEntry();}
    if(id==='vocab-lesson'){state.page=1;location.hash=value==='plage'?'dictionnaire/plage/N1-N100':'dictionnaire'+(value?'/'+value:'');}
    if(id==='vocab-from'||id==='vocab-to'){
      let from=document.querySelector('#vocab-from').value,to=document.querySelector('#vocab-to').value;
      if(Number(from.slice(1))>Number(to.slice(1))){if(id==='vocab-from')to=from;else from=to;}
      state.page=1;location.hash=`dictionnaire/plage/${from}-${to}`;
    }
  });
  document.addEventListener('click',e=>{
    if(e.target.closest('#dictionary-compact')){
      settings.dictionaryCompact=!settings.dictionaryCompact;save();
      document.querySelector('#vocab-results').classList.toggle('dictionary-compact',settings.dictionaryCompact);
      const button=document.querySelector('#dictionary-compact');button.setAttribute('aria-checked',String(settings.dictionaryCompact));button.querySelector('span').textContent=settings.dictionaryCompact?'ON':'OFF';
    }
    const page=e.target.closest('[data-dict-page]');
    if(page){state.page=Number(page.dataset.dictPage);refresh();document.querySelector('#vocab-search').scrollIntoView({block:'center'});}
    const link=e.target.closest('[data-dictionary-source]');
    if(!window.ContextNavigation&&link&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){returnState={origin:location.hash,destination:link.getAttribute('href'),state:{...state},scroll:scrollY,open:[...document.querySelectorAll('.dictionary-card details[open]')].map(d=>d.closest('.dictionary-card').id)};}
  });

  function afterRender() {
    if(window.ContextNavigation||!returnState)return;
    if(location.hash===returnState.destination){
      const {id,detail}=route(),card=document.getElementById(`${id}-${detail}`);
      if(card&&!card.querySelector('[data-dictionary-return]')){
        const a=document.createElement('a');a.href=returnState.origin;a.dataset.dictionaryReturn='';a.className='back';a.textContent='← Retour au dictionnaire';card.prepend(a);
      }
    } else if(location.hash===returnState.origin&&route().tab==='dictionnaire') {
      Object.assign(state,returnState.state);
      refresh();
      for(const id of returnState.open)document.getElementById(id)?.querySelector('.dictionary-example')?.setAttribute('open','');
      window.scrollTo(0,returnState.scroll);
      returnState=null;
    }
  }
  return {captureState:()=>({...state}),restoreState:s=>Object.assign(state,s),render,refresh,afterRender,rows};
})();
