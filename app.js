'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’‘]/g,"'");
const names={lecons:'Leçons',dictionnaire:'Dictionnaire',grammaire:'Grammaire',atelier:'Atelier',guide:'Guide de conversation',expressions:'Expressions',favoris:'Mes favoris',recherche:'Recherche'};
let settings={translation:true,large:false,rate:1,voice:'',dictionaryCompact:true}, favorites=new Set(), data={}, records=[], lessons=[], search='', page=1, category='', favoritesOnly=false, ready=false, statusTimer;
try {settings={...settings,...JSON.parse(localStorage.getItem('italiano-settings')||'{}')};favorites=new Set(JSON.parse(localStorage.getItem('italiano-favorites')||'[]'));}catch{}
if (!settings.audioVersion) { if (!settings.voice) settings.rate=1; settings.audioVersion=2; }
// Apply the agreed reading size once, then keep subsequent user adjustments.
if (!settings.readingSizeVersion) { settings.italianSize=24; settings.readingSizeVersion=1; }
// Restore native, on-demand speech, including previously saved Sara selections.
if (settings.voice?.startsWith('neural:')) settings.voice='';
try { localStorage.setItem('italiano-settings',JSON.stringify(settings)); } catch {}
function save(){try{localStorage.setItem('italiano-settings',JSON.stringify(settings));localStorage.setItem('italiano-favorites',JSON.stringify([...favorites]));}catch{notify('Les réglages ne peuvent pas être conservés dans ce navigateur.');}}
function notify(message){$('#status').textContent=message;clearTimeout(statusTimer);statusTimer=setTimeout(()=>$('#status').textContent='',4200);}
function route(){const [tab='lecons',id,detail]=location.hash.slice(1).split('/');return {tab:names[tab]?tab:'lecons',id,detail};}
function stop(){LessonAudio.stop();}
// Prefer available Italian voices by name; the browser exposes no gender field.
function italianVoices() {
  return window.speechSynthesis?.getVoices().filter(v => /^it(?:-|$)/i.test(v.lang)) || [];
}
function voiceQuality(voice) {
  const identity = `${voice.name} ${voice.voiceURI}`;
  if (/premium/i.test(identity)) return 2;
  if (/enhanced|améliorée|amelioree/i.test(identity)) return 1;
  return 0;
}
function voiceLabel(voice) {
  const quality = voiceQuality(voice);
  if (/alice/i.test(voice.name)) return quality === 2 ? 'Alice · Premium' : quality === 1 ? 'Alice · qualité améliorée (Enhanced)' : voice.name;
  return voice.name;
}
function preferredVoice(list) {
  const preference = [/alice/i, /elsa/i, /isabella/i, /flo/i, /shelley/i, /sandy/i];
  for (const pattern of preference) {
    const matches = list.filter(v => pattern.test(v.name)).sort((a,b) => voiceQuality(b)-voiceQuality(a));
    if (matches.length) return matches[0];
  }
  return list[0];
}
function speak(text) { LessonAudio.play([{text}]); }
function voices() {
  const list = italianVoices().sort((a,b) => Number(/alice/i.test(b.name))-Number(/alice/i.test(a.name)) || voiceQuality(b)-voiceQuality(a) || a.name.localeCompare(b.name));
  const preferred = preferredVoice(list);
  $('#voice').innerHTML = `<option value="">Voix du navigateur · automatique${preferred ? ' · ' + esc(voiceLabel(preferred)) : ' · aucune voix italienne'}</option>` + list.map(v => `<option value="${esc(v.voiceURI)}">${esc(voiceLabel(v))}</option>`).join('');
  $('#voice').value = settings.voice;
  if (settings.voice && !list.some(v => v.voiceURI === settings.voice)) $('#voice').value = '';
  const count = $('#set-voice-count'); if (count) count.textContent = list.length ? `${list.length} voix italienne${list.length > 1 ? 's' : ''} sur cet appareil. « Automatique » choisit la meilleure.` : 'Aucune voix italienne sur cet appareil : ajoutez-en une dans les réglages du système.';
}
function italian(text, spoken = text) {
  return `<button type="button" class="italian-audio" lang="it" data-say="${esc(spoken)}" aria-label="Écouter : ${esc(text)}" title="Écouter en italien">${esc(text)}</button>`;
}
// Italien masqué (œil général) : chaque texte italien devient « Voir l’italien » ; un clic le révèle, le suivant l’écoute.
function applyItalian(){document.body.classList.toggle('hide-italian',settings.italian===false);if(settings.italian!==false)document.querySelectorAll('.italian-audio.it-shown').forEach(b=>b.classList.remove('it-shown'));}
document.addEventListener('click',e=>{const b=e.target.closest('.italian-audio');if(!b||!document.body.classList.contains('hide-italian')||b.classList.contains('it-shown'))return;e.preventDefault();e.stopImmediatePropagation();b.classList.add('it-shown');},true);
function favoriteButton(id){return `<button class="fav" data-fav="${esc(id)}" aria-pressed="${favorites.has(id)}" aria-label="${favorites.has(id)?'Retirer des favoris':'Ajouter aux favoris'}">${favorites.has(id)?'★':'☆'}</button>`;}
function french(text){return settings.translation?`<p class="fr" lang="fr">${esc(text)}</p>`:`<details class="translation"><summary>Voir la traduction</summary><p class="fr" lang="fr">${esc(text)}</p></details>`;}
function sourceLink(r){return r.lesson?`<a class="result-link" href="#lecons/${esc(r.lesson)}${r.source?.match(/S\d+/)?.[0]?'/'+r.source.match(/S\d+/)[0]:''}">${esc(r.source)}</a>`:esc(r.source);}
function card(r){if(r.type==='expressions')return ExpressionView.card(r,{preview:true});if(r.type==='grammaire')return GrammarView.card(r);return `<article class="card" id="${esc(r.id)}"><div class="cardtop"><div><span class="meta">${esc(names[r.type])} · ${sourceLink(r)}${r.cat?' · '+esc(r.cat):''}</span><p class="italian">${italian(r.it, r.type==='expressions'?r.it.replace(/\s*\([^)]*\)/g,''):r.it)}</p></div>${favoriteButton(r.id)}</div>${french(r.fr)}${r.example?`<details><summary>Exemple en contexte</summary><p class="italian">${italian(r.example.it)}</p>${french(r.example.fr)}<button class="speak" data-say="${esc(r.example.it)}">Écouter l’exemple</button></details>`:''}${r.note?`<details><summary>À comprendre</summary><div class="note">${esc(r.note)}</div></details>`:''}<div class="actions"><button class="speak" data-say="${esc(r.it)}">▷ Écouter</button><button data-action="stop">Arrêter</button></div></article>`;}
// En-tête des rubriques (3 décembre 2026, demande de CilMac) : le titre seul et un petit « i » qui ouvre la fiche
// de la rubrique (info.js) ; les pages intérieures (fiche de grammaire, chapitre du Guide) gardent surtitre et description.
function intro(title,sub,eyebrow='Mon carnet italien',isItalian=false,help=''){if(help)return `<div class="intro intro-compact"><h1>${isItalian?italian(title):esc(title)}</h1><button type="button" class="intro-help" data-rubric-help="${help}" aria-haspopup="dialog" aria-label="${esc(title)} : ce qu’on y fait" title="Ce qu’on fait ici">i</button></div>`;return `<div class="intro"><div>${eyebrow?`<p class="eyebrow">${esc(eyebrow)}</p>`:''}<h1>${isItalian?italian(title):esc(title)}</h1><p>${esc(sub)}</p></div></div>`;}
function toolbar(placeholder,extra=''){return `<div class="toolbar"><input type="search" id="query" aria-label="${esc(placeholder)}" placeholder="${esc(placeholder)}" value="${esc(search)}">${extra}</div>`;}
function pagination(count,size=30){const pages=Math.max(1,Math.ceil(count/size));page=Math.min(page,pages);return pages>1?`<div class="pagination"><button data-page="${page-1}" ${page===1?'disabled':''}>Précédent</button><span>Page ${page} sur ${pages}</span><button data-page="${page+1}" ${page===pages?'disabled':''}>Suivant</button></div>`:'';}
function empty(message){return `<div class="empty"><p>${esc(message)}</p></div>`;}
function filtered(items){const q=norm(search.trim());const rank=r=>norm(r.it)===q||norm(r.fr)===q?0:norm(r.it).startsWith(q)?1:norm(r.it).includes(q)||norm(r.fr).includes(q)?2:3;return items.filter(r=>(!q||r.key.includes(q))&&(!category||r.cat===category)&&(!favoritesOnly||favorites.has(r.id))).sort((a,b)=>q?rank(a)-rank(b):0);}
function listBody(items){const pager=pagination(items.length);return `<p class="meta" role="status">${items.length.toLocaleString('fr-FR')} résultat${items.length>1?'s':''}</p>`+(items.length?items.slice((page-1)*30,page*30).map(card).join(''):empty('Aucun résultat. Essaie un autre mot ou retire les filtres.'))+pager;}
function renderLessons(){return LessonView.render();}
function lessonResults(){const q=norm(search);const found=lessons.filter(l=>!q||l.key.includes(q));return `<p class="meta" role="status">${found.length} leçons</p><div class="grid">`+found.map(l=>`<article class="lesson"><span class="number">LEÇON ${l.id.slice(1).padStart(2,'0')}</span><h2>${italian(l.title)}</h2>${settings.translation?`<p>${esc(l.fr)}</p>`:''}<p class="meta" style="margin-top:15px">${l.rows.length} phrases · <a class="result-link" href="#lecons/${l.id}">Ouvrir la leçon</a></p></article>`).join('')+'</div>'+(found.length?'':empty('Aucune leçon ne correspond à cette recherche.'));}
function renderCorpus(tab){if(tab==='expressions')return ExpressionView.render();if(tab==='dictionnaire')return DictionaryView.render();const items=tab==='dictionnaire'?LessonView.dictionaryRows(records.filter(r=>r.type===tab)):records.filter(r=>r.type===tab);const cats=[...new Set(items.map(r=>r.cat).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));return (tab==='dictionnaire'?LessonView.returnLink():'')+intro(names[tab],tab==='dictionnaire'?'Des mots, leurs sens et leurs exemples dans la méthode.':'Des expressions pour parler, avec leur contexte et leurs nuances.','La méthode')+toolbar('Rechercher en italien ou en français…',`${cats.length?`<select id="category" aria-label="Catégorie grammaticale"><option value="">Toutes les catégories</option>${cats.map(c=>`<option ${category===c?'selected':''}>${esc(c)}</option>`).join('')}</select>`:''}<label><input type="checkbox" id="favorites-only" ${favoritesOnly?'checked':''}> Favoris</label>`)+`<div id="results">${listBody(filtered(items))}</div>`;}
// Mixed source text stays verbatim. Only structurally identified Italian is voiced.
function mixedCell(text) {
  const comma = text.indexOf(',');
  return comma > 0 ? italian(text.slice(0, comma)) + esc(text.slice(comma)) : esc(text);
}
function guideBlock(b, chapterIndex, blockIndex) {
  if (b.type === 'titre') return '';
  if (b.type === 'sous_titre') return `<h4 class="guide-french">${esc(b.texte)}</h4>`;
  if (b.type === 'dialogue') return `<ul>${b.repliques.map(row=>`<li><p>${italian(row.italien)}</p><p class="guide-french" lang="fr">${esc(row.francais)}</p></li>`).join('')}</ul>`;
  if (b.type === 'expression') return `<p>${italian(b.italien)}</p>${b.francais!==null?`<p class="guide-french" lang="fr">${esc(b.francais)}</p>`:''}`;
  if (b.type === 'traduction') return `<p class="guide-french" lang="fr">${esc(b.francais)}</p>`;
  if (b.type === 'exercice') return `<ul>${b.elements.map(row=>`<li>${row.italien?italian(row.italien):`<span class="guide-french" lang="fr">${esc(row.francais)}</span>`}</li>`).join('')}</ul>`;
  // Lexique « mot, sens » du guide : italien à gauche (écoute), français à droite, sans transcription.
  if (b.type === 'glossaire') return `<div class="table-wrap" tabindex="0" role="region" aria-label="Lexique du guide"><table class="guide-glossary"><thead><tr><th>Italien</th><th class="guide-french">Français</th></tr></thead><tbody>${b.lignes.map(row=>`<tr><td>${italian(row.italien)}</td><td class="guide-french" lang="fr">${esc(row.francais)}</td></tr>`).join('')}</tbody></table></div>`;
  if (b.type === 'liste') return `<ul>${b.elements.map(text=>`<li>${esc(text)}</li>`).join('')}</ul>`;
  if (b.type === 'tableau') {
    if (b.format === 'bilingue') return `<div class="table-wrap" tabindex="0" role="region" aria-label="Tableau du guide"><table><thead><tr><th class="guide-french">${esc(b.libelle_francais)}</th><th>Italien</th></tr></thead><tbody>${b.lignes.map(row=>`<tr><td class="guide-french">${esc(row.francais)}</td><td>${italian(row.italien)}</td></tr>`).join('')}</tbody></table></div>`;
    return `<div class="table-wrap" tabindex="0" role="region" aria-label="Tableau du guide"><table><tbody>${b.lignes.map((row,ri)=>`<tr>${row.map((text,ci)=>{
      let content=esc(text);
      if (chapterIndex===41&&row.length===2&&ci===0) content=italian(text);
      else if(chapterIndex>=8&&chapterIndex<=28){
        if(chapterIndex===17&&blockIndex===9&&ri>0&&ci<3)content=italian(text);
        else if(!(ri===0&&/singulier|pluriel|conj\./.test(row.join(' '))))content=mixedCell(text);
      }
      return `<td>${content}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  return `<p>${esc(b.texte)}</p>`;
}
function renderGuide(id){return GuideView.render(id);}
function guideResults(onlyFavorites=false){const q=norm(search.trim());return data.guide.chapitres.map((c,i)=>({c,i})).filter(({c})=>!c.masque).filter(({c,i})=>onlyFavorites?favorites.has('guide-'+i)&&(!q||norm(JSON.stringify(c)).includes(q)):q&&norm(JSON.stringify(c)).includes(q)).map(({c,i})=>`<article class="card"><div class="cardtop"><div><span class="meta">Guide indépendant · ${esc(c.partie||'Découvrir')}</span><h2><a class="result-link" href="#guide/${i}">${esc(c.titre)}</a></h2></div>${favoriteButton('guide-'+i)}</div><p>Ouvrir le chapitre${onlyFavorites?'':' contenant ta recherche'}.</p></article>`).join('');}
function combinedResults(tab){const isFav=tab==='favoris';if(!isFav&&!search.trim())return empty('Tape un mot ou une expression pour chercher dans les quatre corpus.');const items=filtered(records.filter(r=>!isFav||favorites.has(r.id)));const guide=guideResults(isFav)+(isFav?GuideView.favoriteResults(search):'');if(isFav&&!items.length&&!guide)return empty('Ton carnet de favoris est encore vide. Utilise l’étoile d’une phrase, d’un mot, d’une expression ou d’un chapitre.');return listBody(items)+(guide?'<h2 style="margin-top:30px">Dans le Guide</h2>'+guide:'');}
function updateResults(){const tab=route().tab;if(tab==='expressions'){ExpressionView.refresh();return;}if(tab==='dictionnaire'){DictionaryView.refresh();return;}const el=$('#results');if(!el)return;el.innerHTML=tab==='lecons'?lessonResults():['dictionnaire','expressions'].includes(tab)?listBody(filtered(tab==='dictionnaire'?LessonView.dictionaryRows(records.filter(r=>r.type===tab)):records.filter(r=>r.type===tab))):combinedResults(tab);}
// Filtres repliables sur téléphone (3 décembre 2026, demande de CilMac) : sous 700 px, les filtres du Dictionnaire et
// des Expressions se rangent derrière « Filtres », avec le nombre de filtres actifs ; la recherche reste visible.
// Au-delà, rien ne change. L'état ouvert ou fermé est gardé pendant la visite.
const FOLD_OPEN=new Set();
function filterFold(key,inner){
  if(typeof matchMedia!=='function'||!matchMedia('(max-width:700px)').matches)return inner;
  return `<details class="filters-fold" data-fold="${key}" ${FOLD_OPEN.has(key)?'open':''}><summary>Filtres <span class="filters-count" hidden></span></summary><div class="filters-body">${inner}</div></details>`;
}
function updateFolds(){document.querySelectorAll('.filters-fold').forEach(d=>{const n=[...d.querySelectorAll('.filters-body select')].filter(s=>s.value!=='').length+d.querySelectorAll('.filters-body input[type=checkbox]:checked').length;const c=d.querySelector('.filters-count');c.textContent=n;c.hidden=!n;});}
if(typeof document!=='undefined'){
  document.addEventListener('toggle',e=>{const d=e.target;if(!d.classList?.contains('filters-fold'))return;d.open?FOLD_OPEN.add(d.dataset.fold):FOLD_OPEN.delete(d.dataset.fold);},true);
  document.addEventListener('change',()=>setTimeout(updateFolds,0));
}
// Une ligne d'explication par rubrique, affichée seulement dans le panneau « Rubriques » du petit écran (3 décembre 2026).
const NAV_DESC={lecons:'Dialogues, notes et exercices des 100 leçons',dictionnaire:'Les mots des leçons, avec leurs exemples',grammaire:'Fiches : synthèse, exemples, exercices',atelier:'S’entraîner : traduire, mots, écouter, grammaire',guide:'Situations, tableaux, vocabulaire, lexique',expressions:'Tournures à comprendre et à réutiliser'};
function render(){if(!ready)return;stop();applyItalian();const {tab,id}=route();document.body.classList.toggle('lessons-page',tab==='lecons');document.body.classList.toggle('dictionary-page',tab==='dictionnaire');document.body.classList.toggle('expressions-page',tab==='expressions');document.documentElement.style.setProperty('--italian-size',(settings.italianSize||24)+'px');$('#nav').innerHTML=`<div class="navgroup"><div class="navlinks">${['lecons','dictionnaire','grammaire','atelier'].map(t=>`<a href="#${t}" ${t===tab?'aria-current="page"':''}>${names[t]}${t==='lecons'?'<span class="count">100</span>':t==='dictionnaire'?'<span class="count">2 732</span>':t==='grammaire'?`<span class="count">${GrammarView.count}</span>`:''}<span class="nav-desc">${NAV_DESC[t]}</span></a>`).join('')}</div><div class="caption">Méthode</div></div><div class="navgroup guide"><div class="navlinks"><a href="#guide" ${tab==='guide'?'aria-current="page"':''}>Guide de conversation<span class="nav-desc">${NAV_DESC.guide}</span></a></div><div class="caption">Guide indépendant</div></div><div class="navgroup expressions"><div class="navlinks"><a href="#expressions" ${tab==='expressions'?'aria-current="page"':''}>Expressions <span class="count">${(data.expressions||[]).length+(data.quotidien?.entries?.length||0)+(data.familier?.entries?.length||0)}</span><span class="nav-desc">${NAV_DESC.expressions}</span></a></div><div class="caption">Méthode, quotidien, familières</div></div>`;let html='';if(tab==='lecons')html=renderLessons(id);else if(['dictionnaire','expressions'].includes(tab))html=renderCorpus(tab);else if(tab==='guide')html=renderGuide(id);else if(tab==='grammaire')html=GrammarView.render(id);else if(['favoris','recherche'].includes(tab))html=intro(names[tab],tab==='favoris'?'Tes mots et phrases à retrouver, à relire, à écouter.':'Rechercher dans les leçons, le dictionnaire, les expressions et le guide.','Mon carnet italien',false,tab)+toolbar('Un mot ou une expression…')+`<div id="results">${combinedResults(tab)}</div>`;else if(tab==='atelier')html=AtelierView.render(id);$('#main').innerHTML=html;if(typeof ContextNavigation!=='undefined')ContextNavigation.sync();$('#rubric-select').value=tab;document.title=`${names[tab]} — Italiano`;requestAnimationFrame(()=>{updateFolds();if(typeof ContextNavigation!=='undefined')ContextNavigation.sync();LessonView.afterRender();DictionaryView.afterRender();GuideView.afterRender();ExpressionView.afterRender();GrammarView.afterRender();AtelierView.afterRender();});}
window.renderLessonRefresh=render;
/* Guide independently indexed from the unchanged extraction. */
const GuideView = (() => {
  const state={view:'chapitres',query:'',category:'all',section:'all',direction:'fr-it',letter:'all',page:1};
  const labels={chapitres:['Chapitres','Les chapitres du Guide','Parcourir le Guide dans l’ordre de ses rubriques.'],themes:['Situations et thèmes','Le Guide par situation et par thème','Choisis une situation pour retrouver ses passages utiles.'],vocabulaire:['Vocabulaire','Le vocabulaire par catégorie','Parcourir les mots et expressions regroupés par sujet.'],tableaux:['Tableaux','Les tableaux du Guide','Consulter les tableaux de conversation, de vocabulaire et de grammaire.'],lexique:['Lexique A–Z','Le lexique français ↔ italien','Retrouver un mot ou une expression par ordre alphabétique.']};
  let source,tables=[],entries=[],blocks=[];
  const anchor=(ci,bi)=>`guide-${ci}-b${bi}`;
  const part=c=>c.partie||'Introduction';
  const bilingual=row=>[row.italien,row.francais].filter(Boolean).join(' · ');
  const plain=b=>b.texte||bilingual(b)||b.repliques?.map(bilingual).join(' · ')||b.elements?.map(r=>typeof r==='string'?r:bilingual(r)).join(' · ')||b.lignes?.map(r=>Array.isArray(r)?r.join(' · '):bilingual(r)).join(' · ')||'';
  const link=(ci,bi)=>`#guide/${ci}${bi===undefined?'':'/'+anchor(ci,bi)}`;
  const key=x=>norm(x).replace(/\s+/g,' ').trim();
  function build(){
    if(source===data.guide)return;
    source=data.guide;tables=[];entries=[];blocks=[];
    source.chapitres.forEach((c,ci)=>{
      if(c.masque)return;
      let section=c.titre;
      const lessonTitle=c.contenu.find(b=>b.type==='sous_titre')?.texte;
      c.contenu.forEach(b=>{
      const bi=b.source_index;
        if(b.type==='titre_section')section=b.texte||b.italien;
        const row={ci,bi,section,chapter:c.titre,part:part(c),text:plain(b),block:b,title:b.titre_tableau||section,path:[part(c),c.titre,...(lessonTitle?[lessonTitle]:[]),...(section!==c.titre?[section]:[])]};
        row.key=key([row.text,row.title,c.titre,lessonTitle,section,row.part].join(' '));
        if(!['titre','titre_section','sous_titre'].includes(b.type))blocks.push(row);
        if(b.type==='tableau'){
          row.category=ci>=8&&ci<=28?'grammar':ci===30||ci===32?'numbers':ci>=33?'conversation':'other';tables.push(row);
          if(b.format==='bilingue')for(const entry of b.lignes)entries.push({...row,id:entry.id,fr:entry.francais,it:entry.italien});
        }
        if(b.type==='glossaire')for(const entry of b.lignes)entries.push({...row,id:entry.id,fr:entry.francais,it:entry.italien});
        if(b.type==='expression'&&b.id)entries.push({...row,id:b.id,fr:b.francais,it:b.italien});
      });
    });
    entries.forEach(e=>e.key=key([e.fr,e.it,e.chapter,e.section].join(' ')));
  }
  const options=(items,value)=>items.map(([id,label])=>`<option value="${esc(id)}" ${String(id)===String(value)?'selected':''}>${esc(label)}</option>`).join('');
  function home(){
    const descriptions={Introduction:'Le guide, le pays et la langue.',Initiation:'21 mini-leçons, dans un parcours indépendant de la méthode.',Conversation:'Les situations du quotidien et du voyage.','Les indispensables':'Nombres, prononciation, repères et expressions utiles.'};
    return ['Introduction','Initiation','Conversation','Les indispensables'].map(group=>`<details class="guide-part" open><summary>${esc(group)}</summary><p class="muted">${descriptions[group]}</p><div class="guide-chapters">${source.chapitres.map((c,i)=>!c.masque&&part(c)===group?`<a href="${link(i)}">${esc(c.titre)} <span aria-hidden="true">→</span></a>`:'').join('')}</div></details>`).join('');
  }
  function vocabularySections(){return [...new Set(entries.filter(e=>String(e.ci)===state.category).map(e=>e.section))];}
  function controls(){
    const sections=vocabularySections();
    const [label,title,description]=labels[state.view],words=['vocabulaire','lexique'].includes(state.view);
    const categories=state.view==='tableaux'?[['all','Tous les tableaux'],['grammar','Notes de grammaire'],['numbers','Nombres et temps'],['conversation','Conversation et vocabulaire'],['other','Autres repères']]:[['all','Toutes les catégories'],...[...new Set(entries.map(e=>e.ci))].map(ci=>[ci,source.chapitres[ci].titre])];
    return `<div class="guide-view-buttons" role="group" aria-label="Explorer le guide">${Object.entries(labels).map(([view,meta])=>`<button type="button" data-guide-view="${view}" data-family="${['vocabulaire','lexique'].includes(view)?'words':'browse'}" aria-pressed="${state.view===view}">${meta[0]}</button>`).join('')}</div><section id="guide-active-tools" data-family="${words?'words':'browse'}" aria-labelledby="guide-active-title"><div class="guide-controls-heading"><div><h2 id="guide-active-title">${title}</h2><p class="muted">${description}</p></div>${words||state.view==='tableaux'?`<label>Catégorie<select id="guide-category">${options(categories,state.category)}</select></label>${state.view==='vocabulaire'&&state.category!=='all'&&sections.length>1?`<label>Sous-catégorie<select id="guide-section-filter">${options([['all','Toutes les sous-catégories'],...sections.map(section=>[section,section])],state.section)}</select></label>`:''}`:''}</div><div class="toolbar"><label for="guide-search">Chercher dans ${state.view==='chapitres'?'tout le Guide':label.toLowerCase()}</label><input id="guide-search" type="search" value="${esc(state.query)}" placeholder="Addition, gare, réservation…"><button id="guide-clear" type="button">Effacer</button></div>${state.view==='lexique'?`<label>Sens du lexique <select id="guide-direction">${options([['fr-it','Français → Italien'],['it-fr','Italien → Français']],state.direction)}</select></label><div class="guide-alphabet" role="group" aria-label="Filtrer par initiale">${['all',...'ABCDEFGHIJKLMNOPQRSTUVWXYZ','#'].map(l=>`<button data-guide-letter="${l}" aria-pressed="${l===state.letter}">${l==='all'?'Toutes':l}</button>`).join('')}</div>`:''}</section>`;
  }
  function displayControls(){return '';}
  const passageId=r=>`guide-passage-${r.ci}-${r.bi}`;
  function block(b,ci,bi){return guideBlock(b,ci,bi);}
  function reader(ci){
    const c=source.chapitres[ci];let html='',sectionOpen=false;
    c.contenu.forEach(b=>{
      const bi=b.source_index;
      if(b.type==='titre')return;
      if(b.type==='titre_section'){
        if(sectionOpen)html+='</div></details>';
        const dialogue=b.role==='dialogue';
        html+=`<details class="guide-section" id="${anchor(ci,bi)}"><summary>${esc(dialogue?'Dialogue':b.texte)}</summary><div class="guide-section-body">${dialogue?`<h2>${italian(b.italien)}</h2>`:''}`;sectionOpen=true;
      }else html+=`<div id="${anchor(ci,bi)}">${b.type==='sous_titre'?'':favoriteButton(`guide-passage-${ci}-${bi}`)}${block(b,ci,bi)}</div>`;
    });
    if(sectionOpen)html+='</div></details>';
    const siblings=source.chapitres.map((ch,i)=>({ch,i})).filter(({ch})=>!ch.masque&&part(ch)===part(c)),pos=siblings.findIndex(x=>x.i===ci);
    return `<div class="guide-breadcrumb"><a class="return-pill rp-guide" data-page-return href="#guide"><span class="rp-arrow" aria-hidden="true">←</span>Retour ${({chapitres:'au sommaire',themes:'aux situations et thèmes',vocabulaire:'au vocabulaire',tableaux:'aux tableaux',lexique:'au lexique'})[state.view]}</a></div><div class="intro guide-chapter-head"><h1>${esc(c.titre)}</h1><span class="guide-part-pill">${esc(part(c))}</span></div><div class="guide-chapter-actions">${favoriteButton('guide-'+ci)}<span>Conserver ce chapitre</span></div>${displayControls()}<div class="guide-reader">${html}</div><nav class="guide-next" aria-label="Chapitres du guide">${pos>0?`<a href="${link(siblings[pos-1].i)}">← ${esc(siblings[pos-1].ch.titre)}</a>`:''}${pos<siblings.length-1?`<a href="${link(siblings[pos+1].i)}">${esc(siblings[pos+1].ch.titre)} →</a>`:''}</nav>`;
  }
  function entry(e){
    const fr=`<p class="guide-french" lang="fr">${esc(e.fr)}</p>`,it=`<div>${italian(e.it)}</div>`;
    return `<article class="guide-word">${state.view==='lexique'&&state.direction==='it-fr'?it+fr:fr+it}<div class="guide-word-source">${favoriteButton(e.id)}<small>${esc(e.chapter)} · ${esc(e.section)}</small><a href="${link(e.ci,e.bi)}">Voir dans le guide →</a></div></article>`;
  }
  const matches=row=>state.query.trim().split(/\s+/).every(t=>row.key.includes(key(t)));
  function tablePreview(row){
    const lines=row.block.lignes.map(r=>Array.isArray(r)?r.join(' · '):r.francais+' — '+r.italien);
    const terms=key(state.query).split(/\s+/).filter(Boolean);
    const matched=terms.length?lines.filter(line=>terms.some(t=>key(line).includes(t))):[];
    const sample=(matched.length?matched:lines).slice(0,3).join(' ; ');
    return sample.length>180?sample.slice(0,177)+'…':sample;
  }
  function results(){
    if(state.view==='chapitres'&&!state.query.trim())return home();
    if(state.view==='themes'){
      const groups=GuideThemes.map(theme=>({theme,rows:blocks.filter(r=>guideThemeMatches(theme,r)).filter(r=>state.query.trim().split(/\s+/).every(t=>r.key.includes(key(t))||key(theme.title).includes(key(t))))})).filter(g=>g.rows.length);
      return `<p class="muted" role="status">${groups.length} situations et thèmes</p>${groups.map(({theme,rows})=>`<details class="guide-vocab-group" ${state.query.trim()?'open':''}><summary><strong>${esc(theme.title)}</strong><span class="guide-vocab-count">${rows.length}</span></summary><div class="guide-theme-results">${rows.map(r=>`<article class="guide-theme-entry">${favoriteButton(passageId(r))}<a href="${link(r.ci,r.bi)}"><strong>${esc(r.block.type==='tableau'?r.title:r.text.slice(0,110))}</strong><small>${esc(r.path.join(' → '))}</small></a></article>`).join('')}</div></details>`).join('')||'<p class="empty">Aucun passage trouvé.</p>'}`;
    }
    const words=['vocabulaire','lexique'].includes(state.view);
    let rows=(words?entries:state.view==='tableaux'?tables:blocks).filter(r=>state.view==='lexique'?state.query.trim().split(/\s+/).every(t=>key(r[state.direction==='it-fr'?'it':'fr']).includes(key(t))):matches(r)).filter(r=>state.category==='all'||(state.view==='tableaux'?r.category===state.category:String(r.ci)===state.category));
    if(state.view==='vocabulaire'){
      rows=rows.filter(r=>state.section==='all'||r.section===state.section);
      const groups=new Map();
      for(const row of rows){if(!groups.has(row.ci))groups.set(row.ci,[]);groups.get(row.ci).push(row);}
      const content=state.category==='all'?[...groups].map(([ci,list])=>`<details class="guide-vocab-group" ${state.query.trim()?'open':''}><summary><strong>${esc(source.chapitres[ci].titre)}</strong><span class="guide-vocab-count">${list.length}</span></summary><div class="guide-words">${list.map(entry).join('')}</div></details>`).join(''):`<div class="guide-words">${rows.map(entry).join('')}</div>`;
      return `<p class="muted" role="status">${rows.length.toLocaleString('fr-FR')} entrées · mots et expressions</p>${rows.length?content:'<p class="empty">Aucun mot trouvé. Changez la recherche ou la catégorie.</p>'}`;
    }
    if(state.view==='lexique'){
      const field=state.direction==='it-fr'?'it':'fr',initial=r=>key(r[field]).replace(/^[^a-z0-9]+/,'')[0]?.toUpperCase()||'#';
      rows=rows.filter(r=>state.letter==='all'||(state.letter==='#'?!/^[A-Z]$/.test(initial(r)):initial(r)===state.letter)).sort((a,b)=>a[field].localeCompare(b[field],state.direction==='it-fr'?'it':'fr',{sensitivity:'base'}));
    }
    const total=rows.length,limit=['tableaux','lexique'].includes(state.view)?Math.max(total,1):40,pages=Math.max(1,Math.ceil(total/limit));state.page=Math.min(state.page,pages);rows=rows.slice((state.page-1)*limit,state.page*limit);let previous='';
    const renderRow=r=>{
      if(words){const heading=state.view==='vocabulaire'&&previous!==r.chapter?`<h3 class="guide-result-heading">${esc(r.chapter)}</h3>`:'';previous=r.chapter;return heading+entry(r);}
      if(state.view==='tableaux')return `<details class="guide-table-result"><summary><span class="guide-table-badge">Tableau</span> <strong>${esc(r.title)}</strong><small>${esc(r.path.join(' → '))}</small><span class="guide-table-preview">${r.block.lignes.length} ligne${r.block.lignes.length>1?'s':''} · ouvrir pour consulter</span><span class="guide-table-sample">${esc(tablePreview(r))}</span></summary>${favoriteButton(passageId(r))}${block(r.block,r.ci,r.bi)}<p><a href="${link(r.ci,r.bi)}">Voir dans le chapitre →</a></p></details>`;
      return `<article class="guide-search-result">${favoriteButton(passageId(r))}<a href="${link(r.ci,r.bi)}"><small>${esc(r.part)} → ${esc(r.chapter)} → ${esc(r.section)}</small><span>${esc(r.text.length>260?r.text.slice(0,260)+'…':r.text)}</span></a></article>`;
    };
    let html;
    if(state.view==='tableaux'&&state.category==='conversation'){const groups=new Map();for(const r of rows){if(!groups.has(r.ci))groups.set(r.ci,[]);groups.get(r.ci).push(r);}html=[...groups].map(([ci,list])=>`<details class="guide-vocab-group" ${state.query.trim()?'open':''}><summary><strong>${esc(source.chapitres[ci].titre)}</strong><span class="guide-vocab-count">${list.length} tableau${list.length>1?'x':''}</span></summary><div class="guide-search-list">${list.map(renderRow).join('')}</div></details>`).join('');}else html=rows.map(renderRow).join('');
    return `<p class="muted" role="status">${total.toLocaleString('fr-FR')} ${words?'entrées':state.view==='tableaux'?'tableaux':'résultats'}</p>${html?`<div class="${words?'guide-words':'guide-search-list'}">${html}</div>`:'<p class="empty">Aucun résultat. Essaie un autre mot ou retire les filtres.</p>'}${pages>1?`<div class="pagination"><button data-guide-page="${state.page-1}" ${state.page===1?'disabled':''}>Précédent</button><span>Page ${state.page} sur ${pages}</span><button data-guide-page="${state.page+1}" ${state.page===pages?'disabled':''}>Suivant</button></div>`:''}`;
  }
  function render(id){
    build();const selected=id!==undefined&&/^\d+$/.test(id)&&source.chapitres[Number(id)]&&!source.chapitres[Number(id)].masque;
    return `<div class="guide-module">${selected?reader(Number(id)):intro('Guide de conversation','Un accès par situation, indépendant des leçons et de l’atelier.','Consulter · Écouter · Parler',false,'guide')+controls()+displayControls()+`<div id="guide-results">${results()}</div>`}<details class="guide-about"><summary>À propos du guide et des lectures</summary><p>Le Guide utilise des données structurées, avec italien et français séparés. Les transcriptions auxiliaires ont été retirées. Clique sur les textes italiens verts pour les écouter.</p><p>Le réglage Français masque les traductions identifiées séparément. Les explications grammaticales restent visibles.</p><p>Les formulations italiennes et françaises sont conservées, sans validation linguistique exhaustive. Les informations pratiques et historiques peuvent ne plus être à jour.</p></details></div>`;
  }
  function display(){
    if(state.view==='lexique'){const field=state.direction==='it-fr'?'it':'fr';const initials=new Set(entries.filter(r=>(state.category==='all'||String(r.ci)===state.category)&&state.query.trim().split(/\s+/).every(t=>key(r[field]).includes(key(t)))).map(r=>{const first=key(r[field]).replace(/^[^a-z0-9]+/,'')[0]?.toUpperCase();return /^[A-Z]$/.test(first)?first:'#';}));document.querySelectorAll('[data-guide-letter]').forEach(b=>{b.disabled=b.dataset.guideLetter!=='all'&&!initials.has(b.dataset.guideLetter)&&state.letter!==b.dataset.guideLetter;});}
    const el=document.querySelector('.guide-module');if(el){el.classList.toggle('hide-guide-french',!settings.translation);}}
  function refresh(full=false){if(full){document.querySelector('#main').innerHTML=render();afterRender();}else{document.querySelector('#guide-results').innerHTML=results();display();}}
  function afterRender(){
    if(route().tab!=='guide')return;display();const target=document.getElementById(route().detail);
    if(target&&document.querySelector('.guide-module')?.contains(target)){for(let p=target;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;target.classList.add('guide-match');target.scrollIntoView({block:'center'});}
  }
  document.addEventListener('click',e=>{
    if(route().tab!=='guide')return;
    const view=e.target.closest('[data-guide-view]'),letter=e.target.closest('[data-guide-letter]'),page=e.target.closest('[data-guide-page]');
    if(view){state.view=view.dataset.guideView;state.category=state.section=state.letter='all';state.page=1;refresh(true);}
    if(letter){state.letter=letter.dataset.guideLetter;state.page=1;refresh(true);document.querySelector(`[data-guide-letter="${state.letter}"]`)?.focus();}
    if(page){state.page=Number(page.dataset.guidePage);refresh();document.querySelector('#guide-results').scrollIntoView({block:'start'});}
    if(e.target.closest('#guide-clear')){state.query='';state.letter='all';state.page=1;refresh(true);document.querySelector('#guide-search').focus();}
  });
  document.addEventListener('input',e=>{if(e.target.id==='guide-search'){state.query=e.target.value;state.page=1;state.letter='all';refresh();document.querySelectorAll('[data-guide-letter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.guideLetter==='all')));}});
  document.addEventListener('change',e=>{
    if(e.target.id==='guide-category'){state.category=e.target.value;state.section='all';state.page=1;refresh(true);}
    if(e.target.id==='guide-section-filter'){state.section=e.target.value;refresh();}
    if(e.target.id==='guide-direction'){state.direction=e.target.value;state.letter='all';state.page=1;refresh(true);}
    if(e.target.id==='guide-french'){settings.translation=e.target.checked;save();display();}
  });
  function favoriteResults(query){build();return blocks.filter(r=>favorites.has(passageId(r))&&r.key.includes(key(query))).map(r=>`<article class="guide-search-result">${favoriteButton(passageId(r))}<a href="${link(r.ci,r.bi)}">${esc(r.title)} — ${esc(r.chapter)}</a>${block(r.block,r.ci,r.bi)}</article>`).join('')+entries.filter(e=>favorites.has(e.id)&&e.key.includes(key(query))).map(entry).join('');}
  return {captureState:()=>({...state}),restoreState:s=>Object.assign(state,s),render,afterRender,favoriteResults,build,get blocks(){build();return blocks;},renderBlock:block,passageId,get entries(){build();return entries;},get tables(){build();return tables;}};
})();

async function init(){try{const files={phrases:'methode_italien_phrases.json?v=2ff963ea',dictionnaire:'methode_italien_dico.json?v=89f548e4',expressions:'methode_italien_expressions.json?v=6023e3ec',guide:'guide_conversation_italien_nettoye.json?v=a30fb6ae',grammaire:'grammaireLeconsIt.json?v=2ff9e53c'};await Promise.all(Object.entries(files).map(async([key,url])=>{const r=await fetch(url);if(!r.ok)throw Error(url);data[key]=await r.json();}));try{const r=await fetch('expressions_familieres_it.json?v=dedb67a7');if(!r.ok)throw Error();data.familier=await r.json();}catch{data.familier=null;}try{const r=await fetch('expressions_quotidien_it.json?v=b7df86a5');if(!r.ok)throw Error();data.quotidien=await r.json();}catch{data.quotidien=null;}records=[];const map=new Map();for(const p of data.phrases){const id=p['Leçon'];if(!map.has(id))map.set(id,{id,title:id,fr:'',rows:[]});const l=map.get(id);if(p.Ligne==='S00'){l.title=p.Italien;l.fr=p['Français'];records.push({id:`phrase-${id}-S00`,type:'lecons',it:p.Italien,fr:p['Français'],note:p.Note_pedagogique,lesson:id,source:`Leçon ${id.slice(1)} · S00`});continue;}const r={id:`phrase-${id}-${p.Ligne}`,type:'lecons',it:p.Italien,fr:p['Français'],note:p.Note_pedagogique,lesson:id,source:`Leçon ${id.slice(1)} · ${p.Ligne}`};records.push(r);l.rows.push(r);}lessons=[...map.values()].sort((a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1)));for(const type of ['dictionnaire','expressions'])for(const x of data[type])records.push({id:x.id,type,it:x.mot||x.expression,fr:x.fr,note:x.note,example:x.exemple,cat:x.categorie_grammaticale,gender:x.genre,source:x.source,lesson:x.source?.match(/\bN0*(\d+)/)?.[1]?`N${Number(x.source.match(/\bN0*(\d+)/)[1])}`:null});records.push(...ExpressionView.quotidienRecords(data.quotidien));records.push(...ExpressionView.familiarRecords(data.familier));GrammarView.load(data.grammaire);records.push(...GrammarView.records());for(const r of records)r.key=norm([r.it,r.fr,r.note,r.source,r.cat,r.example?.it,r.example?.fr].filter(Boolean).join(' '));for(const l of lessons)l.key=norm(`${l.id} ${l.title} ${l.fr} ${l.rows.map(r=>r.key).join(' ')}`);ready=true;render();}catch(e){$('#main').innerHTML=intro('Le carnet n’a pas pu s’ouvrir','Les fichiers de données doivent être servis avec la page.')+'<p>Utilise le serveur local indiqué dans le README, ou vérifie ta connexion si le site est en ligne.</p><button data-action="retry">Réessayer</button>';}}
document.addEventListener('click',e=>{const fav=e.target.closest('[data-fav]');if(fav){const id=fav.dataset.fav;favorites.has(id)?favorites.delete(id):favorites.add(id);save();document.querySelectorAll('[data-fav]').forEach(button=>{if(button.dataset.fav===id){button.setAttribute('aria-pressed',String(favorites.has(id)));button.setAttribute('aria-label',favorites.has(id)?'Retirer des favoris':'Ajouter aux favoris');button.textContent=favorites.has(id)?'★':'☆';}});if(route().tab==='favoris'||route().tab==='dictionnaire'||route().tab==='expressions'||favoritesOnly)updateResults();return;}const say=e.target.closest('[data-say]');if(say){e.preventDefault();speak(say.dataset.say);return;}const p=e.target.closest('[data-page]');if(p){page=Number(p.dataset.page);updateResults();$('#results')?.scrollIntoView({block:'start'});return;}const action=e.target.closest('[data-action]')?.dataset.action;if(action==='preview-voice'){if($('#set-try')?.getAttribute('aria-pressed')==='true')stop();else LessonAudio.play([{text:'Buongiorno! Sono felice di parlare italiano con te.'},{text:'Andiamo a prendere un caffè?'}]);}if(action==='selection'){const text=window.getSelection()?.toString().trim();if(text)speak(text);else notify('Sélectionne un passage italien dans le Guide, puis clique sur ce bouton.');}if(action==='stop')stop();if(action==='skip'){e.preventDefault();$('#main').focus();}if(action==='search'){location.hash='recherche';setTimeout(()=>$('#query')?.focus(),0);}if(action==='info')(window.InfoPanel?InfoPanel.open():$('#info').showModal());if(action==='display'){const pick=(name,v)=>document.querySelectorAll(`#settings input[name=${name}]`).forEach(r=>r.checked=Number(r.value)===Number(v));pick('rate',settings.rate??1);pick('gap',settings.gap??2000);pick('italianSize',settings.italianSize||24);voices();$('#settings').showModal();}if(action==='retry')init();});
document.addEventListener('input',e=>{if(e.target.id==='query'){search=e.target.value;page=1;updateResults();}});
document.addEventListener('change',e=>{const {value,checked}=e.target,id=e.target.type==='radio'&&e.target.closest('#settings')?e.target.name:e.target.id;if(id==='rubric-select')location.hash=value;if(id==='category'){category=value;page=1;updateResults();}if(id==='favorites-only'){favoritesOnly=checked;page=1;updateResults();}if(id==='lesson-select')location.hash=value==='plage'?'lecons/plage/'+(settings.lesson||'N1')+'-'+(settings.lesson||'N1'):'lecons/'+value;if(id==='chapter-select')location.hash='guide/'+value;if(['rate','voice','gap','italianSize'].includes(id)&&e.target.closest('#settings')){settings[id]=value;save();if(id==='italianSize')document.documentElement.style.setProperty('--italian-size',value+'px');else stop();}});
window.addEventListener('hashchange',()=>{if(window.ContextNavigation?.handle())return;search='';category='';favoritesOnly=false;page=1;render();window.scrollTo(0,0);$('#main').focus({preventScroll:true});$('#nav [aria-current]')?.scrollIntoView({block:'nearest',inline:'nearest'});});
window.addEventListener('pagehide',stop);window.speechSynthesis?.addEventListener('voiceschanged',voices);init();
