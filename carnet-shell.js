/* Common panels and navigation, following the Japanese site's interaction model. */
const CarnetShell=(()=>{
 const dock=document.createElement('div');dock.className='navigation-dock';
 const header=document.querySelector('.header'),nav=document.querySelector('#nav');header.before(dock);dock.append(header,document.querySelector('#context-return'),nav);
 // Bouton Commandes (hérité du modèle japonais) retiré le 3 décembre 2026 à la demande de CilMac : remplacé par le bouton flottant « ↑ » qui ramène en haut de page, où sont tous les contrôles.
 // Bouton Rubriques (modèle japonais) redessiné le 3 décembre 2026 avec l'accord de CilMac : il affiche la rubrique en cours,
 // son nombre d'éléments et la couleur de son groupe ; même comportement (il ouvre le panneau des rubriques).
 const sections=document.createElement('button');sections.id='sections-toggle';sections.type='button';sections.setAttribute('aria-haspopup','dialog');sections.setAttribute('aria-expanded','false');sections.setAttribute('aria-controls','sections-panel');dock.append(sections);
 const sectionsPanel=document.createElement('dialog');sectionsPanel.id='sections-panel';sectionsPanel.setAttribute('aria-label','Les rubriques');sectionsPanel.innerHTML='<div class="panel-heading"><h2>Les rubriques</h2><button type="button" id="sections-close" aria-label="Fermer">✕</button></div>';document.body.append(sectionsPanel);
 const narrow=matchMedia('(max-width:1100px)');
 function placeSections(){if(sectionsPanel.open)sectionsPanel.close();sections.hidden=!narrow.matches;if(narrow.matches)sectionsPanel.append(nav);else dock.insertBefore(nav,sections);}
 narrow.addEventListener('change',placeSections);placeSections();
 function labelSections(){
  const a=nav.querySelector('a[aria-current]'),group=a?.closest('.navgroup');
  const name=a?[...a.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim():'Rubriques';
  const count=a?.querySelector('.count')?.textContent||'';
  sections.dataset.group=group?.classList.contains('guide')?'guide':group?.classList.contains('expressions')?'expressions':a?'methode':'';
  sections.innerHTML=`<span class="st-icon" aria-hidden="true">☰</span><span class="st-name">${name}</span>${count?`<span class="st-count">${count}</span>`:''}<span class="st-caret" aria-hidden="true">▾</span>`;
  sections.setAttribute('aria-label',a?`Rubrique : ${name}. Changer de rubrique`:'Choisir une rubrique');
 }
 new MutationObserver(labelSections).observe(nav,{childList:true});labelSections();
 sections.addEventListener('click',()=>{sectionsPanel.showModal();sections.setAttribute('aria-expanded','true');});
 sectionsPanel.addEventListener('close',()=>sections.setAttribute('aria-expanded','false'));
 sectionsPanel.addEventListener('click',e=>{if(e.target.closest('a,#sections-close'))sectionsPanel.close();});
 const saved=document.createElement('aside');saved.id='saved';saved.hidden=true;saved.setAttribute('aria-label','Mes favoris');saved.innerHTML='<div class="panel-heading"><h2>Mes favoris</h2><button type="button" id="saved-close" aria-label="Fermer">✕</button></div><div id="saved-list"></div>';document.body.append(saved);
 const dialog=document.createElement('dialog');dialog.id='corpus-search';dialog.setAttribute('aria-labelledby','corpus-title');
 const opts=items=>items.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('');
 // Recherche globale conçue de zéro (2 décembre 2026) : un champ, des onglets par rubrique avec leur compteur,
 // des listes compactes propres à chaque rubrique, et des filtres seulement là où ils servent.
 dialog.innerHTML=`<div class="corpus-top"><div class="panel-heading"><h2 id="corpus-title">Rechercher dans tout le carnet</h2><button id="corpus-close">Fermer ×</button></div><label for="corpus-query" class="corpus-label">Un mot ou une expression, en italien ou en français</label><input id="corpus-query" type="search" autocomplete="off" spellcheck="false" placeholder="casa, maison, andare, « a casa »…"><div id="corpus-tabs" role="tablist" aria-label="Rubriques"></div></div><div class="corpus-body"><div id="corpus-filters"></div><p id="corpus-status" role="status"></p><div id="corpus-results" role="tabpanel" aria-labelledby="corpus-title"></div></div>`;
 document.body.append(dialog);
 const PAGE=40,NEAR=60;
 // Toutes les formes (vado → andare) : activé d'office, le choix est retenu sur cet appareil.
 const FORMS='italiano-search-forms';
 let allForms=(()=>{try{return localStorage.getItem(FORMS)!=='0';}catch{return true;}})();
 let tab='tout',browseSpec=null,refine={},from='1',to='100',chapter='',onlyFav=false,shown=PAGE,nearOpen=false,result=null,timer=0,initialized=false;
 const q=id=>dialog.querySelector('#corpus-'+id);
 function state(){return {query:q('query').value,tab,browse:browseSpec,refine:{...refine},from,to,chapter,favorites:onlyFav,shown,nearOpen};}
 function initialize(){if(initialized||!ready)return;initialized=true;CarnetSearch.all();}
 const many=(n,one,more)=>`${n.toLocaleString('fr-FR')} ${n>1?more:one}`;
 const ranged=()=>Number(from)!==1||Number(to)!==100;
 const lessonOptions=v=>Array.from({length:100},(_,i)=>`<option value="${i+1}"${String(i+1)===String(v)?' selected':''}>${i+1}</option>`).join('');
 // Une ligne de résultat : texte principal (lien vers la source), traduction, extrait éventuel, provenance.
 function row(m,near=false){
  const {d,field}=m,Q=result.query,h=t=>CarnetSearch.highlight(t,Q,near),ex=t=>h(CarnetSearch.excerpt(t,Q));
  let main='',lang='it',fr='',extract='',meta='',say='';
  if(d.source==='dictionnaire'){main=h(d.title);fr=h(d.parts[1].text);say=d.title;meta=[d.category,d.gender&&`genre ${d.gender}`,d.location].filter(Boolean).join(' · ');}
  else if(d.source==='lecons'){main=h(d.parts[0].text);fr=h(d.parts[1].text);say=d.parts[0].text;meta=d.location;}
  else if(d.source==='expressions'){main=h(d.parts[0].text);fr=h(d.parts[1].text);say=d.parts[0].text;meta=d.extra?d.location:['Expressions de la méthode',d.location].filter(Boolean).join(' · ');}
  else if(d.source==='grammaire'){main=h(d.title);lang='';meta=d.location;if(field.i>0){const p=d.parts[field.i];extract=p.lang==='it'?`<span lang="it">${ex(p.text)}</span>`:ex(p.text);}}
  else{const p=CarnetSearch.pair(d,field);if(p.it){main=ex(p.it);say=p.it;fr=p.fr?ex(p.fr):'';}else{main=ex(p.fr);lang='';}meta=(d.kind==='tableau'?'Tableau · ':'')+d.location;}
  return `<article class="sr-row${near?' sr-near':''}"><div class="sr-text"><a class="sr-link" data-panel-source href="${esc(d.href)}"${lang?' lang="it"':''}>${main}</a>${fr?`<p class="sr-fr">${fr}</p>`:''}${extract?`<p class="sr-extract">${extract}</p>`:''}<p class="sr-meta">${esc(meta)}</p></div><div class="sr-actions">${say?`<button type="button" class="sr-say" data-say="${esc(say)}" aria-label="Écouter : ${esc(say)}" title="Écouter en italien">♪</button>`:''}${favoriteButton(d.id)}</div></article>`;
 }
 // ——— Accueil de chaque onglet (sans recherche) et listes à parcourir. ———
 const RECENT='italiano-search-recent';
 const recent=()=>{try{const r=JSON.parse(localStorage.getItem(RECENT));return Array.isArray(r)?r.filter(x=>typeof x==='string'):[];}catch{return [];}};
 function remember(){const v=q('query').value.trim();if(!v||!result?.query.tokens.length)return;try{localStorage.setItem(RECENT,JSON.stringify([v,...recent().filter(x=>x!==v)].slice(0,8)));}catch{}}
 const chipList=items=>`<div class="sr-chips">${items.join('')}</div>`;
 const tryChip=x=>`<button type="button" class="sr-chip" data-search-try="${esc(x)}">${esc(x)}</button>`;
 const HELP=`<details class="corpus-help"><summary>Comment fonctionne la recherche</summary><ul><li>Les mots sont cherchés <strong>entiers</strong> : « casa » ne ramène pas « occasione ».</li><li>Les accents et les apostrophes sont facultatifs : « perche » trouve « perché ».</li><li>Plusieurs mots doivent figurer dans la même phrase ; entre guillemets, l’expression exacte, dans cet ordre : "a casa".</li><li><strong>Toutes les formes</strong> (case cochée d’office) : « vado » trouve aussi « andare », « andiamo », « andato »… et « case » trouve « casa ». Les formes viennent des entrées du Dictionnaire (conjugaisons, pluriels, féminins) ; la forme tapée passe en premier. Décochez la case pour ne chercher que le mot exact ; les guillemets aussi l’imposent.</li><li>Les mots qui <strong>commencent</strong> par ta recherche (« mang » → mangiare) sont rangés à part, sous « Mots proches » ; leur compteur est précédé de « ~ ».</li></ul></details>`;
 function browseLabel(s){if(s.source==='dictionnaire')return s.letter?`Lettre ${s.letter.toUpperCase()}`:CarnetSearch.familyLabel(s.family);return CarnetSearch.collections[s.collection]+(s.category?` · ${s.category}`:'');}
 function home(C){
  if(tab==='tout'){
   const r=recent(),n=x=>x.toLocaleString('fr-FR');
   const cards=[['dictionnaire',`${n(C.dictionary.total)} mots`,'Par lettre ou par nature : noms, verbes, adjectifs…'],['lecons',`${C.lessons.length} leçons`,'Les titres des leçons ; recherche dans leurs phrases, sur une plage de leçons.'],['expressions',`${n(C.expressions.reduce((t,e)=>t+e.total,0))} expressions`,'De la méthode, du quotidien, familières, rangées par thème.'],['grammaire',`${C.grammar.reduce((t,g)=>t+g.sheets.length,0)} fiches`,`${C.grammar.length} familles, de la phrase simple au niveau avancé.`],['guide',`${C.guide.reduce((t,p)=>t+p.chapters.length,0)} chapitres`,'Le Guide de conversation, partie par partie.']];
   return (r.length?`<section class="sr-home"><h3>Recherches récentes <button type="button" class="sr-link-button" data-search-forget>Effacer</button></h3>${chipList(r.map(tryChip))}</section>`:'')
    +`<section class="sr-home"><h3>Pour essayer</h3>${chipList(['casa','maison','andare','il y a','passé composé','buongiorno','mang'].map(tryChip))}</section>`
    +`<section class="sr-home"><h3>Parcourir une rubrique</h3><div class="sr-cards">${cards.map(([s,count,text])=>`<button type="button" class="sr-card sr-src-${s}" data-search-tab="${s}"><strong>${CarnetSearch.sources[s]}</strong><span class="sr-card-count">${count}</span><span class="sr-card-text">${text}</span></button>`).join('')}</div></section>`+HELP;
  }
  if(tab==='dictionnaire')return `<section class="sr-home"><h3>Par lettre</h3><div class="sr-letters">${C.dictionary.letters.map(([l,count])=>`<button type="button" data-search-browse="dictionnaire|letter|${l}" aria-label="Lettre ${l.toUpperCase()} : ${count} mots"><strong>${l.toUpperCase()}</strong><small>${count}</small></button>`).join('')}</div></section><section class="sr-home"><h3>Par nature</h3>${chipList(C.dictionary.families.map(f=>`<button type="button" class="sr-chip" data-search-browse="dictionnaire|family|${f.id}">${esc(f.label)}<span class="count">${f.total}</span></button>`))}<p class="muted">Un mot de deux natures (adjectif / adverbe…) figure dans les deux listes.</p></section>`;
  if(tab==='lecons')return `<section class="sr-home"><h3>Les ${C.lessons.length} leçons</h3><p class="muted">Tape un mot pour chercher dans leurs phrases ; tu pourras alors limiter la recherche à une plage de leçons.</p><ol class="sr-lessons">${C.lessons.map(l=>`<li><a data-panel-source href="#lecons/${l.id}"><span class="sr-num">${l.number}</span><span class="sr-lesson-title"><span lang="it">${esc(l.title)}</span><small>${esc(l.fr)}</small></span></a></li>`).join('')}</ol></section>`;
  if(tab==='expressions')return C.expressions.map(e=>`<section class="sr-home"><h3>${esc(e.label)} <span class="count">${e.total}</span></h3>${chipList([`<button type="button" class="sr-chip sr-chip-strong" data-search-browse="expressions|collection|${e.id}">Toutes, de A à Z</button>`,...e.categories.map(([c,count])=>`<button type="button" class="sr-chip" data-search-browse="expressions|collection|${e.id}|${esc(c)}">${esc(c)}<span class="count">${count}</span></button>`)])}</section>`).join('');
  if(tab==='grammaire')return C.grammar.map(g=>`<section class="sr-home"><h3>${esc(g.label)} <span class="count">${g.sheets.length}</span></h3><ul class="sr-index">${g.sheets.map(d=>`<li><a data-panel-source href="${esc(d.href)}"><span class="sr-num">${esc(d.id)}</span>${esc(d.title)}</a></li>`).join('')}</ul></section>`).join('');
  if(tab==='guide')return C.guide.map(p=>`<section class="sr-home"><h3>${esc(p.label)} <span class="count">${p.chapters.length}</span></h3><ul class="sr-index sr-index-columns">${p.chapters.map(c=>`<li><a data-panel-source href="#guide/${c.index}">${esc(c.title)}</a></li>`).join('')}</ul></section>`).join('');
  return '';
 }
 function browseView(){
  const list=CarnetSearch.browse({...browseSpec,favorites:onlyFav}),label=CarnetSearch.sources[browseSpec.source];
  let html=`<div class="sr-browse-head"><button type="button" class="return-pill rp-outils" data-search-unbrowse><span class="rp-arrow" aria-hidden="true">←</span>${esc(label)}</button><h3>${esc(browseLabel(browseSpec))} <span class="count">${list.length}</span></h3></div>`;
  html+=list.slice(0,shown).map(d=>row({d,field:d.fields[0]||{i:0}})).join('')||'<p class="corpus-none">Aucune entrée ici avec ces filtres.</p>';
  if(list.length>shown)html+=`<button type="button" class="sr-more" data-search-more>Afficher ${Math.min(PAGE,list.length-shown)} de plus (${(list.length-shown).toLocaleString('fr-FR')} restants)</button>`;
  return html;
 }
 // Affinage propre à un onglet, une fois la recherche faite : nature des mots, collection des expressions.
 function refineChips(g){
  const all=[...g.main,...g.near];if(all.length<2)return '';
  let opts=[];
  if(tab==='dictionnaire'){const m=new Map();for(const x of all)for(const f of CarnetSearch.familiesOf(x.d))m.set(f,(m.get(f)||0)+1);opts=[...m].map(([id,n])=>[id,CarnetSearch.familyLabel(id),n]);}
  else if(tab==='expressions'){const m=new Map();for(const x of all){const c=CarnetSearch.collectionOf(x.d);m.set(c,(m.get(c)||0)+1);}opts=Object.keys(CarnetSearch.collections).filter(c=>m.has(c)).map(c=>[c,CarnetSearch.collections[c],m.get(c)]);}
  if(opts.length<2)return '';
  return `<div class="sr-chips sr-refine" role="group" aria-label="Affiner">${[['','Tout',all.length],...opts].map(([id,l,n])=>`<button type="button" class="sr-chip" data-search-refine="${id}" aria-pressed="${(refine[tab]||'')===id}">${esc(l)}<span class="count">${n}</span></button>`).join('')}</div>`;
 }
 const keep=m=>!refine[tab]||(tab==='dictionnaire'?CarnetSearch.familiesOf(m.d).includes(refine[tab]):tab==='expressions'?CarnetSearch.collectionOf(m.d)===refine[tab]:true);
 function filtersHTML(has){
  if(!has&&!browseSpec)return '';
  const chips=[];
  if(has&&tab!=='lecons'&&ranged())chips.push(`<button data-search-clear="range">Leçons ${Math.min(from,to)} à ${Math.max(from,to)} ×</button>`);
  if(has&&tab!=='guide'&&chapter)chips.push(`<button data-search-clear="chapter">Guide : ${esc(data.guide.chapitres[+chapter]?.titre||'')} ×</button>`);
  const fav=`<label class="corpus-check"><input id="corpus-fav" type="checkbox"${onlyFav?' checked':''}> Seulement mes favoris</label>`;
  const forms=has?`<label class="corpus-check" title="Une forme ramène aussi les autres formes du même mot : vado, vai, andiamo, andato… → andare"><input id="corpus-forms" type="checkbox"${allForms?' checked':''}> Toutes les formes <small class="muted">(vado → andare)</small></label>`:'';
  const own=!has?'':tab==='lecons'?`<label class="corpus-range">Leçons de <select id="corpus-from" aria-label="Première leçon">${lessonOptions(from)}</select> à <select id="corpus-to" aria-label="Dernière leçon">${lessonOptions(to)}</select></label>`:tab==='guide'?`<label class="corpus-chapter">Chapitre <select id="corpus-chapter"><option value="">Tous les chapitres</option>${data.guide.chapitres.flatMap((c,i)=>c.masque?[]:[`<option value="${i}"${String(i)===chapter?' selected':''}>${esc(c.titre)}</option>`]).join('')}</select></label>`:'';
  return own+forms+fav+chips.join('');
 }
 function run(){
  initialize();if(!ready)return;
  result=CarnetSearch.select({query:q('query').value,from,to,chapter,favorites:onlyFav,forms:allForms});
  const Q=result.query,G=result.groups,has=Q.tokens.length>0,word=esc(Q.raw),C=CarnetSearch.catalog();
  if(browseSpec&&browseSpec.source!==tab)browseSpec=null;
  // Compteur d'un onglet : sans recherche, ce que contient la rubrique ; avec, les résultats exacts ou, à défaut, les mots proches (« ~ »).
  const sizes={tout:'',dictionnaire:C.dictionary.total,lecons:C.lessons.length,expressions:C.expressions.reduce((t,e)=>t+e.total,0),grammaire:C.grammar.reduce((t,g)=>t+g.sheets.length,0),guide:C.guide.reduce((t,p)=>t+p.chapters.length,0)};
  const nearTotal=Object.values(G).reduce((n,g)=>n+g.near.length,0),badge=(k,n,near)=>!has?(sizes[k]?`<span class="count is-size">${sizes[k].toLocaleString('fr-FR')}</span>`:''):n?`<span class="count">${n.toLocaleString('fr-FR')}</span>`:near?`<span class="count is-near" title="mots proches">~${near.toLocaleString('fr-FR')}</span>`:'<span class="count">0</span>';
  q('tabs').innerHTML=[['tout','Tout',result.total,nearTotal],...Object.entries(CarnetSearch.sources).map(([s,l])=>[s,l,G[s].main.length,G[s].near.length])].map(([k,l,n,near])=>`<button type="button" role="tab" id="corpus-tab-${k}" data-search-tab="${k}" aria-selected="${tab===k}" tabindex="${tab===k?0:-1}" class="sr-src-${k}${has&&!n&&!near?' is-empty':''}">${l}${badge(k,n,near)}</button>`).join('');
  q('filters').innerHTML=filtersHTML(has);
  let html='',status='';
  if(!has)html=browseSpec?browseView():home(C);
  else if(tab==='tout'){
   const parts=[];
   for(const [s,label] of Object.entries(CarnetSearch.sources)){const g=G[s];if(!g.main.length&&!g.near.length)continue;const near=!g.main.length,list=near?g.near:g.main;
    parts.push(`<section class="sr-group sr-src-${s}"><h3>${label} <span class="count${near?' is-near':''}">${near?'~':''}${list.length}</span>${near?` <small>${g.near.length>1?'mots proches seulement':'mot proche seulement'}</small>`:''}</h3>${list.slice(0,3).map(m=>row(m,near)).join('')}${list.length>3||g.near.length&&!near?`<button type="button" class="sr-more" data-search-tab="${s}">Voir ${near?many(g.near.length,'mot proche','mots proches'):g.main.length>3?many(g.main.length,'résultat','résultats'):'la rubrique'}${!near&&g.near.length?` et ${many(g.near.length,'mot proche','mots proches')}`:''} →</button>`:''}</section>`);}
   status=result.total?`${result.total.toLocaleString('fr-FR')} résultat${result.total>1?'s':''} pour « ${word} »`:parts.length?`Aucun mot entier « ${word} ». Voici les mots proches.`:'';
   html=parts.join('')||`<p class="corpus-none">Aucun résultat pour « ${word} ». Vérifie l’orthographe, ou tape seulement le début du mot.</p>`;
  }else{
   const g=G[tab],label=CarnetSearch.sources[tab],main=g.main.filter(keep),near=g.near.filter(keep);
   status=main.length?`${main.length.toLocaleString('fr-FR')} résultat${main.length>1?'s':''} dans « ${label} »`:`Aucun mot entier « ${word} » dans « ${label} ».`;
   html=refineChips(g)+main.slice(0,shown).map(m=>row(m)).join('');
   if(main.length>shown)html+=`<button type="button" class="sr-more" data-search-more>Afficher ${Math.min(PAGE,main.length-shown)} de plus (${(main.length-shown).toLocaleString('fr-FR')} restants)</button>`;
   if(near.length)html+=`<details class="sr-near-list" data-search-near${nearOpen||!main.length?' open':''}><summary>Mots proches : commencent par « ${word} » · ${near.length}</summary>${near.slice(0,NEAR).map(m=>row(m,true)).join('')}${near.length>NEAR?`<p class="muted">Les ${NEAR} premiers seulement : précisez la recherche.</p>`:''}</details>`;
   if(!main.length&&!near.length)html+=`<p class="corpus-none">Rien dans cette rubrique. Essaie l’onglet « Tout », ou retire un filtre.</p>`;
  }
  // Formes ajoutées : on dit de quelle entrée du Dictionnaire elles viennent.
  if(Q.forms){const heads=[...new Set(Q.forms.flatMap(x=>x.entries.map(e=>e.mot)))];if(heads.length)status+=`<span class="sr-forms-note">Avec toutes les formes de <span lang="it">${heads.slice(0,4).map(h=>`<strong>${esc(h)}</strong>`).join(', ')}</span>${heads.length>4?'…':''}</span>`;}
  dialog.dataset.tab=tab;q('status').innerHTML=status;q('results').innerHTML=html;
  q('results').setAttribute('aria-labelledby','corpus-tab-'+tab);
 }
 function openSearch(){initialize();saved.hidden=true;run();if(!dialog.open)dialog.showModal();q('query').focus();q('query').select();}
 // Favoris résolus en {id,title,source,href} (aussi utilisés par Réglages → Mes données).
 function favoriteDocs(){
  const docs=new Map(CarnetSearch.all().map(d=>[d.id,d]));
  return [...favorites].map(id=>{let d=docs.get(id);if(!d&&id.startsWith('guide-word-')){const e=GuideView.entries.find(e=>e.id===id);if(e)d={title:e.it,source:'guide',href:`#guide/${e.ci}/guide-${e.ci}-b${e.bi}`};}if(!d&&/^guide-\d+$/.test(id)){const ci=+id.slice(6);if(data.guide.chapitres[ci]&&!data.guide.chapitres[ci].masque)d={title:data.guide.chapitres[ci].titre,source:'guide',href:'#guide/'+ci};}return d?{id,title:d.title,source:CarnetSearch.sources[d.source],href:d.href}:null;}).filter(Boolean);
 }
 function savedHTML(){
  const docs=new Map(CarnetSearch.all().map(d=>[d.id,d]));
  return [...favorites].map(id=>{let d=docs.get(id);if(!d&&id.startsWith('guide-word-')){const e=GuideView.entries.find(e=>e.id===id);if(e)d={title:e.it,source:'guide',href:`#guide/${e.ci}/guide-${e.ci}-b${e.bi}`};}if(!d&&/^guide-\d+$/.test(id)){const ci=+id.slice(6);if(data.guide.chapitres[ci]&&!data.guide.chapitres[ci].masque)d={title:data.guide.chapitres[ci].titre,source:'guide',href:'#guide/'+ci};}return d?`<div class="saved-row"><a data-panel-source href="${esc(d.href)}"><small>${CarnetSearch.sources[d.source]}</small>${esc(d.title)}</a>${favoriteButton(id)}</div>`:'';}).join('')||'<p class="saved-empty">Aucun favori pour l’instant. Touche l’étoile ☆ d’un mot, d’une phrase, d’une expression ou d’un chapitre : il viendra se ranger ici.</p>';
 }
 function openSaved(){if(!ready)return;dialog.close();document.querySelector('#saved-list').innerHTML=savedHTML();saved.hidden=false;document.querySelector('[data-action="saved"]').setAttribute('aria-expanded','true');}
 function closeSaved(){saved.hidden=true;document.querySelector('[data-action="saved"]').setAttribute('aria-expanded','false');}
 // Bouton flottant « ↑ » : apparaît après un bon défilement et ramène en haut de page (contrôles de la rubrique).
 const toTop=document.createElement('button');toTop.type='button';toTop.id='to-top';toTop.className='floating-top';toTop.hidden=true;toTop.setAttribute('aria-label','Revenir en haut de la page');toTop.title='Haut de page';
 toTop.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
 (document.querySelector('#pause-audio')||document.body.lastChild).after(toTop);
 function update(){toTop.hidden=scrollY<Math.max(600,innerHeight*0.9);}
 toTop.addEventListener('click',()=>{const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;window.scrollTo({top:0,behavior:reduce?'auto':'smooth'});document.querySelector('#main')?.focus({preventScroll:true});});
 const oldSaved=document.querySelector('.tools a[href="#favoris"]');oldSaved.outerHTML='<button data-action="saved" aria-label="Mes favoris" title="Mes favoris" aria-expanded="false" aria-controls="saved">☆</button>';
 const eye=document.createElement('button');eye.dataset.action='quick-display';eye.innerHTML='<svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';eye.setAttribute('aria-label','Affichage');eye.setAttribute('aria-expanded','false');eye.setAttribute('aria-controls','display-panel');const eyeMenu=document.createElement('span');eyeMenu.className='eye-menu';eyeMenu.append(eye);document.querySelector('.tools').insertBefore(eyeMenu,document.querySelector('[data-action="saved"]'));
 const reading=document.createElement('div');reading.id='display-panel';reading.hidden=true;reading.setAttribute('role','group');reading.setAttribute('aria-label','Aides de lecture');reading.innerHTML='<span>Afficher</span><label><input id="shell-italian" type="checkbox"> Italien</label><label><input id="shell-french" type="checkbox"> Français</label>';eyeMenu.append(reading);
 // Menu déroulant : Échap le referme et rend la main au bouton œil.
 reading.addEventListener('keydown',e=>{if(e.key==='Escape'){reading.hidden=true;eye.setAttribute('aria-expanded','false');eye.focus();}});
 // Œil général : italien et/ou français, jamais aucune des deux langues. Les réglages particuliers d’une page (exercices des leçons) restent prioritaires.
 const syncReading=()=>{const it=reading.querySelector('#shell-italian'),fr=reading.querySelector('#shell-french');it.checked=settings.italian!==false;fr.checked=settings.translation;it.disabled=it.checked&&!fr.checked;fr.disabled=fr.checked&&!it.checked;};
 reading.addEventListener('change',e=>{if(e.target.id==='shell-french'){settings.translation=e.target.checked;save();render();}if(e.target.id==='shell-italian'){settings.italian=e.target.checked;save();applyItalian();}syncReading();});
 document.addEventListener('click',e=>{
  const action=e.target.closest('[data-action]')?.dataset.action;
  if(action==='search'){e.preventDefault();e.stopImmediatePropagation();openSearch();}
  if(action==='saved'){e.preventDefault();saved.hidden?openSaved():closeSaved();}
  if(action==='quick-display'){reading.hidden=!reading.hidden;syncReading();eye.setAttribute('aria-expanded',String(!reading.hidden));}else if(!reading.contains(e.target)){reading.hidden=true;eye.setAttribute('aria-expanded','false');}
  if(e.target.closest('#saved-close'))closeSaved();if(e.target.closest('#corpus-close'))dialog.close();
  const tabButton=e.target.closest('[data-search-tab]');if(tabButton){remember();tab=tabButton.dataset.searchTab;browseSpec=null;shown=PAGE;nearOpen=false;run();dialog.scrollTop=0;q('tab-'+tab)?.focus();}
  const tryIt=e.target.closest('[data-search-try]');if(tryIt){q('query').value=tryIt.dataset.searchTry;browseSpec=null;shown=PAGE;run();dialog.scrollTop=0;}
  if(e.target.closest('[data-search-forget]')){try{localStorage.removeItem(RECENT);}catch{}run();}
  const browseButton=e.target.closest('[data-search-browse]');if(browseButton){const [source,key,value,category]=browseButton.dataset.searchBrowse.split('|');browseSpec={source,[key]:value,...(category?{category}:{})};shown=PAGE;run();dialog.scrollTop=0;dialog.querySelector('[data-search-unbrowse]')?.focus();}
  if(e.target.closest('[data-search-unbrowse]')){browseSpec=null;shown=PAGE;run();dialog.scrollTop=0;}
  const refineButton=e.target.closest('[data-search-refine]');if(refineButton){refine[tab]=refineButton.dataset.searchRefine;shown=PAGE;run();}
  if(e.target.closest('[data-search-more]')){shown+=PAGE;run();}
  const clear=e.target.closest('[data-search-clear]')?.dataset.searchClear;if(clear){if(clear==='range'){from='1';to='100';}if(clear==='chapter')chapter='';run();}
  if(e.target.closest('[data-panel-source]')){if(dialog.contains(e.target))remember();dialog.close();closeSaved();}
 },true);
 dialog.addEventListener('input',e=>{if(e.target.id==='corpus-query'){clearTimeout(timer);timer=setTimeout(()=>{shown=PAGE;refine={};run();dialog.scrollTop=0;},120);}});
 dialog.addEventListener('change',e=>{const t=e.target;if(t.id==='corpus-from')from=t.value;else if(t.id==='corpus-to')to=t.value;else if(t.id==='corpus-chapter')chapter=t.value;else if(t.id==='corpus-fav')onlyFav=t.checked;else if(t.id==='corpus-forms'){allForms=t.checked;try{localStorage.setItem(FORMS,allForms?'1':'0');}catch{}}else return;shown=PAGE;run();});
 q('query').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(timer);run();remember();}});
 dialog.addEventListener('toggle',e=>{if(e.target.matches('[data-search-near]'))nearOpen=e.target.open;},true);
 // Onglets au clavier : flèches gauche et droite, Début et Fin.
 dialog.addEventListener('keydown',e=>{if(!e.target.matches('[role=tab]')||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const tabs=[...dialog.querySelectorAll('[role=tab]')],i=tabs.indexOf(e.target),n=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;e.preventDefault();tabs[n].click();});
 document.addEventListener('click',e=>{if(e.target.closest('[data-fav]'))queueMicrotask(()=>{if(!saved.hidden)document.querySelector('#saved-list').innerHTML=savedHTML();if(dialog.open)run();});});
 // Petit écran (3 décembre 2026, accord de CilMac) : en descendant, seule la ligne du logo et des icônes s'efface ;
 // le bouton retour (s'il y en a un) et le bouton Rubriques restent toujours visibles (demande de CilMac, même jour).
 // La ligne revient dès qu'on remonte un peu, ou quand le clavier y amène le focus. Grand écran : inchangé.
 let lastY=scrollY;
 function tuck(){
  const y=scrollY,d=y-lastY;
  if(!narrow.matches||y<dock.offsetHeight+40||header.contains(document.activeElement)){dock.classList.remove('is-tucked');lastY=y;return;}
  if(d>8){const next=[...dock.children].find(el=>el!==header&&!el.hidden&&el.offsetHeight);dock.style.setProperty('--tuck',Math.max(0,(next?next.offsetTop:header.offsetHeight)-6)+'px');dock.classList.add('is-tucked');lastY=y;}else if(d<-24){dock.classList.remove('is-tucked');lastY=y;}
 }
 header.addEventListener('focusin',()=>dock.classList.remove('is-tucked'));
 narrow.addEventListener('change',()=>dock.classList.remove('is-tucked'));
 window.addEventListener('scroll',()=>{dock.classList.toggle('is-scrolled',scrollY>100);tuck();update();},{passive:true});window.addEventListener('hashchange',update);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSaved();});
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>document.documentElement.style.setProperty('--navigation-height',Math.ceil(dock.getBoundingClientRect().height)+'px')).observe(dock);
 // Dès que les données sont là, l'index de recherche (toutes les formes comprises) se prépare quand le navigateur est libre.
 let warmed=false;const warm=()=>{if(warmed||!ready)return;warmed=true;const go=()=>{try{CarnetSearch.warm();}catch{}};typeof requestIdleCallback==='function'?requestIdleCallback(go,{timeout:5000}):setTimeout(go,1500);};
 const observer=new MutationObserver(()=>{update();warm();});observer.observe(document.querySelector('#main'),{childList:true});update();
 return {openSearch,openSaved,favoriteDocs,capture:()=>({searchOpen:dialog.open,savedOpen:!saved.hidden,searchState:state(),searchScroll:dialog.scrollTop,savedScroll:saved.scrollTop}),restore:s=>{if(s?.searchOpen){const st=s.searchState;if(st){q('query').value=st.query||'';tab=st.tab||'tout';browseSpec=st.browse||null;refine={...st.refine};from=st.from||'1';to=st.to||'100';chapter=st.chapter||'';onlyFav=!!st.favorites;shown=st.shown||PAGE;nearOpen=!!st.nearOpen;}openSearch();dialog.scrollTop=s.searchScroll;}if(s?.savedOpen){openSaved();saved.scrollTop=s.savedScroll;}}};
})();
window.CarnetShell=CarnetShell;
// Clin d’œil : un clic sur l’icône (et non sur le nom) ouvre l’animation de Plume et Pierrette (3 décembre 2026,
// vidéo de CilMac à la place de l’illustration fixe, qui reste l’image d’attente) et la lance aussitôt, avec le son :
// le clic de l’utilisateur l’autorise. Si le navigateur refuse quand même le son, elle part sans le son.
// Un clic sur la vidéo la met en pause, la reprend ou la relance à la fin ; ✕, Échap ou un clic à côté ferment et remettent au début.
(()=>{
  const box=document.getElementById('clin-doeil'),video=box?.querySelector('video');
  if(!box||!video)return;
  const start=()=>{video.muted=false;const p=video.play();if(p?.catch)p.catch(()=>{video.muted=true;video.play().catch(()=>{});});};
  box.addEventListener('close',()=>{video.pause();video.currentTime=0;});
  document.addEventListener('click',e=>{
    if(e.target.closest('.brand .seal')){e.preventDefault();if(!box.open){box.showModal();video.currentTime=0;start();}return;}
    if(!box.open)return;
    if(e.target===video){video.paused?start():video.pause();return;}
    if(e.target.closest('.clin-doeil-close')||e.target===box){video.pause();box.close();}
  });
})();
