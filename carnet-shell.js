/* Common panels and navigation, following the Japanese site's interaction model. */
const CarnetShell=(()=>{
 const dock=document.createElement('div');dock.className='navigation-dock';
 const header=document.querySelector('.header'),nav=document.querySelector('#nav');header.before(dock);dock.append(header,document.querySelector('#context-return'),nav);
 const commandButton=document.createElement('button');commandButton.id='commands-toggle';commandButton.innerHTML='<svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/></svg>';commandButton.setAttribute('aria-label','Commandes');commandButton.title='Commandes';commandButton.setAttribute('aria-expanded','false');commandButton.setAttribute('aria-controls','commands-panel');header.querySelector('.tools').insertBefore(commandButton,header.querySelector('[data-action="info"]'));
 const commands=document.createElement('dialog');commands.id='commands-panel';commands.innerHTML='<h2>Commandes de la page</h2><div id="page-commands"></div><button data-close-commands>Fermer les commandes</button>';dock.after(commands);
 const sections=document.createElement('button');sections.id='sections-toggle';sections.textContent='Rubriques ▾';sections.setAttribute('aria-expanded','false');sections.setAttribute('aria-controls','sections-panel');dock.append(sections);
 const sectionsPanel=document.createElement('dialog');sectionsPanel.id='sections-panel';sectionsPanel.setAttribute('aria-label','Les rubriques');sectionsPanel.innerHTML='<div class="panel-heading"><h2>Les rubriques</h2><button id="sections-close">Fermer ×</button></div>';document.body.append(sectionsPanel);
 const narrow=matchMedia('(max-width:1100px)');
 function placeSections(){if(sectionsPanel.open)sectionsPanel.close();sections.hidden=!narrow.matches;if(narrow.matches)sectionsPanel.append(nav);else dock.insertBefore(nav,sections);}
 narrow.addEventListener('change',placeSections);placeSections();
 sections.addEventListener('click',()=>{sectionsPanel.showModal();sections.setAttribute('aria-expanded','true');});
 sectionsPanel.addEventListener('close',()=>sections.setAttribute('aria-expanded','false'));
 sectionsPanel.addEventListener('click',e=>{if(e.target.closest('a,#sections-close'))sectionsPanel.close();});
 const saved=document.createElement('aside');saved.id='saved';saved.hidden=true;saved.setAttribute('aria-label','Mes favoris');saved.innerHTML='<div class="panel-heading"><h2>Mes favoris</h2><button id="saved-close">Fermer ×</button></div><div id="saved-list"></div>';document.body.append(saved);
 const dialog=document.createElement('dialog');dialog.id='corpus-search';dialog.setAttribute('aria-labelledby','corpus-title');
 const opts=items=>items.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('');
 dialog.innerHTML=`<div class="corpus-top"><div class="panel-heading"><h2 id="corpus-title">Rechercher dans tout le carnet</h2><button id="corpus-close">Fermer ×</button></div><label for="corpus-query">Un mot, une expression ou une question</label><input id="corpus-query" type="search" placeholder="Possessifs, passé composé, réservation…"><div id="corpus-suggestions"></div></div><div class="corpus-body"><details class="corpus-advanced"><summary>Affiner la recherche</summary><div class="corpus-filters"><label>Recherche<select id="corpus-mode">${opts([['large','Pertinence · mots et questions'],['exact','Expression exacte'],['notion','Par notion · rapprochements suggérés']])}</select></label><label>Contenu<select id="corpus-kind">${opts([['','Tous les contenus'],...Object.entries(CarnetSearch.kinds)])}</select></label><label>Langue<select id="corpus-lang">${opts([['all','Toutes'],['it','Italien'],['fr','Français']])}</select></label><label>Périmètre<select id="corpus-scope">${opts([['all','Tout le corpus'],['lesson','Une leçon'],['through','Jusqu’à la leçon…'],['range','Plage de leçons']])}</select></label><label id="corpus-from-label" hidden>De<input id="corpus-from" type="number" min="1" max="100" value="1"></label><label id="corpus-to-label" hidden>À<input id="corpus-to" type="number" min="1" max="100" value="100"></label><label>Catégorie<select id="corpus-category"><option value="">Toutes</option></select></label><label>Chapitre du Guide<select id="corpus-chapter"><option value="">Tous</option></select></label><label>Thème du Guide<select id="corpus-theme">${opts([['','Tous'],...GuideThemes.map(t=>[t.id,t.title])])}</select></label><label class="check"><input id="corpus-favorites" type="checkbox"> Mes favoris</label></div><p class="muted">Les guillemets imposent une expression littérale. Les questions reconnues orientent vers les notes du corpus ; les rapprochements par notion sont signalés. Le périmètre par leçon retient les contenus dont toutes les leçons associées sont dans la plage.</p><label><input id="corpus-french" type="checkbox"> Afficher le français</label><button id="corpus-reset">Tout réinitialiser</button></details><div id="corpus-sources" role="group" aria-label="Sources"></div><div id="corpus-active"></div><p id="corpus-status" role="status"></p><div id="corpus-results"></div><div class="pagination"><button id="corpus-prev">← Précédents</button><span id="corpus-page"></span><button id="corpus-next">Suivants →</button></div><details><summary>Couverture du corpus</summary><div id="corpus-coverage"></div><p>Corpus italien uniquement. Documentation, modèle japonais, Grammaire et Atelier exclus. Les tableaux du Guide sont indexés une seule fois.</p></details><button data-action="stop">■ Arrêter l’écoute</button></div>`;
 document.body.append(dialog);
 let source='',page=0,initialized=false;
 const q=id=>dialog.querySelector('#corpus-'+id);
 function state(){return {query:q('query').value,mode:q('mode').value,source,kind:q('kind').value,lang:q('lang').value,scope:q('scope').value,from:q('from').value,to:q('to').value,category:q('category').value,chapter:q('chapter').value,theme:q('theme').value,favorites:q('favorites').checked};}
 function initialize(){if(initialized||!ready)return;initialized=true;const docs=CarnetSearch.all();q('category').innerHTML=opts([['','Toutes'],...[...new Set(docs.map(d=>d.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr')).map(c=>[c,c])]);q('chapter').innerHTML=opts([['','Tous'],...data.guide.chapitres.flatMap((c,i)=>c.masque?[]:[[String(i),c.titre]])]);q('coverage').innerHTML='<ul>'+Object.entries(CarnetSearch.sources).map(([s,l])=>`<li>${l} : ${docs.filter(d=>d.source===s).length} éléments</li>`).join('')+'</ul>';}
 function marked(text){const terms=CarnetSearch.queryInfo(q('query').value,q('mode').value).terms;return String(text).split(/(\s+|[.,;:!?()])/).map(w=>w.trim()&&terms.some(t=>norm(w).includes(t))?`<mark>${esc(w)}</mark>`:esc(w)).join('');}
 function run(){
  initialize();if(!ready)return;
  q('from-label').hidden=q('scope').value!=='range';q('to-label').hidden=q('scope').value==='all';q('french').checked=settings.translation;dialog.classList.toggle('hide-translations',!settings.translation);
  const result=CarnetSearch.select(state()),pages=Math.max(1,Math.ceil(result.rows.length/30));page=Math.min(page,pages-1);
  q('sources').innerHTML=[['','Tout'],...Object.entries(CarnetSearch.sources)].map(([s,l])=>`<button data-search-source="${s}" aria-pressed="${source===s}">${l}${s?' · '+result.counts[s]:''}</button>`).join('');
  q('status').textContent=`${result.rows.length} résultats${result.concepts.length?' · Notions : '+result.concepts.map(n=>n.label).join(', '):''}`;
  q('suggestions').innerHTML=q('query').value?'':CarnetSearch.notions.slice(0,5).map(n=>`<button data-search-suggestion="${esc(n.label)}">${esc(n.label)}</button>`).join('');
  q('results').innerHTML=result.rows.slice(page*30,(page+1)*30).map(({d,related})=>`<article class="corpus-card"><div class="panel-heading"><span class="pill">${CarnetSearch.sources[d.source]} · ${CarnetSearch.kinds[d.kind]}</span>${favoriteButton(d.id)}</div><h3>${marked(d.title)}</h3><p class="muted">${esc(d.location||'')}</p>${related?'<p class="corpus-related">Rapprochement suggéré par notion</p>':''}${d.parts.slice(0,4).filter(p=>p.text).map(p=>p.lang==='it'?`<p>${italian(p.text)}</p>`:settings.translation?`<p class="fr">${marked(p.text)}</p>`:'').join('')}<p><a data-panel-source href="${esc(d.href)}">Ouvrir le passage →</a></p><details class="corpus-context"><summary>Voir le contexte complet</summary>${CarnetSearch.contextHTML(d)}</details></article>`).join('')||'<p>Aucun résultat. Modifiez la recherche ou retirez un filtre.</p>';
  q('page').textContent=`${page+1} / ${pages}`;q('prev').disabled=page===0;q('next').disabled=page===pages-1;
  const active=['mode','kind','lang','scope','category','chapter','theme'].filter(k=>!['','all','large'].includes(q(k).value));q('active').innerHTML=active.map(k=>`<button data-search-clear="${k}">${esc(q(k).selectedOptions[0].textContent)} ×</button>`).join('');
 }
 function openSearch(){initialize();saved.hidden=true;run();if(!dialog.open)dialog.showModal();q('query').focus();}
 function savedHTML(){
  const docs=new Map(CarnetSearch.all().map(d=>[d.id,d]));
  return [...favorites].map(id=>{let d=docs.get(id);if(!d&&id.startsWith('guide-word-')){const e=GuideView.entries.find(e=>e.id===id);if(e)d={title:e.it,source:'guide',href:`#guide/${e.ci}/guide-${e.ci}-b${e.bi}`};}if(!d&&/^guide-\d+$/.test(id)){const ci=+id.slice(6);if(data.guide.chapitres[ci]&&!data.guide.chapitres[ci].masque)d={title:data.guide.chapitres[ci].titre,source:'guide',href:'#guide/'+ci};}return d?`<div class="saved-row"><a data-panel-source href="${esc(d.href)}"><small>${CarnetSearch.sources[d.source]}</small>${esc(d.title)}</a>${favoriteButton(id)}</div>`:'';}).join('')||'<p>Aucun favori pour le moment. Utilisez les étoiles du carnet.</p>';
 }
 function openSaved(){if(!ready)return;dialog.close();document.querySelector('#saved-list').innerHTML=savedHTML();saved.hidden=false;document.querySelector('[data-action="saved"]').setAttribute('aria-expanded','true');}
 function closeSaved(){saved.hidden=true;document.querySelector('[data-action="saved"]').setAttribute('aria-expanded','false');}
 let moved=[];
 const controlSelector='.lesson-commands,.dictionary-filters,.expressions-tools,.guide-view-buttons,#guide-active-tools,.guide-display';
 function restoreControls(){for(const [node,placeholder] of moved){if(placeholder.isConnected)placeholder.replaceWith(node);else node.remove();}moved=[];commandButton.setAttribute('aria-expanded','false');}
 function closeCommands(){if(commands.open)commands.close();restoreControls();}
 function openCommands(){
  document.querySelector('#page-commands').replaceChildren();
  commands.querySelector('h2').textContent='Commandes · '+names[route().tab];
  for(const node of document.querySelectorAll('#main '+controlSelector.split(',').join(',#main '))){
   const placeholder=document.createElement('div');placeholder.style.height=node.getBoundingClientRect().height+'px';placeholder.setAttribute('aria-hidden','true');node.before(placeholder);moved.push([node,placeholder]);document.querySelector('#page-commands').append(node);
  }
  commandButton.setAttribute('aria-expanded','true');commands.showModal();
 }
 commands.addEventListener('close',restoreControls);
 function update(){if(commands.open&&moved.some(([,p])=>!p.isConnected))closeCommands();commandButton.hidden=!commands.open&&!document.querySelector('#main '+controlSelector.split(',').join(',#main '));}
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
  if(e.target.closest('#commands-toggle')){commands.open?closeCommands():openCommands();}
  if(e.target.closest('[data-close-commands]'))closeCommands();
  const command=e.target.closest('[data-shell-command]')?.dataset.shellCommand;if(command){closeCommands();if(command==='top')window.scrollTo(0,0);if(command==='play')document.querySelector('#play-lesson')?.click();const target=command==='lesson'?'#lesson-select':command==='dictionary'?'#vocab-search':'#guide-search,#expression-search';if(command!=='top'&&command!=='play'){document.querySelector(target)?.scrollIntoView({block:'center'});document.querySelector(target)?.focus();}}
  const src=e.target.closest('[data-search-source]');if(src){source=src.dataset.searchSource;page=0;run();}
  const suggestion=e.target.closest('[data-search-suggestion]');if(suggestion){q('query').value=suggestion.dataset.searchSuggestion;page=0;run();}
  const clear=e.target.closest('[data-search-clear]');if(clear){q(clear.dataset.searchClear).selectedIndex=0;page=0;run();}
  if(e.target.closest('#corpus-reset')){source='';page=0;q('query').value='';dialog.querySelectorAll('select').forEach(s=>s.selectedIndex=0);q('favorites').checked=false;run();}
  if(e.target.closest('#corpus-prev')){page--;run();dialog.scrollTop=0;}if(e.target.closest('#corpus-next')){page++;run();dialog.scrollTop=0;}
  if(e.target.closest('[data-panel-source]')){dialog.close();closeSaved();}
 },true);
 dialog.addEventListener('input',e=>{if(e.target.matches('input:not([type=checkbox])')){page=0;run();}});
 dialog.addEventListener('change',e=>{if(e.target.id==='corpus-french'){settings.translation=e.target.checked;save();render();}page=0;run();});
 document.addEventListener('click',e=>{if(e.target.closest('[data-fav]'))queueMicrotask(()=>{if(!saved.hidden)document.querySelector('#saved-list').innerHTML=savedHTML();if(dialog.open)run();});});
 window.addEventListener('scroll',()=>dock.classList.toggle('is-scrolled',scrollY>100),{passive:true});window.addEventListener('hashchange',()=>{closeCommands();update();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeSaved();closeCommands();}});
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>document.documentElement.style.setProperty('--navigation-height',Math.ceil(dock.getBoundingClientRect().height)+'px')).observe(dock);
 const observer=new MutationObserver(()=>update());observer.observe(document.querySelector('#main'),{childList:true});update();
 return {openSearch,openSaved,closeCommands,capture:()=>({searchOpen:dialog.open,savedOpen:!saved.hidden,searchState:state(),searchPage:page,searchDetails:[...dialog.querySelectorAll('details')].map(d=>d.open),searchScroll:dialog.scrollTop,savedScroll:saved.scrollTop}),restore:s=>{if(s?.searchOpen){if(s.searchState){const st=s.searchState;source=st.source;page=s.searchPage||0;for(const k of ['query','mode','kind','lang','scope','from','to','category','chapter','theme'])q(k).value=st[k];q('favorites').checked=st.favorites;}openSearch();[...dialog.querySelectorAll('details')].forEach((d,i)=>d.open=!!s.searchDetails?.[i]);dialog.scrollTop=s.searchScroll;}if(s?.savedOpen){openSaved();saved.scrollTop=s.savedScroll;}}};
})();
window.CarnetShell=CarnetShell;
// Clin d’œil : un clic sur l’icône (et non sur le nom) ouvre l’illustration de Plume et Pierrette ; un clic n’importe où, ✕ ou Échap la ferment.
document.addEventListener('click',e=>{
  const box=document.getElementById('clin-doeil');if(!box)return;
  if(e.target.closest('.brand .seal')){e.preventDefault();if(!box.open)box.showModal();return;}
  if(box.open&&box.contains(e.target))box.close();
});
