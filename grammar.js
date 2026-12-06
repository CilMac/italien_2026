'use strict';
/* Rubrique Grammaire, transposée de modele_japonais/grammaire-tableau.js :
   index par familles en accordéons, fiche (synthèse, exercices, pièges, exemples, ressources),
   navigation entre fiches, favoris et liens « Autour de la leçon ».
   Pas de lecture kana/romaji : l’italien vert se lit par la synthèse native. */
const GrammarView=(()=>{
  let sheets=[];
  const answers=new Map();
  const familyLabel=family=>family==='Premières phrases'?'Construire une phrase simple':family;
  const familyDescriptions={'Premières phrases':'Se présenter, tutoyer ou vouvoyer, poser une question, nier.','Noms, articles et déterminants':'Genre et pluriel, articles, prépositions contractées, possessifs, démonstratifs, c’è et ci sono.','Verbes au présent':'Avere, les trois conjugaisons, les irréguliers, les pronominaux, piacere, les modaux et stare.','Pronoms':'Pronoms compléments, pronoms groupés, ci et ne, le si impersonnel, les relatifs.','Le passé':'Passé composé avec avere et essere, imparfait, plus-que-parfait, passé simple à reconnaître.','Futur, conditionnel, subjonctif, impératif':'Futur et supposition, conditionnel présent et passé, subjonctif, hypothèse avec se, impératif.','Constructions':'Comparer, mettre au passif, faire faire, dire ce qu’il faut.','Niveau avancé':'Concordance des temps, irréel, conjonctions et subjonctif, relatifs composés, discours rapporté, gérondif, indéfinis, connecteurs.'};
  let prepositions=null;

  let comparison=null;
  function load(json){sheets=json?.fiches||[];prepositions=json?.tableau_prepositions||null;comparison=json?.comparaison_francais||null;}
  function lessonRef(source){const [lesson,line]=String(source).split('-');return {lesson,line,label:`Leçon ${lesson.slice(1)} · ${line}`};}
  function sourceAnchor(source){const r=lessonRef(source);return `<a class="result-link grammar-source" href="#lecons/${esc(r.lesson)}/${esc(r.line)}">${esc(r.label)}</a>`;}
  function reading(t){return `<div class="grammar-reading">${italian(t.it)}</div>`;}
  function block(t){return `<div class="language-block"><p class="italian">${italian(t.it)}</p>${french(t.fr)}</div>`;}
  function references(sources){return sources.map(s=>`<p><a class="grammar-external" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.organisme)} · ${esc(s.titre)}<span class="visually-hidden"> (nouvel onglet)</span></a>${s.section?`<br><small>${esc(s.section)}</small>`:''}</p>`).join('');}
  function summary(f){
    return `<div class="grammar-summary-scroll" tabindex="0" role="region" aria-label="Synthèse : ${esc(f.titre)}"><table class="grammar-summary-table"><caption class="visually-hidden">${esc(f.titre)}</caption><thead><tr><th scope="col">Pour…</th><th scope="col">Forme</th><th scope="col" class="fr">Sens</th></tr></thead><tbody>${f.synthese.lignes.map(r=>`<tr><th scope="row">${esc(r.usage)}</th><td>${reading(r.exemple)}</td><td class="fr">${esc(r.exemple.fr)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function renderIndex(){
    const families=[...new Set(sheets.map(sheet=>sheet.famille))];
    const card=sheet=>`<article class="card grammar-card"><div class="card-head"><span class="pill">${esc(sheet.id)}</span>${favoriteButton(sheet.id)}</div><h3>${esc(sheet.titre)}</h3><p>${esc(sheet.objectif)}</p><a href="#grammaire/${esc(sheet.id)}">Voir la synthèse →</a></article>`;
    const groups=families.map((family,i)=>{
      const list=sheets.filter(sheet=>sheet.famille===family);
      // Équivalent italien du bloc d’accès « Les particules en un coup d’œil » du modèle.
      const access=family==='Noms, articles et déterminants'&&prepositions?`<div class="grammar-particles-access"><p><strong>Les prépositions a, di, da, in et su se soudent à l’article défini qui les suit</strong> : a + il donne al, in + la donne nella, di + i donne dei… Ces formes contractées sont partout dans les leçons.</p><p>Elles peuvent dérouter parce que <strong>leur traduction française varie selon le contexte</strong> : sul calendario se dit « dans le calendrier ». Pour les apprendre, observez le groupe qu’elles introduisent et la phrase entière.</p><a href="#grammaire/prepositions"><strong>Les prépositions en un coup d’œil →</strong></a><span>Comparer leurs formes et leurs rôles, et retrouver la bonne fiche.</span></div>`:'';
      const description=familyDescriptions[family]?`<span class="grammar-family-description">${esc(familyDescriptions[family])}</span>`:'';
      return `<details class="panel grammar-family" data-grammar-family="${esc(family)}"><summary><h2>${esc(familyLabel(family))}</h2> <span class="grammar-family-count">${list.length} ${list.length===1?'fiche':'fiches'}</span>${description}</summary>${access}<div class="grid grammar-index">${list.map(card).join('')}</div></details>`;
    }).join('');
    const french=comparison?`<a class="panel grammar-overview-link" href="#grammaire/francais"><strong>${esc(comparison.titre)} →</strong><span>${esc(comparison.accroche)}</span></a>`:'';
    return intro('La grammaire',`${sheets.length} ${sheets.length===1?'fiche regroupée':'fiches regroupées'} par rubrique : une synthèse, des exemples et des exercices pour pratiquer.`,'OBSERVER · COMPRENDRE · PRATIQUER',false,'grammaire')+french+`<div class="grammar-families">${groups}</div>`;
  }

  // Explication : texte simple (ancien format) ou rubriques {titre, points}. *mot* marque l'italien (en italique).
  function inlineIt(t){return esc(t).replace(/\*([^*]+)\*/g,'<i lang="it">$1</i>');}
  function explanationText(f){return Array.isArray(f.explication)?f.explication.map(r=>[r.titre,...r.points].join(' ')).join(' ').replace(/\*/g,''):f.explication;}
  function explanation(f){const body=Array.isArray(f.explication)?f.explication.map(r=>`<h3>${inlineIt(r.titre)}</h3><ul>${r.points.map(t=>`<li>${inlineIt(t)}</li>`).join('')}</ul>`).join(''):`<p>${esc(f.explication)}</p>`;return `<details class="panel grammar-explanation"><summary>Explication</summary><div class="grammar-explanation-body">${body}</div></details>`;}
  function renderSheet(f){
    const index=sheets.indexOf(f);
    return `<div class="grammar-table-detail grammar-sheet" data-grammar="${esc(f.id)}"><nav class="grammar-breadcrumb" aria-label="Retour aux fiches"><a class="return-pill rp-methode" data-page-return href="#grammaire"><span class="rp-arrow" aria-hidden="true">←</span>Les fiches de grammaire</a>${prepositions?.lignes.some(r=>r.fiche===f.id)?'<a href="#grammaire/prepositions">Tableau des prépositions</a>':''}</nav>${intro(f.titre,f.objectif,`${f.id} · ${familyLabel(f.famille)}`)}<div class="demo-actions">${favoriteButton(f.id)}</div>${explanation(f)}<section class="panel grammar-synthesis">${summary(f)}<div class="demo-rules">${f.synthese.reperes.map(t=>`<p>${esc(t)}</p>`).join('')}</div></section>
    <section class="panel grammar-practice"><h2>À toi de jouer</h2><div id="demo-exercise"></div></section>
    <details class="panel grammar-more"><summary>Comprendre et éviter les pièges</summary><div class="grammar-constructions">${f.constructions.map(block).join('')}</div>${f.formation.map(part=>`<h3>${esc(part.texte)}</h3><div class="grammar-form-list">${part.formes.map(t=>`<div>${reading(t)}<p class="fr">${esc(t.fr)}</p></div>`).join('')}</div>`).join('')}<h3>À surveiller</h3><ul>${[...f.pieges,...(f.nuances||[])].map(t=>`<li>${esc(t)}</li>`).join('')}</ul>${f.pour_aller_plus_loin?`<p>${linkSheets(f.pour_aller_plus_loin)}</p>`:''}</details>
    <details class="panel demo-examples"><summary>Exemples dans les leçons · ${f.exemples.length}</summary>${f.exemples.map(e=>`<div class="example-block">${sourceAnchor(e.source)}${block(e)}<details><summary>Repérer la construction</summary>${block(e.cible)}<p>${esc(e.commentaire)}</p></details></div>`).join('')}</details>
    <details class="panel grammar-resources"><summary>Vocabulaire et références</summary>${f.prerequis.length?`<p>Avant cette fiche : ${f.prerequis.map(id=>`<a href="#grammaire/${esc(id)}">${esc(id)}</a>`).join(' · ')}</p>`:''}<div class="links">${f.vocabulaire.map(v=>`<a href="#dictionnaire/${esc(v.id)}"><span lang="it">${esc(v.mot)}</span><span class="fr"> · ${esc(v.fr)}</span></a>`).join('')}</div>${references(f.sources)}</details>
    <nav class="pager" aria-label="Parcourir les fiches">${index>0?`<a href="#grammaire/${esc(sheets[index-1].id)}">← Fiche précédente</a>`:''}${index<sheets.length-1?`<a href="#grammaire/${esc(sheets[index+1].id)}">Fiche suivante →</a>`:''}</nav></div>`;
  }
  // Les renvois « fiche G11 » deviennent des liens lorsque la fiche existe déjà.
  function linkSheets(text){return esc(text).replace(/\b(G\d{2})\b/g,id=>sheets.some(s=>s.id===id)?`<a href="#grammaire/${id}">${id}</a>`:id);}

  function renderPractice(f){
    const box=document.querySelector('#demo-exercise');if(!box)return;
    const questions=f.exercices||[f.exercice];let index=0;
    function draw(){
      const q=questions[index],key=f.id+':'+index;
      box.innerHTML=`${questions.length>1?`<p class="muted">${index+1} / ${questions.length}</p>`:''}<p>${esc(q.consigne)}</p><div class="demo-options grammar-options">${q.options.map(o=>`<div class="choice">${reading(o)}<button class="choose-answer" data-answer="${esc(o.id)}" aria-pressed="false">Choisir</button></div>`).join('')}</div><div id="feedback"><div id="demo-feedback" role="status"></div></div>${questions.length>1?`<div class="pager"><button id="demo-prev" ${index===0?'disabled':''}>← Précédent</button><button id="demo-next">${index===questions.length-1?'Recommencer':'Suivant →'}</button></div>`:''}`;
      function answer(id){
        answers.set(key,id);
        box.querySelectorAll('[data-answer]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.answer===id)));
        const correct=id===q.bonne_reponse,solution=q.options.find(o=>o.id===q.bonne_reponse);
        box.querySelector('#demo-feedback').innerHTML=`<div class="feedback ${correct?'':'error'}"><strong>${correct?'Bonne réponse !':'La bonne réponse est :'}</strong>${block(solution)}<p>${esc(q.explication)}</p><details class="demo-solutions"><summary>Traduction des autres propositions</summary>${q.options.filter(o=>o.id!==q.bonne_reponse).map(block).join('')}</details></div>`;
      }
      box.querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>answer(b.dataset.answer));
      if(answers.has(key))answer(answers.get(key));
      if(questions.length>1){
        box.querySelector('#demo-prev').onclick=()=>{index--;draw();};
        box.querySelector('#demo-next').onclick=()=>{if(index===questions.length-1){questions.forEach((_,i)=>answers.delete(f.id+':'+i));index=0;}else index++;draw();};
      }
    }
    draw();
  }

  function renderPrepositions(){
    const t=prepositions;
    return `<div class="grammar-table-detail grammar-sheet"><p class="grammar-breadcrumb"><a class="return-pill rp-methode" data-page-return href="#grammaire"><span class="rp-arrow" aria-hidden="true">←</span>Les fiches de grammaire</a></p>${intro(t.titre,t.description,'REPÈRE PRATIQUE')}<section class="panel grammar-synthesis"><div class="grammar-summary-scroll" tabindex="0" role="region" aria-label="Tableau des prépositions"><table class="grammar-summary-table particles-summary"><caption class="visually-hidden">Formes et usages de base des prépositions</caption><thead><tr><th scope="col">Préposition</th><th scope="col">Formes et rôle</th><th scope="col">Exemple</th></tr></thead><tbody>${t.lignes.map(r=>`<tr><th scope="row"><div class="demo-cell">${italian(r.preposition.it)}<span class="fr">${esc(r.preposition.fr)}</span></div></th><td><strong lang="it">${esc(r.formes)}</strong><br>${esc(r.role)}<a class="particle-sheet-link" href="#grammaire/${esc(r.fiche)}">Fiche ${esc(r.fiche)} →</a></td><td>${reading(r.exemple)}<p class="fr">${esc(r.exemple.fr)}</p>${sourceAnchor(r.exemple.source)}</td></tr>`).join('')}</tbody></table></div><div class="demo-rules">${t.reperes.map(x=>`<p>${esc(x)}</p>`).join('')}</div></section><details class="panel"><summary>Références</summary>${references(t.sources)}</details></div>`;
  }
  // Page « L’italien quand on parle français » : ce qui est pareil, les pièges (exemples des leçons), puis le nouveau.
  function sheetLink(id){if(id==='prepositions')return '<a href="#grammaire/prepositions">Prépositions</a>';const f=sheets.find(s=>s.id===id);return `<a href="#grammaire/${esc(id)}" title="${esc(f?.titre||'')}">${esc(id)}</a>`;}
  function renderFrench(){
    const c=comparison;
    const example=e=>{const ref=lessonRef(e.source);return `<div class="comparison-example">${italian(e.it)}${french(e.fr)}<a class="grammar-evidence" href="#lecons/${esc(ref.lesson)}/${esc(ref.line)}">${esc(ref.label)} ↗</a></div>`;};
    const groups=`<ul class="comparison-groups">${c.groupes.map(g=>`<li><span aria-hidden="true">${g.symbole}</span> <strong>${esc(g.titre)}</strong> : ${esc(g.texte)}</li>`).join('')}</ul>`;
    const same=`<ul class="comparison-same">${c.pareil.map(item=>`<li>${inlineIt(item.texte)} <span class="comparison-sheets">${item.fiches.map(sheetLink).join(' · ')}</span></li>`).join('')}</ul>`;
    const traps=`<div class="grammar-summary-scroll" tabindex="0" role="region" aria-label="Les pièges du francophone"><table class="grammar-summary-table comparison-table"><caption class="visually-hidden">Les pièges du francophone : français, italien, fiche</caption><thead><tr><th scope="col">En français</th><th scope="col">En italien</th><th scope="col">Fiche</th></tr></thead>${c.pieges_themes.map(theme=>`<tbody><tr class="comparison-theme"><th scope="rowgroup" colspan="3">${esc(theme.titre)}</th></tr>${theme.pieges.map(r=>`<tr><th scope="row" class="comparison-fr">${esc(r.fr).replace(/« /g,'«\u00a0').replace(/ ([»?!:;])/g,'\u00a0$1')}</th><td><p class="comparison-it">${inlineIt(r.it)}</p><p class="comparison-rule">${inlineIt(r.regle)}</p>${example(r.exemple)}</td><td class="comparison-sheet">${sheetLink(r.fiche)}</td></tr>`).join('')}</tbody>`).join('')}</table></div>`;
    return `<div class="grammar-table-detail grammar-sheet comparison-page"><nav class="grammar-breadcrumb" aria-label="Retour aux fiches"><a class="return-pill rp-methode" data-page-return href="#grammaire"><span class="rp-arrow" aria-hidden="true">←</span>Les fiches de grammaire</a></nav>${intro(c.titre,c.description,'REPÈRE · FRANÇAIS ET ITALIEN')}
      <details class="panel comparison-section" open><summary><h2>En deux minutes</h2></summary><div class="comparison-body">${c.en_bref.map(t=>`<p>${inlineIt(t)}</p>`).join('')}${groups}</div></details>
      <details class="panel comparison-section"><summary><h2><span aria-hidden="true">✅</span> Pareil : appuie-toi sur le français</h2></summary><div class="comparison-body">${same}</div></details>
      <details class="panel comparison-section"><summary><h2><span aria-hidden="true">⚠️</span> Proche, mais piégeux</h2></summary><div class="comparison-body"><p class="muted">À gauche, la tournure française ; au milieu, la forme italienne, la règle et un exemple tiré des leçons ; à droite, la fiche qui détaille.</p>${traps}</div></details>
      ${c.nouveau?`<details class="panel comparison-section"><summary><h2><span aria-hidden="true">🆕</span> Vraiment nouveau</h2></summary><div class="comparison-body"><ul class="comparison-new">${c.nouveau.map(item=>`<li><p>${inlineIt(item.texte)} <span class="comparison-sheets">${item.fiches.map(sheetLink).join(' · ')}</span></p>${example(item.exemple)}</li>`).join('')}</ul></div></details>`:''}
      ${c.prononciation?`<details class="panel comparison-section"><summary><h2>Prononciation et orthographe, en bref</h2></summary><div class="comparison-body"><p>${inlineIt(c.prononciation.intro)}</p><ul class="comparison-same">${c.prononciation.points.map(x=>`<li>${inlineIt(x)}</li>`).join('')}</ul><p><a class="comparison-guide-link" href="#guide/${c.prononciation.guide.chapitre}">Le tableau complet dans le Guide : ${esc(c.prononciation.guide.titre)} →</a></p></div></details>`:''}
      ${c.commencer?`<details class="panel comparison-section"><summary><h2>Par où commencer</h2></summary><div class="comparison-body"><p>${inlineIt(c.commencer.intro)}</p><div class="comparison-steps">${c.commencer.etapes.map(e=>`<div class="comparison-step"><h3>${esc(e.titre)}</h3><p>${inlineIt(e.texte)}</p><p class="comparison-sheets">${e.fiches.map(sheetLink).join(' · ')}</p></div>`).join('')}</div></div></details>`:''}
      <section class="panel comparison-section"><p class="muted">${esc(c.avertissement)}</p><h3>Pour vérifier</h3>${references(c.sources)}</section></div>`;
  }
  function render(id){if(id==='prepositions'&&prepositions)return renderPrepositions();if(id==='francais'&&comparison)return renderFrench();const f=sheets.find(s=>s.id===id);return f?renderSheet(f):renderIndex();}
  function afterRender(){if(route().tab!=='grammaire')return;const f=sheets.find(s=>s.id===route().id);if(f)renderPractice(f);}

  // Fiches liées à une leçon (6 décembre 2026, demande de CilMac) : toutes, sans accordéon, dans l'ordre où le point
  // apparaît dans la leçon ; sous chaque fiche, les exemples tirés de cette leçon, en italien, qui renvoient à leur phrase.
  // Références explicites des fiches seulement (leçons et exemples cités), sans détection automatique.
  function lessonLinks(lessonId,order=[]){
    const pos=line=>{const i=order.indexOf(line);return i<0?1e6:i;};
    const related=sheets.filter(card=>card.lecons.includes(lessonId)||card.exemples.some(e=>e.source.startsWith(lessonId+'-'))).map(card=>{
      const seen=new Set(),ex=card.exemples.filter(e=>e.source.startsWith(lessonId+'-')).map(e=>({line:e.source.split('-')[1],it:e.cible?.it||e.it})).filter(x=>x.it&&!seen.has(x.line+x.it)&&seen.add(x.line+x.it)).sort((x,y)=>pos(x.line)-pos(y.line));
      return {card,ex,first:ex.length?pos(ex[0].line):1e7};
    }).sort((x,y)=>x.first-y.first||x.card.ordre-y.card.ordre);
    if(!related.length)return '<p class="muted">Aucune fiche ne cite encore cette leçon.</p><a class="aside-link" href="#grammaire">Parcourir les fiches de grammaire →</a>';
    return `<ul class="aside-grammar">${related.map(({card,ex})=>`<li><a class="aside-sheet" href="#grammaire/${esc(card.id)}">${esc(card.titre)}</a>${ex.map(x=>`<a class="aside-example" href="#lecons/${esc(lessonId)}/${esc(x.line)}" title="Voir la phrase dans la leçon"><span lang="it">${esc(x.it)}</span></a>`).join('')}</li>`).join('')}</ul>`;
  }

  // Enregistrements pour les favoris et la recherche.
  function records(){return sheets.map(f=>({id:f.id,type:'grammaire',it:'',fr:f.titre,title:f.titre,note:[f.objectif,explanationText(f),...f.pieges].join(' '),source:`Fiche ${f.id} · ${familyLabel(f.famille)}`,lesson:null,sheet:f}));}
  function card(r){return `<article class="card grammar-result" id="${esc(r.id)}"><div class="cardtop"><div><span class="meta">Grammaire · <a class="result-link" href="#grammaire/${esc(r.id)}">${esc(r.source)}</a></span><h3><a href="#grammaire/${esc(r.id)}">${esc(r.title)}</a></h3><p>${esc(r.sheet.objectif)}</p></div>${favoriteButton(r.id)}</div></article>`;}
  function searchDocs(){return sheets.map(f=>({id:f.id,source:'grammaire',kind:'explication',title:f.titre,location:`Fiche ${f.id} · ${familyLabel(f.famille)}`,category:'',chapter:'',lesson:null,lessons:[...f.lecons],themes:[],href:`#grammaire/${f.id}`,parts:[{lang:'fr',text:f.objectif},{lang:'fr',text:explanationText(f)},...f.exemples.flatMap(e=>[{lang:'it',text:e.it},{lang:'fr',text:e.fr}])],context:[...f.pieges,...f.synthese.reperes].map(text=>({lang:'fr',text}))}));}

  return {load,render,afterRender,lessonLinks,records,card,searchDocs,get count(){return sheets.length;}};
})();
