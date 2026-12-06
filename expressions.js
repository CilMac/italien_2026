/* Expressions : trois collections, comme le modèle japonais (modele_japonais/expressions.js).
   « De la méthode » : textes sources et identifiants de favoris inchangés (#expressions, #expressions/expr-001).
   « Quotidien » : phrases de la vie de tous les jours, hors méthode (expressions_quotidien_it.json),
   adresses #expressions/quotidien et #expressions/quotidien/Q001, favoris « quo-Q001 ». Source Treccani
   quand la tournure y est décrite, sinon « construction courante ».
   « Familières » : collection hors méthode (expressions_familieres_it.json), vérifiée dans Treccani,
   adresses #expressions/familier et #expressions/familier/F001, favoris « fam-F001 ». */
const ExpressionView=(()=>{
  // Filtres repliables sur téléphone (app.js) ; sans app.js (tests), les filtres restent tels quels.
  const fold=(k,h)=>typeof filterFold==='function'?filterFold(k,h):h;
  const collections={
    methode:{title:'De la méthode',subtitle:'Des tournures à comprendre et à réutiliser dans leur contexte.',status:'Méthode italienne'},
    quotidien:{title:'Quotidien',subtitle:'La vie quotidienne entre proches.',status:'Quotidien, hors méthode',prefix:'Q',idPrefix:'quo',label:'Expressions du quotidien',all:'Toutes les expressions du quotidien',sourceRequired:false,help:'Hors méthode : petites phrases de tous les jours, surtout entre proches. Une page Treccani est liée quand la tournure y est décrite ; sinon, la phrase est une construction courante. L’ensemble n’a pas été relu par un linguiste. Clique sur l’italien vert pour l’écouter.'},
    familier:{title:'Familières',subtitle:'Comprendre les réactions et les tournures familières.',status:'Familières, hors méthode',prefix:'F',idPrefix:'fam',label:'Expressions familières',all:'Toutes les expressions familières',sourceRequired:true,help:'Hors méthode : chaque expression a été vérifiée dans une ressource Treccani, mais l’ensemble n’a pas été relu par un linguiste. Clique sur l’italien vert pour l’écouter.'}
  };
  const EXTRAS=['quotidien','familier'];
  const REGISTERS=['courant','familier','très familier'];
  const state={query:'',lesson:'',favorites:false};
  const extraState={quotidien:{query:'',category:'',favorites:false},familier:{query:'',category:'',favorites:false}};
  const extraError={quotidien:false,familier:false};
  let returnState=null;
  const items=()=>records.filter(r=>r.type==='expressions'&&!r.extra);
  const extraItems=key=>records.filter(r=>r.extra===key);
  const spoken=r=>r.it.replace(/\s*\([^)]*\)/g,'').trim();
  const collection=()=>route().tab==='expressions'&&EXTRAS.includes(route().id)?route().id:'methode';

  // Contrôle des collections hors méthode, sur le modèle de la validation japonaise.
  // Familières : source Treccani obligatoire. Quotidien : source Treccani ou « construction courante ».
  function validate(json,key='familier'){
    const c=collections[key];
    if(!json||!Array.isArray(json.entries)||!json.entries.length)throw Error('Collection invalide');
    const ids=new Set(),idPattern=new RegExp(`^${c.prefix}\\d{3}$`);
    const source=v=>v&&typeof v.titre==='string'&&v.titre.trim()&&/^https:\/\/www\.treccani\.it\//.test(v.url||'');
    for(const e of json.entries){
      const ok=e&&['id','it','fr','category','register','usage','note'].every(k=>typeof e[k]==='string'&&e[k].trim())&&idPattern.test(e.id)&&!ids.has(e.id)&&REGISTERS.includes(e.register)&&[1,2,3].includes(e.intensity)&&(e.caution===undefined||typeof e.caution==='string')&&(source(e.verification)||(!c.sourceRequired&&e.verification===undefined&&e.construction==='courante'));
      if(!ok)throw Error(`Entrée invalide : ${e?.id||'?'}`);
      ids.add(e.id);
    }
    return json.entries;
  }
  function extraRecords(key,json){
    const c=collections[key];
    extraError[key]=false;
    try{
      return validate(json,key).map(e=>({id:`${c.idPrefix}-${e.id}`,type:'expressions',extra:key,familiar:key==='familier',entry:e,it:e.it,fr:e.fr,cat:e.category,register:e.register,note:[e.usage,e.note,e.caution].filter(Boolean).join(' '),source:`${c.label} · ${e.category}`,lesson:null,href:`#expressions/${key}/${e.id}`}));
    }catch{extraError[key]=true;return [];}
  }
  const familiarRecords=json=>extraRecords('familier',json);
  const quotidienRecords=json=>extraRecords('quotidien',json);

  function terms(view){return norm(view.query).trim().split(/\s+/).filter(Boolean);}
  function rows(){
    const t=terms(state);
    return items().filter(r=>(!state.lesson||r.lesson===state.lesson)&&(!state.favorites||favorites.has(r.id))&&t.every(x=>r.key.includes(x)));
  }
  function extraRows(key){
    const v=extraState[key],t=terms(v);
    return extraItems(key).filter(r=>(!v.category||r.cat===v.category)&&(!v.favorites||favorites.has(r.id))&&t.every(x=>r.key.includes(x)));
  }
  const familiarRows=()=>extraRows('familier');
  const quotidienRows=()=>extraRows('quotidien');
  function excerptFrom(r,fields,view){
    const t=terms(view);
    if(!t.length)return '';
    const found=fields.filter(Boolean).find(text=>t.some(x=>norm(text).includes(x)));
    if(!found||t.every(x=>norm(r.it+' '+r.fr).includes(x)))return '';
    const at=Math.min(...t.map(x=>norm(found).indexOf(x)).filter(i=>i>=0)),start=Math.max(0,at-50);
    const text=found.slice(start,start+240);
    const marked=text.split(/(\s+|[.,;:!?()«»])/).map(word=>t.some(x=>norm(word).includes(x))?`<mark>${esc(word)}</mark>`:esc(word)).join('');
    return `<p class="expression-match"><strong>Dans le contexte :</strong> ${start?'…':''}${marked}${start+240<found.length?'…':''}</p>`;
  }
  const excerpt=r=>excerptFrom(r,[r.note,r.example?.it,r.example?.fr],state);

  function familiarCard(r,{preview=false}={}){
    const e=r.entry,key=r.extra,c=collections[key];
    const basis=e.verification?`<p class="expression-verified">Vérifié dans : <a class="grammar-external" href="${esc(e.verification.url)}" target="_blank" rel="noopener">${esc(e.verification.titre)}<span class="visually-hidden"> (nouvel onglet)</span></a></p>`:`<p class="expression-verified">Construction courante : phrase régulière, sans source particulière à citer.</p>`;
    return `<article class="card expression-card expression-familiar${!preview&&route().tab==='expressions'&&route().id===key&&route().detail===e.id?' highlight':''}" id="${esc(r.id)}"><div class="expression-card-head"><span class="number">${esc(preview?`${c.title} · ${e.category}`:e.category)}</span><div class="expression-card-actions">${favoriteButton(r.id)}<button type="button" class="expression-listen" data-say="${esc(spoken(r))}" aria-label="Écouter : ${esc(r.it)}">▶</button></div></div><p class="italian">${italian(r.it,spoken(r))}</p>${french(r.fr)}<p class="expression-register"><span class="pill">${esc(e.register)}</span></p>${e.caution?`<p class="expression-caution"><strong>À savoir :</strong> ${esc(e.caution)}</p>`:''}${preview?'':excerptFrom(r,[e.usage,e.note,e.caution],extraState[key])}<details class="expression-context"><summary>Contexte et nuance</summary><p>${esc(e.usage)}</p><p class="expression-note">${esc(e.note)}</p>${basis}</details>${preview?`<p><a href="${esc(r.href)}">Ouvrir l’expression →</a></p>`:''}</article>`;
  }
  function card(r,{preview=false}={}){
    if(r.extra)return familiarCard(r,{preview});
    return `<article class="card expression-card" id="${esc(r.id)}"><div class="expression-card-head"><span class="number">${esc(r.source||'Expressions de la méthode')}</span><div class="expression-card-actions">${favoriteButton(r.id)}<button type="button" class="expression-listen" data-say="${esc(spoken(r))}" aria-label="Écouter : ${esc(r.it)}">▶</button></div></div><p class="italian">${italian(r.it,spoken(r))}</p>${french(r.fr)}${preview?'':excerpt(r)}${r.example||r.note?`<details class="expression-context"><summary>Contexte et nuance</summary>${r.example?`<p class="expression-context-label">Exemple dans la méthode</p><p class="italian">${italian(r.example.it)}</p>${french(r.example.fr)}`:''}${r.note?`<p class="expression-note">${esc(r.note)}</p>`:''}${r.lesson?`<p><a data-expression-source href="#lecons/${esc(r.lesson)}/${esc(r.source.match(/S\d+/)?.[0]||'S00')}">Voir la phrase dans la leçon →</a></p>`:''}</details>`:''}${preview?`<p><a href="#expressions/${esc(r.id)}">Ouvrir l’expression →</a></p>`:''}</article>`;
  }
  // Mode compressé : même interrupteur et mêmes lignes que le Dictionnaire (settings.expressionsCompact, commun aux trois collections).
  const compact=()=>!!settings.expressionsCompact;
  const viewBar=status=>`<div class="expression-view-bar"><p class="muted" role="status">${status}</p><button type="button" id="expression-compact" role="switch" aria-checked="${compact()}" aria-controls="expression-results">Mode compressé <span>${compact()?'ON':'OFF'}</span></button></div>`;
  const grid=html=>`<div class="expression-grid${compact()?' expression-compact':''}">${html}</div>`;
  function results(){
    const key=collection();
    if(key!=='methode'){
      const c=collections[key];
      if(extraError[key])return `<p class="muted" role="status">Collection indisponible</p><div class="panel empty"><p>La collection ${c.title} n’a pas pu être chargée. Les expressions de la méthode et les autres rubriques restent accessibles.</p></div>`;
      const selected=route().detail;
      const list=selected?extraItems(key).filter(r=>r.entry.id===selected):extraRows(key);
      return viewBar(`${list.length} expression${list.length>1?'s':''} · ${c.status}`)+grid(list.length?list.map(r=>familiarCard(r)).join(''):`<p class="empty">${selected?'Cette expression est introuvable. Reviens à la collection.':'Aucune expression trouvée. Essaie un autre terme ou retire un filtre.'}</p>`);
    }
    const selected=route().tab==='expressions'&&route().id;
    const list=selected?items().filter(r=>r.id===selected):rows();
    return viewBar(`${list.length} expression${list.length>1?'s':''} · ${collections.methode.status}`)+grid(list.length?list.map(r=>card(r)).join(''):`<p class="empty">${selected?'Cette expression est introuvable. Reviens à la liste.':'Aucune expression trouvée. Essaie un autre terme ou retire un filtre.'}</p>`);
  }
  function switcher(current){
    return `<div class="expression-collections" role="group" aria-label="Collection d’expressions">${Object.entries(collections).map(([key,c])=>`<a class="expression-collection-button" href="${key==='methode'?'#expressions':`#expressions/${key}`}" aria-pressed="${current===key}" ${current===key?'aria-current="page"':''}>${esc(c.title)}</a>`).join('')}</div>`;
  }
  function render(){
    const current=collection();
    if(current!=='methode'){
      const c=collections[current],v=extraState[current];
      const selected=route().detail;
      const categories=[...new Set(extraItems(current).map(r=>r.cat))].sort((a,b)=>a.localeCompare(b,'fr'));
      return intro('Expressions',c.subtitle,'Comprendre · Échanger',false,'expressions')+`<div class="toolbar expressions-tools">${switcher(current)}${selected?`<a class="return-pill rp-expressions" data-page-return href="#expressions/${current}"><span class="rp-arrow" aria-hidden="true">←</span>${c.all}</a>`:`<input id="expression-search" type="search" aria-label="Rechercher : ${c.label.toLowerCase()}" placeholder="Italien, français, situation ou nuance…" value="${esc(v.query)}">${fold('expressions',`<select id="expression-category" aria-label="Catégorie d’expressions"><option value="">Toutes les catégories</option>${categories.map(x=>`<option value="${esc(x)}" ${v.category===x?'selected':''}>${esc(x)}</option>`).join('')}</select><label><input type="checkbox" id="expression-favorites" ${v.favorites?'checked':''}> Mes favoris</label><button id="expression-reset" type="button">Effacer les filtres</button>`)}`}</div><p class="muted expression-help">${c.help}</p><div id="expression-results">${results()}</div>`;
    }
    const selected=route().id;
    const available=[...new Set(items().map(r=>r.lesson).filter(Boolean))].sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)));
    return intro('Expressions',collections.methode.subtitle,'Comprendre · Échanger',false,'expressions')+`<div class="toolbar expressions-tools">${switcher(current)}${selected?`<a class="return-pill rp-expressions" data-page-return href="#expressions"><span class="rp-arrow" aria-hidden="true">←</span>Toutes les expressions</a>`:`<input id="expression-search" type="search" aria-label="Rechercher une expression" placeholder="Italien, français, exemple ou nuance…" value="${esc(state.query)}">${fold('expressions',`<select id="expression-lesson" aria-label="Leçon d’origine"><option value="">Toutes les leçons</option>${available.map(id=>`<option value="${id}" ${state.lesson===id?'selected':''}>Leçon ${id.slice(1)}</option>`).join('')}</select><label><input type="checkbox" id="expression-favorites" ${state.favorites?'checked':''}> Mes favoris</label><button id="expression-reset" type="button">Effacer les filtres</button>`)}`}</div><p class="muted expression-help">Retrouve l’exemple et les explications dans « Contexte et nuance ». Clique sur l’italien vert pour l’écouter.</p><div id="expression-results">${results()}</div>`;
  }
  function refresh(){const el=document.querySelector('#expression-results');if(el)el.innerHTML=results();}
  const view=()=>collection()==='methode'?state:extraState[collection()];
  if(typeof document!=='undefined'){
    document.addEventListener('input',e=>{if(e.target.id==='expression-search'){view().query=e.target.value;refresh();}});
    document.addEventListener('change',e=>{
      if(e.target.id==='expression-lesson'){state.lesson=e.target.value;refresh();}
      if(e.target.id==='expression-category'&&collection()!=='methode'){view().category=e.target.value;refresh();}
      if(e.target.id==='expression-favorites'){view().favorites=e.target.checked;refresh();}
    });
    document.addEventListener('click',e=>{
      if(e.target.closest('#expression-compact')){
        settings.expressionsCompact=!compact();save();
        document.querySelector('#expression-results .expression-grid')?.classList.toggle('expression-compact',compact());
        const button=document.querySelector('#expression-compact');button.setAttribute('aria-checked',String(compact()));button.querySelector('span').textContent=compact()?'ON':'OFF';
      }
      {const a=e.target.closest('[data-expression-lesson]');if(a)Object.assign(state,{query:'',lesson:a.dataset.expressionLesson,favorites:false});}
      if(e.target.closest('#expression-reset')){if(collection()!=='methode')Object.assign(view(),{query:'',category:'',favorites:false});else Object.assign(state,{query:'',lesson:'',favorites:false});document.querySelector('#main').innerHTML=render();document.querySelector('#expression-search').focus();}
      const link=e.target.closest('[data-expression-source]');
      if(!window.ContextNavigation&&link&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){returnState={origin:location.hash,destination:link.getAttribute('href'),scroll:scrollY,open:[...document.querySelectorAll('.expression-context[open]')].map(d=>d.closest('article').id)};}
    });
  }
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
  // Encart des Leçons (6 décembre 2026) : nombre d'expressions de la méthode d'une leçon, et lien qui ouvre la liste filtrée.
  const lessonCount=id=>items().filter(r=>r.lesson===id).length;
  return {lessonCount,captureState:()=>({...state,familiar:{...extraState.familier},quotidien:{...extraState.quotidien}}),restoreState:s=>{if(!s)return;const {familiar,quotidien,...rest}=s;Object.assign(state,rest);if(familiar)Object.assign(extraState.familier,familiar);if(quotidien)Object.assign(extraState.quotidien,quotidien);},render,refresh,afterRender,card,rows,familiarRows,quotidienRows,familiarRecords,quotidienRecords,validate};
})();
