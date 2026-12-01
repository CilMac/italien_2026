'use strict';
/* Rubrique Atelier, conçue de zéro à la demande de CilMac (le modèle japonais n’est pas transposé).
   Principe : uniquement des phrases réelles des leçons, chacune reliée à sa source.
   Lot 1 : choix de l’activité, réglages communs (leçons, nombre de questions), activité « Traduire »
   sur les phrases d’exercice (lignes T01… des leçons).
   Lot 2 : activité « Mots », cartes à retourner tirées du vocabulaire des leçons, des expressions de la
   méthode, ou des collections hors méthode Quotidien et Familières (catégorie au lieu des leçons).
   Les autres activités arrivent par lots.
   La séance reste en mémoire pendant la visite ; les réglages sont conservés dans settings.atelier. */
const AtelierView=(()=>{
  const ACTIVITIES=[
    {id:'traduire',title:'Traduire',text:'Les phrases d’exercice des leçons : traduire, puis comparer avec la réponse.',ready:true},
    {id:'mots',title:'Mots',text:'Le vocabulaire et les expressions (méthode, quotidien, familières), en cartes à retourner.',ready:true},
    {id:'ecouter',title:'Écouter',text:'Comprendre une réplique à l’oreille avant de révéler le texte.',ready:false},
    {id:'grammaire',title:'Grammaire',text:'Les QCM des fiches, des phrases à trous et des phrases à remettre dans l’ordre.',ready:false}
  ];
  const COUNTS=[10,20,30];
  const WORDS={
    vocabulaire:{title:'Vocabulaire des leçons',lessons:true,categoryLabel:'Nature'},
    expressions:{title:'Expressions de la méthode',lessons:true},
    quotidien:{title:'Expressions du quotidien (hors méthode)',lessons:false,categoryLabel:'Catégorie'},
    familier:{title:'Expressions familières (hors méthode)',lessons:false,categoryLabel:'Catégorie'}
  };
  let session=null;      // {items,index,typed,revealed,verdicts,finished}
  let editing=false;     // réglages affichés pendant une séance

  const lessonNumber=id=>Number(String(id).replace(/^N/,''));
  function prefs(){
    const p={activity:'traduire',mode:'upto',from:1,to:10,count:10,direction:'fr-it',words:'vocabulaire',wordCategory:'',autoplay:true,...(settings.atelier||{})};
    if(!COUNTS.includes(Number(p.count)))p.count=10;
    if(!WORDS[p.words])p.words='vocabulaire';
    if(!ACTIVITIES.some(a=>a.id===p.activity&&a.ready))p.activity='traduire';
    return p;
  }
  function setPrefs(change){settings.atelier={...prefs(),...change};save();}

  // Toutes les phrases d’exercice : lignes T01, T02… (T00 est le titre « Esercizio 1 – Traducete »).
  function exercises(){
    return (data.phrases||[]).filter(p=>/^T\d+$/.test(p.Ligne)&&p.Ligne!=='T00').map(p=>({id:`${p['Leçon']}-${p.Ligne}`,lesson:p['Leçon'],line:p.Ligne,it:p.Italien,fr:p['Français'],note:p.Note_pedagogique||'',href:`#lecons/${p['Leçon']}/${p.Ligne}`,ref:`Leçon ${lessonNumber(p['Leçon'])} · ${p.Ligne}`}));
  }
  // Cartes « Mots » : chaque carte garde le lien vers sa fiche (Dictionnaire ou Expressions).
  const sourceLesson=src=>{const m=String(src||'').match(/\bN0*(\d+)/);return m?`N${Number(m[1])}`:null;};
  function words(kind){
    if(kind==='vocabulaire')return (data.dictionnaire||[]).map(x=>({id:x.id,lesson:sourceLesson(x.source),it:x.mot,fr:x.fr,category:x.categorie_grammaticale||'',note:x.note||'',example:x.exemple,href:`#dictionnaire/${x.id}`,ref:`Dictionnaire · ${String(x.source||'').replace(/^Leçons\s*/,'')}`})).filter(x=>x.lesson&&x.it&&x.fr);
    if(kind==='expressions')return (data.expressions||[]).map(x=>({id:x.id,lesson:sourceLesson(x.source),it:x.expression,fr:x.fr,category:'',note:x.note||'',example:x.exemple,href:`#expressions/${x.id}`,ref:`Expressions · ${String(x.source||'').replace(/^Leçons\s*/,'')}`})).filter(x=>x.lesson&&x.it&&x.fr);
    return (typeof records!=='undefined'?records:[]).filter(r=>r.extra===kind).map(r=>({id:r.id,lesson:null,it:r.it,fr:r.fr,category:r.entry.category,register:r.entry.register,caution:r.entry.caution||'',usage:r.entry.usage,note:r.entry.note,href:r.href,ref:`${kind==='quotidien'?'Quotidien':'Familières'} · ${r.entry.category}`}));
  }
  function wordCategories(kind){return [...new Set(words(kind).map(x=>x.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));}
  function bounds(p=prefs()){
    const from=Number(p.from),to=Number(p.to);
    if(p.mode==='one')return {lo:from,hi:from,ok:true};
    if(p.mode==='upto')return {lo:1,hi:to,ok:true};
    return {lo:from,hi:to,ok:from<=to};
  }
  function pool(p=prefs()){
    if(p.activity==='mots'){
      const w=WORDS[p.words],list=words(p.words).filter(x=>!p.wordCategory||x.category===p.wordCategory);
      if(!w.lessons)return list;
      const b=bounds(p);if(!b.ok)return [];
      return list.filter(x=>{const n=lessonNumber(x.lesson);return n>=b.lo&&n<=b.hi;});
    }
    const b=bounds(p);if(!b.ok)return [];
    return exercises().filter(x=>{const n=lessonNumber(x.lesson);return n>=b.lo&&n<=b.hi;});
  }
  const spoken=t=>String(t).replace(/\s*\([^)]*\)/g,'').trim();
  function shuffle(list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  // Ligne de contexte de la séance : ce qu’on travaille, figé au lancement.
  function describe(p){
    const act=ACTIVITIES.find(a=>a.id===p.activity),parts=[act?act.title:''];
    const lessonsText=()=>{const b=bounds(p);return p.mode==='one'?`leçon ${b.lo}`:`leçons ${b.lo} à ${b.hi}`;};
    if(p.activity==='mots'){
      const w=WORDS[p.words];parts.push(w.title.replace(/\s*\(hors méthode\)/,'')+(w.lessons?'':' (hors méthode)'));
      if(p.wordCategory)parts.push(`${w.categoryLabel.toLowerCase()} : ${p.wordCategory}`);
      if(w.lessons)parts.push(lessonsText());
    }else parts.push(lessonsText());
    parts.push(p.direction==='fr-it'?'français → italien':'italien → français');
    return parts.filter(Boolean).join(' · ');
  }
  function start(items,label){
    const p=prefs();
    session={items,label:label||describe(p),activity:p.activity,direction:p.direction,index:0,typed:new Map(),revealed:new Set(),verdicts:new Map(),finished:false};
    editing=false;
  }

  // Comparaison mot à mot (plus longue sous-suite commune), sans verdict :
  // casse, ponctuation et apostrophes typographiques ignorées ; les accents comptent.
  function tokens(text){return [...String(text).replace(/[’‘`´]/g,"'").matchAll(/[\p{L}\p{N}]+/gu)].map(m=>({raw:m[0],key:m[0].toLowerCase(),start:m.index,end:m.index+m[0].length}));}
  function compare(typed,expected){
    const a=tokens(typed),b=tokens(expected);
    const L=Array.from({length:a.length+1},()=>new Array(b.length+1).fill(0));
    for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)L[i][j]=a[i].key===b[j].key?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
    const okA=new Set(),okB=new Set();let i=0,j=0;
    while(i<a.length&&j<b.length){if(a[i].key===b[j].key){okA.add(i);okB.add(j);i++;j++;}else if(L[i+1][j]>=L[i][j+1])i++;else j++;}
    return {typed:a.map((t,k)=>({...t,ok:okA.has(k)})),expected:b.map((t,k)=>({...t,ok:okB.has(k)})),same:okA.size===a.length&&okB.size===b.length&&a.length>0};
  }
  function marked(text,toks,cls){
    let out='',pos=0;
    for(const t of toks){out+=esc(String(text).slice(pos,t.start));out+=t.ok?esc(t.raw):`<mark class="${cls}">${esc(t.raw)}</mark>`;pos=t.end;}
    return out+esc(String(text).slice(pos));
  }

  function lessonOptions(selected){
    return lessons.map(l=>{const n=lessonNumber(l.id);return `<option value="${n}" ${n===Number(selected)?'selected':''}>Leçon ${n} — ${esc(l.fr||l.title)}</option>`;}).join('');
  }
  function activityCards(p){
    return `<fieldset class="atelier-activities"><legend class="visually-hidden">Activité</legend>${ACTIVITIES.map(a=>`<label class="atelier-activity atelier-${a.id} ${a.ready?'':'is-soon'}"><input type="radio" name="atelier-activity" value="${a.id}" ${p.activity===a.id&&a.ready?'checked':''} ${a.ready?'':'disabled'}><span class="atelier-activity-title">${esc(a.title)}${a.ready?'':' <small>bientôt</small>'}</span><span class="atelier-activity-text">${esc(a.text)}</span></label>`).join('')}</fieldset>`;
  }
  function settingsPanel(){
    const p=prefs(),mots=p.activity==='mots',w=WORDS[p.words],useLessons=!mots||w.lessons;
    const b=useLessons?bounds(p):{ok:true},n=pool(p).length;
    const unit=mots?['carte disponible','cartes disponibles']:['phrase d’exercice disponible','phrases d’exercice disponibles'];
    const cats=mots&&w.categoryLabel?wordCategories(p.words):[];
    const status=!b.ok?'La première leçon doit précéder la dernière.':n?`${n} ${unit[n>1?1:0]}${n<p.count?` : la séance en comptera ${n}`:''}.`:mots?'Aucune carte pour ces réglages.':'Aucune phrase d’exercice dans ces leçons.';
    return `<section class="panel atelier-setup" aria-labelledby="atelier-setup-title">
      <h2 id="atelier-setup-title">Que veux-tu travailler ?</h2>
      ${activityCards(p)}
      <div class="atelier-settings">
        ${mots?`<label>Contenu <select id="atelier-words">${Object.entries(WORDS).map(([k,x])=>`<option value="${k}" ${p.words===k?'selected':''}>${esc(x.title)}</option>`).join('')}</select></label>`:''}
        ${cats.length?`<label>${w.categoryLabel} <select id="atelier-word-category"><option value="">Toutes</option>${cats.map(c=>`<option value="${esc(c)}" ${p.wordCategory===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label>`:''}
        ${useLessons?`<label>Leçons <select id="atelier-mode"><option value="one" ${p.mode==='one'?'selected':''}>Une seule leçon</option><option value="upto" ${p.mode==='upto'?'selected':''}>Depuis la première jusqu’à</option><option value="range" ${p.mode==='range'?'selected':''}>Une plage de leçons</option></select></label>
        ${p.mode!=='upto'?`<label>${p.mode==='one'?'Leçon':'De'} <select id="atelier-from">${lessonOptions(p.from)}</select></label>`:''}
        ${p.mode!=='one'?`<label>${p.mode==='upto'?'Leçon':'À'} <select id="atelier-to">${lessonOptions(p.to)}</select></label>`:''}`:''}
        <label>Questions <select id="atelier-count">${COUNTS.map(c=>`<option ${c===Number(p.count)?'selected':''}>${c}</option>`).join('')}</select></label>
        <label>Sens <select id="atelier-direction"><option value="fr-it" ${p.direction==='fr-it'?'selected':''}>Français → italien</option><option value="it-fr" ${p.direction==='it-fr'?'selected':''}>Italien → français</option></select></label>
        <label class="atelier-check"><input type="checkbox" id="atelier-autoplay" ${p.autoplay?'checked':''}> Lire l’italien automatiquement</label>
      </div>
      ${mots&&!w.lessons?'<p class="atelier-hint">Collection hors méthode : le choix des leçons ne s’applique pas, choisis plutôt une catégorie.</p>':''}
      <p class="atelier-available ${b.ok&&n?'':'is-error'}" role="status">${status}</p>
      <div class="atelier-actions">
        <button type="button" class="atelier-primary" data-atelier="start" ${b.ok&&n?'':'disabled'}>${session&&!session.finished?'Nouvelle séance':'Commencer'}</button>
        ${session&&!session.finished?'<button type="button" data-atelier="resume">Revenir à ma séance</button>':''}
      </div>
    </section>`;
  }

  function question(){
    const s=session,item=s.items[s.index],shown=s.revealed.has(s.index),typed=s.typed.get(s.index)||'',verdict=s.verdicts.get(s.index);
    const toIt=s.direction==='fr-it';
    const prompt=toIt?`<p class="atelier-prompt" lang="fr">${esc(item.fr)}</p>`:`<p class="atelier-prompt atelier-prompt-it">${italian(item.it)}</p>`;
    const expected=toIt?item.it:item.fr;
    let answer='';
    if(shown){
      const c=typed.trim()?compare(typed,expected):null;
      answer=`<div class="atelier-answer">
        <p class="eyebrow">Réponse de la leçon</p>
        ${toIt?`<p class="atelier-solution">${italian(item.it)}</p>`:`<p class="atelier-solution" lang="fr">${esc(item.fr)}</p>`}
        ${c?`<div class="atelier-compare">${c.same?'<p class="atelier-same">Tous tes mots correspondent à ceux de la leçon.</p>':`<p><span class="atelier-compare-label">Ta réponse</span> <span ${toIt?'lang="it"':'lang="fr"'}>${marked(typed,c.typed,'atelier-extra')}</span></p><p><span class="atelier-compare-label">La leçon</span> <span ${toIt?'lang="it"':'lang="fr"'}>${marked(expected,c.expected,'atelier-missing')}</span></p><p class="atelier-hint">Surligné : les mots qui diffèrent. Une autre traduction peut être juste aussi.</p>`}</div>`:''}
        ${item.note?`<p class="atelier-note">${esc(item.note)}</p>`:''}
        <p><a class="result-link" href="#lecons/${esc(item.lesson)}/${esc(item.line)}">Voir dans la leçon ${lessonNumber(item.lesson)} · ${esc(item.line)}</a></p>
        <div class="atelier-verdict" role="group" aria-label="Ton estimation">
          <button type="button" data-atelier="known" aria-pressed="${verdict==='known'}">Je savais</button>
          <button type="button" data-atelier="review" aria-pressed="${verdict==='review'}">À revoir</button>
        </div>
      </div>`;
    }
    return `<section class="panel atelier-question" aria-labelledby="atelier-q-title">
      <div class="atelier-progress"><span id="atelier-q-title" tabindex="-1">Phrase ${s.index+1} sur ${s.items.length}</span><span class="atelier-bar" aria-hidden="true"><span style="width:${Math.round(100*s.index/s.items.length)}%"></span></span></div>
      <p class="atelier-context">${esc(s.label)}</p>
      <p class="eyebrow">${toIt?'Traduis en italien':'Traduis en français'}</p>
      ${prompt}
      <label class="atelier-typed-label" for="atelier-typed">Ta traduction <span class="muted">(facultatif : tu peux aussi répondre de tête)</span></label>
      <textarea id="atelier-typed" rows="2" ${toIt?'lang="it" spellcheck="false"':'lang="fr"'} ${shown?'readonly':''}>${esc(typed)}</textarea>
      ${shown?answer:'<div class="atelier-actions"><button type="button" class="atelier-primary" data-atelier="reveal">Voir la réponse</button></div>'}
      <div class="atelier-nav">
        <button type="button" data-atelier="prev" ${s.index?'':'disabled'}>← Précédente</button>
        <button type="button" data-atelier="settings">Changer de réglages</button>
        <button type="button" data-atelier="next">${s.index+1<s.items.length?'Suivante →':'Terminer'}</button>
      </div>
    </section>`;
  }

  function wordQuestion(){
    const s=session,item=s.items[s.index],shown=s.revealed.has(s.index),verdict=s.verdicts.get(s.index),toIt=s.direction==='fr-it';
    const hint=item.category?`<p class="atelier-card-hint">${esc(item.category)}</p>`:'';
    const prompt=toIt?`<p class="atelier-prompt" lang="fr">${esc(item.fr)}</p>`:`<p class="atelier-prompt atelier-prompt-it">${italian(item.it,spoken(item.it))}</p>`;
    const example=item.example?.it?`<div class="atelier-example"><p class="eyebrow">Exemple dans la méthode</p><p>${italian(item.example.it)}</p>${item.example.fr?`<p class="fr" lang="fr">${esc(item.example.fr)}</p>`:''}</div>`:'';
    const answer=shown?`<div class="atelier-answer">
        <p class="eyebrow">${toIt?'En italien':'En français'}</p>
        ${toIt?`<p class="atelier-solution">${italian(item.it,spoken(item.it))}</p>`:`<p class="atelier-solution" lang="fr">${esc(item.fr)}</p>`}
        ${item.register?`<p class="atelier-register"><span class="pill">${esc(item.register)}</span></p>`:''}
        ${item.caution?`<p class="atelier-caution"><strong>À savoir :</strong> ${esc(item.caution)}</p>`:''}
        ${item.usage?`<p class="atelier-usage">${esc(item.usage)}</p>`:''}
        ${example}
        ${item.note?`<p class="atelier-note">${esc(item.note)}</p>`:''}
        <p><a class="result-link" href="${esc(item.href)}">Voir la fiche · ${esc(item.ref)}</a></p>
        <div class="atelier-verdict" role="group" aria-label="Ton estimation">
          <button type="button" data-atelier="known" aria-pressed="${verdict==='known'}">Je savais</button>
          <button type="button" data-atelier="review" aria-pressed="${verdict==='review'}">À revoir</button>
        </div>
      </div>`:'<div class="atelier-actions"><button type="button" class="atelier-primary" data-atelier="reveal">Retourner la carte</button></div>';
    return `<section class="panel atelier-question atelier-word" aria-labelledby="atelier-q-title">
      <div class="atelier-progress"><span id="atelier-q-title" tabindex="-1">Carte ${s.index+1} sur ${s.items.length}</span><span class="atelier-bar" aria-hidden="true"><span style="width:${Math.round(100*s.index/s.items.length)}%"></span></span></div>
      <p class="atelier-context">${esc(s.label)}</p>
      <div class="atelier-card">
        <p class="eyebrow">${toIt?'Comment dit-on en italien ?':'Que veut dire ?'}</p>
        ${prompt}${hint}
      </div>
      ${answer}
      <div class="atelier-nav">
        <button type="button" data-atelier="prev" ${s.index?'':'disabled'}>← Précédente</button>
        <button type="button" data-atelier="settings">Changer de réglages</button>
        <button type="button" data-atelier="next">${s.index+1<s.items.length?'Suivante →':'Terminer'}</button>
      </div>
    </section>`;
  }

  function summary(){
    const s=session,known=s.items.filter((_,i)=>s.verdicts.get(i)==='known'),review=s.items.filter((_,i)=>s.verdicts.get(i)==='review'),skipped=s.items.length-known.length-review.length;
    const toIt=s.direction==='fr-it',mots=s.activity==='mots';
    return `<section class="panel atelier-summary" aria-labelledby="atelier-sum-title">
      <h2 id="atelier-sum-title" tabindex="-1">Séance terminée</h2>
      <p class="atelier-context">${esc(s.label)}</p>
      <ul class="atelier-tally"><li><strong>${known.length}</strong> je savais</li><li><strong>${review.length}</strong> à revoir</li>${skipped?`<li><strong>${skipped}</strong> sans réponse</li>`:''}</ul>
      <p class="muted">${mots?'Ce bilan reprend ton estimation.':'Ce bilan reprend ton estimation : le site ne juge pas les traductions.'}</p>
      ${review.length?`<h3>À revoir</h3><ul class="atelier-review-list">${review.map(x=>`<li><p>${italian(x.it,spoken(x.it))}</p><p class="fr" lang="fr">${esc(x.fr)}</p><a class="result-link" href="${esc(x.href)}">${esc(x.ref)}</a></li>`).join('')}</ul>`:''}
      <div class="atelier-actions">
        ${review.length?`<button type="button" class="atelier-primary" data-atelier="again-review">Reprendre les ${mots?'cartes':'phrases'} à revoir</button>`:''}
        <button type="button" ${review.length?'':'class="atelier-primary"'} data-atelier="start">Nouvelle séance</button>
        <button type="button" data-atelier="settings">Changer de réglages</button>
      </div>
    </section>`;
  }

  function inner(){
    if(!session||editing)return settingsPanel();
    return session.finished?summary():session.activity==='mots'?wordQuestion():question();
  }
  function render(){
    return `<div class="atelier">${intro('Atelier','Pratiquer à partir des leçons et des expressions du carnet, chaque élément relié à sa source.','PRATIQUER')}<div id="atelier-root">${inner()}</div></div>`;
  }
  function update(focus){
    const root=document.querySelector('#atelier-root');if(!root)return;
    root.innerHTML=inner();
    if(focus){const el=root.querySelector(focus);if(el){el.focus({preventScroll:true});el.closest('section')?.scrollIntoView({block:'nearest'});}}
  }
  function afterRender(){}

  // Lecture automatique : l’italien est lu dès qu’il devient visible (question en italien, ou réponse retournée en italien).
  function sayVisible(onReveal=false){
    if(!session||session.finished||editing||!prefs().autoplay||typeof speak!=='function')return;
    const item=session.items[session.index],toIt=session.direction==='fr-it';
    if(onReveal?toIt:(!toIt||session.revealed.has(session.index)))speak(spoken(item.it));
  }
  function storeTyped(){const t=document.querySelector('#atelier-typed');if(session&&t&&!t.readOnly)session.typed.set(session.index,t.value);}
  function go(delta){
    storeTyped();
    const next=session.index+delta;
    if(next>=session.items.length){session.finished=true;update('#atelier-sum-title');return;}
    session.index=Math.max(0,next);update('#atelier-q-title');sayVisible();
  }
  function act(action){
    if(action==='start'){
      if(session&&!session.finished&&(session.revealed.size||[...session.typed.values()].some(v=>v.trim()))&&!confirm('Remplacer la séance en cours ? Elle n’est pas terminée.'))return;
      const items=shuffle(pool()).slice(0,Number(prefs().count));if(!items.length)return;
      start(items);update('#atelier-q-title');sayVisible();return;
    }
    if(!session&&action!=='settings')return;
    if(action==='resume'){editing=false;update('#atelier-q-title');sayVisible();}
    if(action==='settings'){storeTyped();editing=true;update('#atelier-setup-title');}
    if(action==='reveal'){storeTyped();session.revealed.add(session.index);update('[data-atelier="known"]');sayVisible(true);}
    if(action==='known'||action==='review'){session.verdicts.set(session.index,action);go(1);}
    if(action==='next')go(1);
    if(action==='prev')go(-1);
    if(action==='again-review'){const items=session.items.filter((_,i)=>session.verdicts.get(i)==='review');if(items.length){start(shuffle(items),`${session.label.replace(/ · reprise des éléments à revoir$/,'')} · reprise des éléments à revoir`);update('#atelier-q-title');sayVisible();}}
  }

  if(typeof document!=='undefined'){
    document.addEventListener('click',e=>{const b=e.target.closest('[data-atelier]');if(!b||!b.closest('.atelier'))return;e.preventDefault();act(b.dataset.atelier);});
    document.addEventListener('change',e=>{
      const t=e.target;if(!t.closest?.('.atelier'))return;
      if(t.id==='atelier-autoplay'){setPrefs({autoplay:t.checked});return;}
      if(t.name==='atelier-activity'){setPrefs({activity:t.value});update(`input[name="atelier-activity"][value="${t.value}"]`);return;}
      const map={'atelier-mode':'mode','atelier-from':'from','atelier-to':'to','atelier-count':'count','atelier-direction':'direction','atelier-words':'words','atelier-word-category':'wordCategory'};
      if(!map[t.id])return;
      const value=['from','to','count'].includes(map[t.id])?Number(t.value):t.value;
      setPrefs(map[t.id]==='words'?{words:value,wordCategory:''}:{[map[t.id]]:value});update('#'+t.id);
    });
    document.addEventListener('keydown',e=>{if(e.target.id==='atelier-typed'&&e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();act('reveal');}});
  }

  return {render,afterRender,_test:{exercises,words,wordCategories,pool,bounds,compare,prefs,act,get session(){return session;},set session(v){session=v;}}};
})();
