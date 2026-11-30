/* Expressions from the method: source texts and favorite IDs remain unchanged. */
const ExpressionView=(()=>{
  const state={query:'',lesson:'',favorites:false};
  let returnState=null;
  const items=()=>records.filter(r=>r.type==='expressions');
  const spoken=r=>r.it.replace(/\s*\([^)]*\)/g,'').trim();
  function rows(){
    const terms=norm(state.query).trim().split(/\s+/).filter(Boolean);
    return items().filter(r=>(!state.lesson||r.lesson===state.lesson)&&(!state.favorites||favorites.has(r.id))&&terms.every(t=>r.key.includes(t)));
  }
  function excerpt(r){
    const terms=norm(state.query).trim().split(/\s+/).filter(Boolean);
    if(!terms.length)return '';
    const fields=[r.note,r.example?.it,r.example?.fr].filter(Boolean);
    const found=fields.find(text=>terms.some(t=>norm(text).includes(t)));
    if(!found||terms.every(t=>norm(r.it+' '+r.fr).includes(t)))return '';
    const at=Math.min(...terms.map(t=>norm(found).indexOf(t)).filter(i=>i>=0)),start=Math.max(0,at-50);
    const text=found.slice(start,start+240);
    const marked=text.split(/(\s+|[.,;:!?()])/).map(word=>terms.some(t=>norm(word).includes(t))?`<mark>${esc(word)}</mark>`:esc(word)).join('');
    return `<p class="expression-match"><strong>Dans le contexte :</strong> ${start?'…':''}${marked}${start+240<found.length?'…':''}</p>`;
  }
  function card(r,{preview=false}={}){
    return `<article class="card expression-card" id="${esc(r.id)}"><div class="expression-card-head"><span class="number">${esc(r.source||'Expressions de la méthode')}</span><div class="expression-card-actions">${favoriteButton(r.id)}<button type="button" class="expression-listen" data-say="${esc(spoken(r))}" aria-label="Écouter : ${esc(r.it)}">▶</button></div></div><p class="italian">${italian(r.it,spoken(r))}</p>${french(r.fr)}${preview?'':excerpt(r)}${r.example||r.note?`<details class="expression-context"><summary>Contexte et nuance</summary>${r.example?`<p class="expression-context-label">Exemple dans la méthode</p><p class="italian">${italian(r.example.it)}</p>${french(r.example.fr)}`:''}${r.note?`<p class="expression-note">${esc(r.note)}</p>`:''}${r.lesson?`<p><a data-expression-source href="#lecons/${esc(r.lesson)}/${esc(r.source.match(/S\d+/)?.[0]||'S00')}">Voir la phrase dans la leçon →</a></p>`:''}</details>`:''}${preview?`<p><a href="#expressions/${esc(r.id)}">Ouvrir l’expression →</a></p>`:''}</article>`;
  }
  function results(){
    const selected=route().tab==='expressions'&&route().id;
    const list=selected?items().filter(r=>r.id===selected):rows();
    return `<p class="muted" role="status">${list.length} expression${list.length>1?'s':''} · Méthode italienne</p><div class="expression-grid">${list.length?list.map(r=>card(r)).join(''):`<p class="empty">${selected?'Cette expression est introuvable. Revenez à la liste.':'Aucune expression trouvée. Essayez un autre terme ou retirez un filtre.'}</p>`}</div>`;
  }
  function render(){
    const selected=route().id;
    const available=[...new Set(items().map(r=>r.lesson).filter(Boolean))].sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)));
    return intro('Expressions','Des tournures à comprendre et à réutiliser dans leur contexte.','Comprendre · Échanger')+`<div class="toolbar expressions-tools"><p class="expression-collection">Expressions de la méthode</p>${selected?`<a href="#expressions">← Toutes les expressions</a>`:`<input id="expression-search" type="search" aria-label="Rechercher une expression" placeholder="Italien, français, exemple ou nuance…" value="${esc(state.query)}"><select id="expression-lesson" aria-label="Leçon d’origine"><option value="">Toutes les leçons</option>${available.map(id=>`<option value="${id}" ${state.lesson===id?'selected':''}>Leçon ${id.slice(1)}</option>`).join('')}</select><label><input type="checkbox" id="expression-favorites" ${state.favorites?'checked':''}> Mes favoris</label><button id="expression-reset" type="button">Effacer les filtres</button>`}</div><p class="muted expression-help">Retrouvez l’exemple et les explications dans « Contexte et nuance ». Cliquez sur l’italien vert pour écouter.</p><div id="expression-results">${results()}</div>`;
  }
  function refresh(){const el=document.querySelector('#expression-results');if(el)el.innerHTML=results();}
  document.addEventListener('input',e=>{if(e.target.id==='expression-search'){state.query=e.target.value;refresh();}});
  document.addEventListener('change',e=>{
    if(e.target.id==='expression-lesson'){state.lesson=e.target.value;refresh();}
    if(e.target.id==='expression-favorites'){state.favorites=e.target.checked;refresh();}
  });
  document.addEventListener('click',e=>{
    if(e.target.closest('#expression-reset')){Object.assign(state,{query:'',lesson:'',favorites:false});document.querySelector('#main').innerHTML=render();document.querySelector('#expression-search').focus();}
    const link=e.target.closest('[data-expression-source]');
    if(!window.ContextNavigation&&link&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){returnState={origin:location.hash,destination:link.getAttribute('href'),scroll:scrollY,open:[...document.querySelectorAll('.expression-context[open]')].map(d=>d.closest('article').id)};}
  });
  function afterRender(){
    if(window.ContextNavigation||!returnState)return;
    if(location.hash===returnState.destination){
      const card=document.getElementById(`${route().id}-${route().detail}`);
      if(card&&!card.querySelector('[data-expression-return]')){
        const a=document.createElement('a');a.href=returnState.origin;a.dataset.expressionReturn='';a.className='back';a.textContent='← Retour aux expressions';card.prepend(a);
      }
    }else if(location.hash===returnState.origin){
      for(const id of returnState.open)document.getElementById(id)?.querySelector('details')?.setAttribute('open','');
      window.scrollTo(0,returnState.scroll);returnState=null;
    }
  }
  return {captureState:()=>({...state}),restoreState:s=>Object.assign(state,s),render,refresh,afterRender,card,rows};
})();
