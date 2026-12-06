'use strict';
/* Rubrique Atelier, conçue de zéro à la demande de CilMac (le modèle japonais n’est pas transposé).
   Principe : uniquement des phrases réelles des leçons, chacune reliée à sa source.
   Lot 1 : choix de l’activité, réglages communs (leçons, nombre de questions), activité « Traduire »
   sur les phrases d’exercice (lignes T01… des leçons) et, au choix (3 décembre 2026, demande de CilMac),
   sur les répliques des dialogues (lignes S01…), ou les deux.
   Lot 2 : activité « Mots », cartes à retourner tirées du vocabulaire des leçons, des expressions de la
   méthode, ou des collections hors méthode Quotidien et Familières (catégorie au lieu des leçons).
   Lot 3 : activité « Écouter », répliques des dialogues des leçons (lignes S01…) entendues sans le texte :
   dictée (écrire l’italien) ou compréhension (le sens en français), puis révélation et comparaison.
   Lot 4 : activité « Grammaire », sur le contenu des fiches : leurs QCM, et leurs exemples tirés des leçons,
   en phrases à trous (taper le passage ciblé) ou à remettre dans l’ordre (mots du passage mélangés).
   Lot 5 : liste « À revoir » conservée dans le navigateur (settings.atelierReview, une liste d’identifiants par
   activité) : un élément y entre quand il est jugé « à revoir » et en sort quand il est réussi ; l’option
   « Seulement mes éléments à revoir » tire la séance dans cette liste, toutes leçons confondues.
   La séance reste en mémoire pendant la visite ; les réglages sont conservés dans settings.atelier. */
const AtelierView=(()=>{
  const ACTIVITIES=[
    {id:'traduire',title:'Traduire',text:'Les phrases d’exercice et les répliques des leçons : traduire, puis comparer avec la réponse.',ready:true},
    {id:'mots',title:'Mots',text:'Le vocabulaire et les expressions (méthode, quotidien, familières), en cartes à retourner.',ready:true},
    {id:'ecouter',title:'Écouter',text:'Les répliques des dialogues, à l’oreille : dictée ou compréhension, avant de révéler le texte.',ready:true},
    {id:'grammaire',title:'Grammaire',text:'Les QCM des fiches, des phrases à trous et des phrases à remettre dans l’ordre.',ready:true}
  ];
  const COUNTS=[10,20,30];
  const WORDS={
    vocabulaire:{title:'Vocabulaire des leçons',lessons:true,categoryLabel:'Nature'},
    expressions:{title:'Expressions de la méthode',lessons:true},
    quotidien:{title:'Expressions du quotidien (hors méthode)',lessons:false,categoryLabel:'Catégorie'},
    familier:{title:'Expressions familières (hors méthode)',lessons:false,categoryLabel:'Catégorie'}
  };
  const LISTEN={dictee:'Dictée : écrire l’italien entendu',sens:'Compréhension : donner le sens en français'};
  const SOURCES={exercices:'Exercices',dialogues:'Dialogues',tous:'Les deux'};
  const GRAMMAR={qcm:'QCM des fiches',trous:'Phrases à trous',ordre:'Phrases à remettre dans l’ordre'};
  const ORDER_MAX=10;   // au-delà, le passage est trop long pour être remis en ordre confortablement
  const familyLabel=f=>f==='Premières phrases'?'Construire une phrase simple':f;
  let session=null;      // {items,index,typed,revealed,verdicts,finished}
  let editing=false;     // réglages affichés pendant une séance

  const lessonNumber=id=>Number(String(id).replace(/^N/,''));
  function prefs(){
    const p={activity:'traduire',mode:'upto',from:1,to:10,count:10,direction:'fr-it',source:'exercices',words:'vocabulaire',wordCategory:'',autoplay:true,listen:'dictee',grammar:'qcm',sheets:'all',grammarAllLessons:true,reviewOnly:false,...(settings.atelier||{})};
    if(!COUNTS.includes(Number(p.count)))p.count=10;
    if(!WORDS[p.words])p.words='vocabulaire';
    if(!LISTEN[p.listen])p.listen='dictee';
    if(!SOURCES[p.source])p.source='exercices';
    if(!GRAMMAR[p.grammar])p.grammar='qcm';
    if(p.sheets!=='all'&&!sheets().some(f=>f.id===p.sheets||'fam:'+f.famille===p.sheets))p.sheets='all';
    if(!ACTIVITIES.some(a=>a.id===p.activity&&a.ready))p.activity='traduire';
    return p;
  }
  function setPrefs(change){settings.atelier={...prefs(),...change};save();}

  // Toutes les phrases d’exercice : lignes T01, T02… (T00 est le titre « Esercizio 1 – Traducete »).
  function exercises(){
    return (data.phrases||[]).filter(p=>/^T\d+$/.test(p.Ligne)&&p.Ligne!=='T00').map(p=>({id:`${p['Leçon']}-${p.Ligne}`,lesson:p['Leçon'],line:p.Ligne,it:p.Italien,fr:p['Français'],note:p.Note_pedagogique||'',href:`#lecons/${p['Leçon']}/${p.Ligne}`,ref:`Leçon ${lessonNumber(p['Leçon'])} · ${p.Ligne}`}));
  }
  // Répliques des dialogues : lignes S01, S02… (S00 est le titre de la leçon).
  function dialogues(){
    return (data.phrases||[]).filter(p=>/^S\d+$/.test(p.Ligne)&&p.Ligne!=='S00'&&p.Italien&&p['Français']).map(p=>({id:`${p['Leçon']}-${p.Ligne}`,lesson:p['Leçon'],line:p.Ligne,it:p.Italien,fr:p['Français'],note:p.Note_pedagogique||'',href:`#lecons/${p['Leçon']}/${p.Ligne}`,ref:`Leçon ${lessonNumber(p['Leçon'])} · ${p.Ligne}`}));
  }
  // Traduire : phrases d’exercice, répliques des dialogues, ou les deux (exercices puis dialogues, dans l’ordre des leçons).
  function translatable(source){return source==='dialogues'?dialogues():source==='tous'?[...exercises(),...dialogues()]:exercises();}
  // Grammaire : fiches dans leur ordre ; QCM tels quels ; exemples avec la position du passage ciblé.
  function sheets(){return [...(data.grammaire?.fiches||[])].sort((a,b)=>(a.ordre??0)-(b.ordre??0));}
  const lessonLink=src=>{const m=String(src||'').match(/^(N\d+)-([ST]\d+)$/);return m?{lesson:m[1],href:`#lecons/${m[1]}/${m[2]}`,ref:`Leçon ${lessonNumber(m[1])} · ${m[2]}`}:null;};
  function grammarItems(kind){
    const out=[];
    for(const f of sheets()){
      const base={sheet:f.id,family:f.famille,sheetTitle:f.titre,sheetHref:`#grammaire/${f.id}`};
      if(kind==='qcm'){(f.exercices||[]).forEach((q,i)=>{const good=q.options.find(o=>o.id===q.bonne_reponse);if(good)out.push({...base,id:`${f.id}-q${i+1}`,kind,q,lessons:f.lecons||[],it:good.it,fr:q.consigne,href:base.sheetHref,ref:`Grammaire · ${f.titre}`});});continue;}
      (f.exemples||[]).forEach((e,i)=>{
        const target=e.cible?.it||'',start=String(e.it).toLowerCase().indexOf(target.toLowerCase()),link=lessonLink(e.source);
        if(!target||start<0||!link)return;
        const words=target.split(/\s+/).filter(Boolean);
        if(kind==='ordre'&&(words.length<2||words.length>ORDER_MAX))return;
        out.push({...base,id:`${f.id}-e${i+1}`,kind,it:e.it,fr:e.fr,target:e.it.slice(start,start+target.length),targetFr:e.cible.fr||'',before:e.it.slice(0,start),after:e.it.slice(start+target.length),comment:e.commentaire||'',words:e.it.slice(start,start+target.length).split(/\s+/).filter(Boolean),...link});
      });
    }
    return out;
  }
  function sheetFilter(list,p){return p.sheets==='all'?list:list.filter(x=>x.sheet===p.sheets||'fam:'+x.family===p.sheets);}
  function sheetsLabel(p){
    if(p.sheets==='all')return 'toutes les fiches';
    if(p.sheets.startsWith('fam:'))return `famille : ${familyLabel(p.sheets.slice(4))}`;
    const f=sheets().find(x=>x.id===p.sheets);return f?`fiche : ${f.titre}`:'';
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
  // Liste « À revoir » persistante. En Grammaire, la clé porte le type d’exercice (trous et ordre partagent les exemples).
  const reviewKey=item=>item.kind?`${item.kind}:${item.id}`:item.id;
  function reviewList(activity){const all=settings.atelierReview||{};return Array.isArray(all[activity])?all[activity]:[];}
  function remember(activity,item,verdict){
    const key=reviewKey(item),list=reviewList(activity).filter(k=>k!==key);
    if(verdict==='review')list.push(key);
    settings.atelierReview={...(settings.atelierReview||{}),[activity]:list};save();
  }
  // Tout le contenu de l’activité, sans périmètre : c’est là qu’on cherche les éléments à revoir.
  function everything(p){return p.activity==='mots'?words(p.words):p.activity==='ecouter'?dialogues():p.activity==='grammaire'?grammarItems(p.grammar):translatable('tous');}
  function reviewItems(p=prefs()){const keys=new Set(reviewList(p.activity));return keys.size?everything(p).filter(x=>keys.has(reviewKey(x))):[];}
  function pool(p=prefs()){
    if(p.reviewOnly){const r=reviewItems(p);if(r.length)return r;}
    if(p.activity==='grammaire'){
      const list=sheetFilter(grammarItems(p.grammar),p);if(p.grammarAllLessons!==false)return list;
      // Leçons choisies : trous et remise en ordre d'après la leçon de leur exemple ; QCM d'après les leçons que cite la fiche.
      const b=bounds(p);if(!b.ok)return [];const inB=id=>{const n=lessonNumber(id);return n>=b.lo&&n<=b.hi;};
      return list.filter(x=>x.lessons?x.lessons.some(inB):inB(x.lesson));
    }
    if(p.activity==='mots'){
      const w=WORDS[p.words],list=words(p.words).filter(x=>!p.wordCategory||x.category===p.wordCategory);
      if(!w.lessons)return list;
      const b=bounds(p);if(!b.ok)return [];
      return list.filter(x=>{const n=lessonNumber(x.lesson);return n>=b.lo&&n<=b.hi;});
    }
    const b=bounds(p);if(!b.ok)return [];
    return (p.activity==='ecouter'?dialogues():translatable(p.source)).filter(x=>{const n=lessonNumber(x.lesson);return n>=b.lo&&n<=b.hi;});
  }
  const spoken=t=>String(t).replace(/\s*\([^)]*\)/g,'').trim();
  function shuffle(list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  // Ligne de contexte de la séance : ce qu’on travaille, figé au lancement.
  function describe(p){
    const act=ACTIVITIES.find(a=>a.id===p.activity),parts=[act?act.title:''];
    if(p.reviewOnly&&reviewItems(p).length){
      if(p.activity==='mots')parts.push(WORDS[p.words].title.replace(/\s*\(hors méthode\)/,''));
      if(p.activity==='grammaire')parts.push(GRAMMAR[p.grammar]);
      if(p.activity==='ecouter')parts.push(p.listen==='dictee'?'dictée':'compréhension');
      parts.push('mes éléments à revoir');
      if(p.activity==='traduire'||p.activity==='mots')parts.push(p.direction==='fr-it'?'français → italien':'italien → français');
      return parts.join(' · ');
    }
    const lessonsText=()=>{const b=bounds(p);return p.mode==='one'?`leçon ${b.lo}`:`leçons ${b.lo} à ${b.hi}`;};
    if(p.activity==='mots'){
      const w=WORDS[p.words];parts.push(w.title.replace(/\s*\(hors méthode\)/,'')+(w.lessons?'':' (hors méthode)'));
      if(p.wordCategory)parts.push(`${w.categoryLabel.toLowerCase()} : ${p.wordCategory}`);
      if(w.lessons)parts.push(lessonsText());
    }else parts.push(lessonsText());
    if(p.activity==='grammaire')return [parts[0],GRAMMAR[p.grammar],sheetsLabel(p),p.grammarAllLessons===false?lessonsText():''].filter(Boolean).join(' · ');
    if(p.activity==='ecouter')parts.push(p.listen==='dictee'?'dictée':'compréhension');
    else{if(p.activity==='traduire')parts.splice(1,0,p.source==='dialogues'?'répliques des dialogues':p.source==='tous'?'exercices et dialogues':'phrases d’exercice');parts.push(p.direction==='fr-it'?'français → italien':'italien → français');}
    return parts.filter(Boolean).join(' · ');
  }
  function start(items,label){
    const p=prefs();
    session={items,label:label||describe(p),activity:p.activity,direction:p.direction,listen:p.listen,grammar:p.grammar,index:0,heard:new Set(),choice:new Map(),tiles:new Map(),order:new Map(),typed:new Map(),revealed:new Set(),verdicts:new Map(),auto:new Map(),finished:false};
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
  // Panneau de choix : cartes de couleur par activité (bande à gauche pour celle choisie), puis trois accordéons
  // dans la teinte de l'activité (contenu, périmètre, séance) ; les choix courts sont des pastilles à cocher.
  const SHORT={traduire:'Exercices et dialogues à traduire',mots:'Cartes à retourner',ecouter:'Répliques à l’oreille',grammaire:'QCM, trous, remise en ordre'};
  function activityCards(p){
    return `<div class="atelier-tabs" role="radiogroup" aria-label="Activité">${ACTIVITIES.map(a=>`<label class="atelier-tab atelier-${a.id}"><input type="radio" name="atelier-activity" value="${a.id}" ${p.activity===a.id?'checked':''} ${a.ready?'':'disabled'}><span class="atelier-tab-title">${esc(a.title)}</span><span class="atelier-tab-text">${esc(SHORT[a.id]||a.text)}</span></label>`).join('')}</div>`;
  }
  function pills(name,label,options,current,extra=''){
    return `<fieldset class="atelier-field" id="${name}"><legend>${esc(label)}</legend><div class="atelier-pills">${options.map(([v,t,n])=>`<label class="atelier-pill"><input type="radio" name="${name}" value="${esc(v)}" ${String(current)===String(v)?'checked':''}><span>${esc(t)}${n!=null?`<small>${n}</small>`:''}</span></label>`).join('')}</div>${extra}</fieldset>`;
  }
  // Groupes en accordéons, comme dans les Réglages (3 décembre 2026, demande de CilMac) : ouverts par défaut ;
  // un groupe replié affiche le choix en cours sur sa ligne. L'état replié survit aux changements de réglage.
  const folded=new Set();
  const group=(key,title,body,wide=false)=>`<details class="atelier-acc ${wide?'is-wide':''}" data-acc="${key}" ${folded.has(key)?'':'open'}><summary><h3>${esc(title)}</h3><span class="atelier-acc-sum"></span></summary><div class="atelier-acc-body">${body}</div></details>`;
  // Résumé d'un groupe : les pastilles cochées (sans leur compteur), les leçons choisies, les options cochées.
  function fillSums(root){
    if(typeof root?.querySelectorAll!=='function')return;
    const txt=s=>[...s.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
    const num=id=>root.querySelector('#'+id)?.value;
    const CHECKS={'atelier-autoplay':'lecture automatique','atelier-review-only':'à revoir seulement'};
    root.querySelectorAll('.atelier-acc').forEach(d=>{
      const parts=[];
      d.querySelectorAll('.atelier-acc-body input[type=radio]:checked+span').forEach(s=>{
        const name=s.previousElementSibling.name,t=txt(s);
        if(name==='atelier-mode')parts.push(t==='Une seule'?`leçon ${num('atelier-from')}`:t==='Une plage'?`leçons ${num('atelier-from')} à ${num('atelier-to')}`:`leçons 1 à ${num('atelier-to')}`);
        else parts.push(name==='atelier-count'?`${t} questions`:t);
      });
      d.querySelectorAll('.atelier-acc-body select:not(#atelier-from):not(#atelier-to)').forEach(x=>parts.push(x.selectedOptions[0]?.textContent.trim()||''));
      d.querySelectorAll('.atelier-acc-body input[type=checkbox]:checked').forEach(x=>parts.push(CHECKS[x.id]||''));
      d.querySelector('.atelier-acc-sum').textContent=parts.filter(Boolean).join(' · ');
    });
  }
  function lessonsGroup(p,before=''){
    const b=bounds(p);
    return before+pills('atelier-mode','Leçons',[['one','Une seule'],['upto','De la 1re à…'],['range','Une plage']],p.mode,
      `<div class="atelier-lesson-selects">${p.mode!=='upto'?`<label>${p.mode==='one'?'Leçon':'De'} <select id="atelier-from">${lessonOptions(p.from)}</select></label>`:''}${p.mode!=='one'?`<label>${p.mode==='upto'?'Jusqu’à':'À'} <select id="atelier-to">${lessonOptions(p.to)}</select></label>`:''}</div>${b.ok?'':'<p class="atelier-available is-error">La première leçon doit précéder la dernière.</p>'}`);
  }
  function settingsPanel(){
    const p=prefs(),mots=p.activity==='mots',listen=p.activity==='ecouter',gram=p.activity==='grammaire',w=WORDS[p.words],useLessons=(!mots||w.lessons)&&(!gram||p.grammarAllLessons===false);
    const b=useLessons&&!(p.reviewOnly&&reviewItems(p).length)?bounds(p):{ok:true},n=pool(p).length;
    const unit=gram?(p.grammar==='qcm'?['question disponible','questions disponibles']:['phrase disponible','phrases disponibles']):mots?['carte disponible','cartes disponibles']:listen?['réplique disponible','répliques disponibles']:p.source==='dialogues'?['réplique disponible','répliques disponibles']:p.source==='tous'?['phrase disponible','phrases disponibles']:['phrase d’exercice disponible','phrases d’exercice disponibles'];
    const cats=mots&&w.categoryLabel?wordCategories(p.words):[];
    const status=!b.ok?'La première leçon doit précéder la dernière.':n?`${n} ${unit[n>1?1:0]}${n<p.count?` : la séance en comptera ${n}`:''}.`:mots?'Aucune carte pour ces réglages.':gram?'Aucun exercice pour ces réglages.':listen?'Aucune réplique dans ces leçons.':p.source==='exercices'?'Aucune phrase d’exercice dans ces leçons.':'Aucune phrase dans ces leçons.';
    let content='',scope='';
    if(p.activity==='traduire'){
      content=pills('atelier-source','Phrases',Object.entries(SOURCES).map(([k,t])=>[k,t,pool({...p,source:k,reviewOnly:false}).length]),p.source,`<p class="atelier-hint">${p.source==='dialogues'?'Les 1 382 répliques des dialogues des leçons, avec leur traduction.':p.source==='tous'?'Les 430 phrases d’exercice et les 1 382 répliques des dialogues.':'Les 430 phrases d’exercice des leçons (« Esercizio 1 – Traducete »), avec leur traduction.'}</p>`)+pills('atelier-direction','Sens',[['fr-it','Français → italien'],['it-fr','Italien → français']],p.direction);
    }else if(mots){
      content=pills('atelier-words','Collection',Object.entries(WORDS).map(([k,x])=>[k,x.title.replace(/\s*\(hors méthode\)/,''),pool({...p,words:k,wordCategory:''}).length]),p.words)
        +(cats.length?`<label class="atelier-select">${w.categoryLabel} <select id="atelier-word-category"><option value="">Toutes</option>${cats.map(c=>`<option value="${esc(c)}" ${p.wordCategory===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label>`:'')
        +pills('atelier-direction','Sens',[['fr-it','Français → italien'],['it-fr','Italien → français']],p.direction);
    }else if(listen){
      content=pills('atelier-listen','Exercice',[['dictee','Dictée'],['sens','Compréhension']],p.listen,`<p class="atelier-hint">${p.listen==='dictee'?'Tu écris l’italien que tu entends.':'Tu donnes le sens en français de ce que tu entends.'}</p>`);
    }else{
      const fam=p.sheets==='all'?'':p.sheets.startsWith('fam:')?p.sheets.slice(4):(sheets().find(f=>f.id===p.sheets)||{}).famille||'';
      content=pills('atelier-grammar','Exercice',Object.entries(GRAMMAR).map(([k,t])=>[k,t,pool({...p,grammar:k}).length]),p.grammar);
      const families=[...new Set(sheets().map(f=>f.famille))];
      scope=pills('atelier-sheets','Famille de fiches',[['all','Toutes',pool({...p,sheets:'all'}).length],...families.map(f=>['fam:'+f,familyLabel(f),pool({...p,sheets:'fam:'+f}).length])],fam?'fam:'+fam:'all')
        +(fam?pills('atelier-sheet','Fiche',[['fam:'+fam,'Toute la famille'],...sheets().filter(f=>f.famille===fam).map(f=>[f.id,f.titre,pool({...p,sheets:f.id}).length])],p.sheets):'');
    }
    const nReview=reviewItems({...p,reviewOnly:true}).length,useReview=p.reviewOnly&&nReview>0;
    const reviewBox=nReview?`<div class="atelier-review-option"><label class="atelier-check"><input type="checkbox" id="atelier-review-only" ${useReview?'checked':''}> Seulement mes éléments à revoir <span class="atelier-review-count">${nReview}</span></label><button type="button" class="atelier-link-button" data-atelier="clear-review">Vider la liste</button></div>`:'';
    const reviewHint=`<p class="atelier-hint">Tu travailles tes ${nReview} élément${nReview>1?'s':''} à revoir${gram?' de cet exercice':mots?' de cette collection':''}, toutes ${gram?'fiches et toutes leçons':'leçons'} confondues : ce choix ne s’applique pas.</p>`;
    if(useReview&&gram)scope=reviewHint;
    // Bandeau Leçons commun aux quatre activités (6 décembre 2026, demande de CilMac), sous le choix de l'activité.
    const allBox=gram?`<label class="atelier-check atelier-all-lessons"><input type="checkbox" id="atelier-gram-all" ${p.grammarAllLessons!==false?'checked':''}> Toutes les leçons</label>`:'';
    const band=useReview?`<div class="atelier-band-off"><strong>Leçons</strong>${reviewHint}</div>`
      :mots&&!w.lessons?'<div class="atelier-band-off"><strong>Leçons</strong><p class="atelier-hint">Collection hors méthode : le choix des leçons ne s’applique pas, choisis plutôt une catégorie.</p></div>'
      :gram&&p.grammarAllLessons!==false?`<div class="atelier-band-off"><strong>Leçons</strong>${allBox}<p class="atelier-hint">Décoche pour ne garder que les exercices liés à certaines leçons.</p></div>`
      :lessonsGroup(p)+(gram?allBox+(p.grammar==='qcm'?'<p class="atelier-hint">QCM : questions des fiches que citent ces leçons (filtre approximatif, les questions ne viennent pas d’une phrase de leçon).</p>':''):'');
    const session_=`${reviewBox}<div class="atelier-session-row">${pills('atelier-count','Nombre de questions',COUNTS.map(c=>[c,String(c)]),p.count)}
      <label class="atelier-check"><input type="checkbox" id="atelier-autoplay" ${p.autoplay?'checked':''}> ${listen?'Lancer l’écoute à chaque réplique':'Lire l’italien automatiquement'}</label></div>`;
    return `<section class="panel atelier-setup is-${p.activity}" aria-labelledby="atelier-setup-title">
      <h2 id="atelier-setup-title" tabindex="-1">Que veux-tu travailler ?</h2>
      ${activityCards(p)}
      <section class="atelier-lessons-band" aria-label="Leçons">${band}</section>
      <div class="atelier-config">
        <div class="atelier-groups">
          ${group('contenu','Contenu',content,true)}
          ${gram?group('perimetre','Fiches',scope,true):''}
          ${group('seance','Séance',session_,true)}
        </div>
        <div class="atelier-launch">
          <p class="atelier-recap"><span class="eyebrow">Ta séance</span>${b.ok&&n?esc(describe(p)):''}<span class="atelier-available ${b.ok&&n?'':'is-error'}" role="status">${status}</span></p>
          <div class="atelier-actions">
            ${session&&!session.finished?'<button type="button" data-atelier="resume">Revenir à ma séance</button>':''}
            <button type="button" class="atelier-primary" data-atelier="start" ${b.ok&&n?'':'disabled'}>${session&&!session.finished?'Nouvelle séance':'Commencer'} →</button>
          </div>
        </div>
      </div>
    </section>`;
  }

  const dirBadge=toIt=>`<span class="atelier-dir">${toIt?'Français → italien':'Italien → français'}</span>`;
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
    return `<section class="panel atelier-question atelier-traduire" aria-labelledby="atelier-q-title">
      <div class="atelier-progress"><span id="atelier-q-title" tabindex="-1">Phrase ${s.index+1} sur ${s.items.length}</span><span class="atelier-bar" aria-hidden="true"><span style="width:${Math.round(100*s.index/s.items.length)}%"></span></span></div>
      <p class="atelier-context">${esc(s.label)}</p>
      <div class="atelier-card dir-${s.direction}">${dirBadge(toIt)}
        <p class="eyebrow">${toIt?'Traduis en italien':'Traduis en français'}</p>
        ${prompt}
      </div>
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
    return `<section class="panel atelier-question atelier-word atelier-mots" aria-labelledby="atelier-q-title">
      <div class="atelier-progress"><span id="atelier-q-title" tabindex="-1">Carte ${s.index+1} sur ${s.items.length}</span><span class="atelier-bar" aria-hidden="true"><span style="width:${Math.round(100*s.index/s.items.length)}%"></span></span></div>
      <p class="atelier-context">${esc(s.label)}</p>
      <div class="atelier-card dir-${s.direction}">${dirBadge(toIt)}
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

  // Écouter : la réplique est entendue sans le texte ; on écrit (facultatif) puis on révèle.
  function listenQuestion(){
    const s=session,item=s.items[s.index],shown=s.revealed.has(s.index),typed=s.typed.get(s.index)||'',verdict=s.verdicts.get(s.index),dictee=s.listen==='dictee';
    const expected=dictee?item.it:item.fr;
    let answer='';
    if(shown){
      const c=typed.trim()?compare(typed,expected):null;
      answer=`<div class="atelier-answer">
        <p class="eyebrow">La réplique</p>
        <p class="atelier-solution">${italian(item.it)}</p>
        <p class="atelier-solution" lang="fr">${esc(item.fr)}</p>
        ${c?`<div class="atelier-compare">${c.same?`<p class="atelier-same">${dictee?'Tous tes mots correspondent à la réplique.':'Tous tes mots correspondent à la traduction de la leçon.'}</p>`:`<p><span class="atelier-compare-label">Ta réponse</span> <span lang="${dictee?'it':'fr'}">${marked(typed,c.typed,'atelier-extra')}</span></p><p><span class="atelier-compare-label">La leçon</span> <span lang="${dictee?'it':'fr'}">${marked(expected,c.expected,'atelier-missing')}</span></p><p class="atelier-hint">${dictee?'Surligné : les mots qui diffèrent (les accents comptent).':'Surligné : les mots qui diffèrent. Un autre sens bien formulé peut être juste aussi.'}</p>`}</div>`:''}
        ${item.note?`<p class="atelier-note">${esc(item.note)}</p>`:''}
        <p><a class="result-link" href="${esc(item.href)}">Voir dans la leçon ${lessonNumber(item.lesson)} · ${esc(item.line)}</a></p>
        ${dictee?autoNote(s,'J’avais compris'):''}<div class="atelier-verdict" role="group" aria-label="Ton estimation">
          <button type="button" data-atelier="known" aria-pressed="${verdict==='known'}">J’avais compris</button>
          <button type="button" data-atelier="review" aria-pressed="${verdict==='review'}">À revoir</button>
        </div>
      </div>`;
    }
    return `<section class="panel atelier-question atelier-listen atelier-ecouter" aria-labelledby="atelier-q-title">
      <div class="atelier-progress"><span id="atelier-q-title" tabindex="-1">Réplique ${s.index+1} sur ${s.items.length}</span><span class="atelier-bar" aria-hidden="true"><span style="width:${Math.round(100*s.index/s.items.length)}%"></span></span></div>
      <p class="atelier-context">${esc(s.label)}</p>
      <div class="atelier-card">
        <p class="eyebrow">${dictee?'Écoute, puis écris ce que tu entends':'Écoute, puis dis ce que ça veut dire'}</p>
        <div class="atelier-listen-buttons">
          <button type="button" class="atelier-primary" data-atelier="listen">▶ ${s.heard?.has(s.index)?'Réécouter':'Écouter'}</button>
          <button type="button" data-atelier="listen-slow">▶ Plus lentement</button>
        </div>
      </div>
      <label class="atelier-typed-label" for="atelier-typed">${dictee?'Ce que tu entends':'Ce que tu comprends'} <span class="muted">(facultatif : tu peux aussi répondre de tête)</span></label>
      <textarea id="atelier-typed" rows="2" ${dictee?'lang="it" spellcheck="false"':'lang="fr"'} ${shown?'readonly':''}>${esc(typed)}</textarea>
      ${shown?answer:'<div class="atelier-actions"><button type="button" class="atelier-primary" data-atelier="reveal">Révéler le texte</button></div>'}
      <div class="atelier-nav">
        <button type="button" data-atelier="prev" ${s.index?'':'disabled'}>← Précédente</button>
        <button type="button" data-atelier="settings">Changer de réglages</button>
        <button type="button" data-atelier="next">${s.index+1<s.items.length?'Suivante →':'Terminer'}</button>
      </div>
    </section>`;
  }

  // Grammaire : QCM (corrigé par le site), phrase à trous (estimation), remise en ordre (corrigée par le site).
  function grammarQuestion(){
    const s=session,item=s.items[s.index],shown=s.revealed.has(s.index),verdict=s.verdicts.get(s.index);
    const links=`<p class="atelier-links">${item.kind==='qcm'?'':`<a class="result-link" href="${esc(item.href)}">Voir dans la leçon · ${esc(item.ref)}</a>`}<a class="result-link" href="${esc(item.sheetHref)}">Voir la fiche · ${esc(item.sheetTitle)}</a></p>`;
    const autoVerdict=shown?`<p class="atelier-result ${verdict==='known'?'is-good':'is-bad'}">${verdict==='known'?'✓ Juste : compté comme réussi.':'✗ Compté à revoir.'}</p>`:'';
    let card='',body='',answer='';
    if(item.kind==='qcm'){
      const chosen=s.choice.get(s.index),good=item.q.bonne_reponse;
      card=`<p class="eyebrow">QCM de la fiche</p><p class="atelier-prompt" lang="fr">${esc(item.q.consigne)}</p>`;
      body=`<div class="atelier-choices" role="group" aria-label="Choix">${item.q.options.map(o=>`<button type="button" class="atelier-choice ${shown?(o.id===good?'is-good':o.id===chosen?'is-bad':''):''}" data-atelier="choose" data-arg="${esc(o.id)}" ${shown?'disabled':''} aria-pressed="${o.id===chosen}"><span lang="it">${esc(o.it)}</span>${shown?`<span class="atelier-choice-fr" lang="fr">${esc(o.fr)}</span>`:''}</button>`).join('')}</div>`;
      if(shown)answer=`<div class="atelier-answer">${autoVerdict}<p class="eyebrow">La bonne réponse</p><p class="atelier-solution">${italian(item.it)}</p>${item.q.explication?`<p class="atelier-note">${esc(item.q.explication)}</p>`:''}${links}</div>`;
    }else{
      const gap=item.kind==='ordre'?(s.order.get(s.index)||[]).map(k=>`<button type="button" class="atelier-tile is-placed" data-atelier="untile" data-arg="${k}" ${shown?'disabled':''} lang="it">${esc(s.tiles.get(s.index)[k])}</button>`).join(' ')||'…':'…';
      card=`<p class="eyebrow">${item.kind==='ordre'?'Remets les mots du passage dans l’ordre':'Complète la phrase de la leçon'}</p>
        <p class="atelier-prompt atelier-gap-sentence" lang="it">${esc(item.before)}<span class="atelier-gap">${gap}</span>${esc(item.after)}</p>
        <p class="atelier-gap-fr" lang="fr">${esc(item.fr)}</p>${item.targetFr?`<p class="atelier-card-hint">Le passage : « ${esc(item.targetFr)} »</p>`:''}`;
      if(item.kind==='ordre'){
        const used=new Set(s.order.get(s.index)||[]),tiles=s.tiles.get(s.index);
        body=shown?'':`<div class="atelier-tiles" role="group" aria-label="Mots à placer">${tiles.map((w,k)=>used.has(k)?'':`<button type="button" class="atelier-tile" data-atelier="tile" data-arg="${k}" lang="it">${esc(w)}</button>`).join('')}</div><div class="atelier-actions"><button type="button" data-atelier="untile-all" ${used.size?'':'disabled'}>Effacer</button></div>`;
      }else{
        const typed=s.typed.get(s.index)||'';
        body=`<label class="atelier-typed-label" for="atelier-typed">Le passage manquant <span class="muted">(facultatif : tu peux aussi répondre de tête)</span></label><textarea id="atelier-typed" rows="1" lang="it" spellcheck="false" ${shown?'readonly':''}>${esc(typed)}</textarea>${shown?'':'<div class="atelier-actions"><button type="button" class="atelier-primary" data-atelier="reveal">Voir la réponse</button></div>'}`;
      }
      if(shown){
        let check='';
        if(item.kind==='trous'){const typed=s.typed.get(s.index)||'';const c=typed.trim()?compare(typed,item.target):null;
          if(c)check=`<div class="atelier-compare">${c.same?'<p class="atelier-same">Tous tes mots correspondent au passage.</p>':`<p><span class="atelier-compare-label">Ta réponse</span> <span lang="it">${marked(typed,c.typed,'atelier-extra')}</span></p><p><span class="atelier-compare-label">La leçon</span> <span lang="it">${marked(item.target,c.expected,'atelier-missing')}</span></p><p class="atelier-hint">Surligné : les mots qui diffèrent (les accents comptent).</p>`}</div>`;}
        answer=`<div class="atelier-answer">${item.kind==='ordre'?autoVerdict:''}<p class="eyebrow">La phrase de la leçon</p><p class="atelier-solution">${italian(item.it)}</p><p class="atelier-target">Le passage : <strong lang="it">${esc(item.target)}</strong></p>${check}${item.comment?`<p class="atelier-note">${esc(item.comment)}</p>`:''}${links}
          ${item.kind==='trous'?`${autoNote(s,'Je savais')}<div class="atelier-verdict" role="group" aria-label="Ton estimation"><button type="button" data-atelier="known" aria-pressed="${verdict==='known'}">Je savais</button><button type="button" data-atelier="review" aria-pressed="${verdict==='review'}">À revoir</button></div>`:''}</div>`;
      }
    }
    return `<section class="panel atelier-question atelier-grammar atelier-grammaire" aria-labelledby="atelier-q-title">
      <div class="atelier-progress"><span id="atelier-q-title" tabindex="-1">${item.kind==='qcm'?'Question':'Phrase'} ${s.index+1} sur ${s.items.length}</span><span class="atelier-bar" aria-hidden="true"><span style="width:${Math.round(100*s.index/s.items.length)}%"></span></span></div>
      <p class="atelier-context">${esc(s.label)}</p>
      <div class="atelier-card">${card}<p class="atelier-card-hint">${esc(item.sheetTitle)}</p></div>
      ${body}${answer}
      <div class="atelier-nav">
        <button type="button" data-atelier="prev" ${s.index?'':'disabled'}>← Précédente</button>
        <button type="button" data-atelier="settings">Changer de réglages</button>
        <button type="button" data-atelier="next">${s.index+1<s.items.length?'Suivante →':'Terminer'}</button>
      </div>
    </section>`;
  }

  function summary(){
    const s=session,known=s.items.filter((_,i)=>s.verdicts.get(i)==='known'),review=s.items.filter((_,i)=>s.verdicts.get(i)==='review'),skipped=s.items.length-known.length-review.length;
    const mots=s.activity==='mots',listen=s.activity==='ecouter',gram=s.activity==='grammaire';
    return `<section class="panel atelier-summary atelier-${s.activity}" aria-labelledby="atelier-sum-title">
      <h2 id="atelier-sum-title" tabindex="-1">Séance terminée</h2>
      <p class="atelier-context">${esc(s.label)}</p>
      <ul class="atelier-tally"><li class="is-known"><strong>${known.length}</strong> ${listen?'compris':gram&&s.grammar!=='trous'?'réussi':'je savais'}</li><li class="is-review"><strong>${review.length}</strong> à revoir</li>${skipped?`<li class="is-skip"><strong>${skipped}</strong> sans réponse</li>`:''}</ul>
      <p class="muted">${gram?(s.grammar==='trous'?'Ce bilan reprend ton estimation.':'Ce bilan reprend les corrections du site.'):mots?'Ce bilan reprend ton estimation.':listen?'Ce bilan reprend ton estimation : le site ne juge pas tes réponses.':'Ce bilan reprend ton estimation : le site ne juge pas les traductions.'}</p>
      ${review.length?`<div class="atelier-review-block"><h3>À revoir <span class="atelier-review-count">${review.length}</span></h3><ul class="atelier-review-list">${review.map(x=>`<li><p>${italian(x.it,spoken(x.it))}</p><p class="fr" lang="fr">${esc(x.fr)}</p><a class="result-link" href="${esc(x.href)}">${esc(x.ref)}</a></li>`).join('')}</ul></div>`:''}
      <div class="atelier-actions">
        ${review.length?`<button type="button" class="atelier-primary" data-atelier="again-review">Reprendre les ${mots?'cartes':listen?'répliques':gram&&s.grammar==='qcm'?'questions':'phrases'} à revoir</button>`:''}
        <button type="button" ${review.length?'':'class="atelier-primary"'} data-atelier="start">Nouvelle séance</button>
        <button type="button" data-atelier="settings">Changer de réglages</button>
      </div>
    </section>`;
  }

  function inner(){
    if(!session||editing)return settingsPanel();
    return session.finished?summary():session.activity==='mots'?wordQuestion():session.activity==='ecouter'?listenQuestion():session.activity==='grammaire'?grammarQuestion():question();
  }
  function render(){
    return `<div class="atelier">${intro('Atelier','Pratiquer à partir des leçons et des expressions du carnet, chaque élément relié à sa source.','PRATIQUER',false,'atelier')}<div id="atelier-root">${inner()}</div></div>`;
  }
  function update(focus){
    if(session&&!session.finished&&!editing&&session.activity==='grammaire')prepareTiles();
    const root=document.querySelector('#atelier-root');if(!root)return;
    root.innerHTML=inner();
    fillSums(root);
    if(focus){const el=root.querySelector(focus);if(el){el.focus({preventScroll:true});el.closest('section')?.scrollIntoView({block:'nearest'});}}
  }
  function afterRender(){fillSums(document.querySelector('#atelier-root'));}

  // Lecture automatique : l’italien est lu dès qu’il devient visible (question en italien, ou réponse retournée en italien).
  function sayVisible(onReveal=false){
    if(!session||session.finished||editing||!prefs().autoplay||typeof speak!=='function')return;
    if(session.activity==='ecouter'){if(!onReveal&&!session.revealed.has(session.index))listen();return;}
    if(session.activity==='grammaire'){if(onReveal||session.revealed.has(session.index))speak(spoken(session.items[session.index].it));return;}
    const item=session.items[session.index],toIt=session.direction==='fr-it';
    if(onReveal?toIt:(!toIt||session.revealed.has(session.index)))speak(spoken(item.it));
  }
  // Écoute d’une réplique ; « Plus lentement » lit aux trois quarts de la vitesse réglée (au moins 0,5).
  function listen(slow=false){
    if(!session||typeof speak!=='function')return;
    const text=session.items[session.index].it;
    if(slow&&typeof LessonAudio!=='undefined')LessonAudio.play([{text,rate:Math.max(.5,Number(settings.rate||1)*.75)}]);
    else speak(text);
    if(!session.heard.has(session.index)){session.heard.add(session.index);const b=document.querySelector('[data-atelier="listen"]');if(b)b.textContent='▶ Réécouter';}
  }
  function storeTyped(){const t=document.querySelector('#atelier-typed');if(session&&t&&!t.readOnly)session.typed.set(session.index,t.value);}
  function go(delta){
    storeTyped();
    const next=session.index+delta;
    if(next>=session.items.length){session.finished=true;update('#atelier-sum-title');return;}
    session.index=Math.max(0,next);update('#atelier-q-title');sayVisible();
  }
  // Remise en ordre : mots mélangés une fois par phrase (jamais dans l’ordre d’origine quand c’est possible).
  function prepareTiles(){
    const s=session,item=s.items[s.index];
    if(item?.kind!=='ordre'||s.tiles.has(s.index))return;
    let t=shuffle(item.words);for(let i=0;i<20&&t.join(' ')===item.words.join(' ');i++)t=shuffle(item.words);
    s.tiles.set(s.index,t);s.order.set(s.index,[]);
  }
  // Dictée et phrases à trous : une seule réponse attendue (le texte de la leçon). Si une réponse a été tapée ou dictée,
  // le site propose le verdict à la révélation (identique → réussi, sinon à revoir) ; les boutons permettent de le changer.
  function autoJudge(){
    const s=session,item=s.items[s.index],typed=(s.typed.get(s.index)||'').trim();
    const expected=s.activity==='ecouter'&&s.listen==='dictee'?item.it:s.activity==='grammaire'&&item.kind==='trous'?item.target:null;
    if(!expected||!typed||s.verdicts.has(s.index))return;
    const v=compare(typed,expected).same?'known':'review';s.auto.set(s.index,v);judge(v);
  }
  const autoNote=(s,knownLabel)=>{const v=s.auto?.get(s.index);if(!v)return '';const changed=s.verdicts.get(s.index)!==v;
    return `<p class="atelier-result atelier-auto ${s.verdicts.get(s.index)==='known'?'is-good':'is-bad'}">${changed?'Verdict changé par toi.':v==='known'?`✓ Réponse identique : compté « ${knownLabel} ».`:'✗ Des mots diffèrent : compté « À revoir ».'}${changed?'':` <span>${v==='known'?'Tu peux encore choisir « À revoir ».':`Si l’écart te paraît acceptable, choisis « ${knownLabel} ».`}</span>`}</p>`;};
  function judge(verdict){session.verdicts.set(session.index,verdict);remember(session.activity,session.items[session.index],verdict);}
  function act(action,arg){
    if(action==='clear-review'){const p=prefs();if(confirm('Vider la liste des éléments à revoir de cette activité ?')){settings.atelierReview={...(settings.atelierReview||{}),[p.activity]:[]};setPrefs({reviewOnly:false});update('#atelier-setup-title');}return;}
    if(action==='start'){
      if(session&&!session.finished&&(session.revealed.size||[...session.typed.values()].some(v=>v.trim()))&&!confirm('Remplacer la séance en cours ? Elle n’est pas terminée.'))return;
      const items=shuffle(pool()).slice(0,Number(prefs().count));if(!items.length)return;
      start(items);update('#atelier-q-title');sayVisible();return;
    }
    if(!session&&action!=='settings')return;
    if(action==='resume'){editing=false;update('#atelier-q-title');sayVisible();}
    if(action==='settings'){storeTyped();editing=true;update('#atelier-setup-title');}
    if(action==='reveal'){storeTyped();session.revealed.add(session.index);autoJudge();update('[data-atelier="known"]');sayVisible(true);}
    if(action==='known'||action==='review'){judge(action);go(1);}
    if(action==='choose'&&!session.revealed.has(session.index)){const item=session.items[session.index];session.choice.set(session.index,arg);session.revealed.add(session.index);judge(arg===item.q.bonne_reponse?'known':'review');update('.atelier-result');sayVisible(true);}
    if((action==='tile'||action==='untile'||action==='untile-all')&&!session.revealed.has(session.index)){
      const k=Number(arg),order=session.order.get(session.index)||[];
      if(action==='tile'&&!order.includes(k))order.push(k);
      if(action==='untile')order.splice(order.indexOf(k),1);
      if(action==='untile-all')order.length=0;
      const tiles=session.tiles.get(session.index),item=session.items[session.index];
      if(order.length===tiles.length){session.revealed.add(session.index);judge(order.map(i=>tiles[i]).join(' ')===item.words.join(' ')?'known':'review');update('.atelier-result');sayVisible(true);}
      else update(action==='tile'?'.atelier-tiles button':'.atelier-tiles button');
    }
    if(action==='listen')listen();
    if(action==='listen-slow')listen(true);
    if(action==='next')go(1);
    if(action==='prev')go(-1);
    if(action==='again-review'){const items=session.items.filter((_,i)=>session.verdicts.get(i)==='review');if(items.length){start(shuffle(items),`${session.label.replace(/ · reprise des éléments à revoir$/,'')} · reprise des éléments à revoir`);update('#atelier-q-title');sayVisible();}}
  }

  // Encart des Leçons (6 décembre 2026, demande de CilMac) : boutons qui ouvrent l'Atelier réglé sur une seule leçon.
  const LESSON_PRESET={traduire:{activity:'traduire',source:'exercices'},mots:{activity:'mots',words:'vocabulaire',wordCategory:''},ecouter:{activity:'ecouter'}};
  const lessonPreset=(kind,n)=>({...LESSON_PRESET[kind],mode:'one',from:n,to:n,reviewOnly:false});
  function lessonCount(kind,n){return LESSON_PRESET[kind]?pool({...prefs(),...lessonPreset(kind,n)}).length:0;}
  if(typeof document!=='undefined'){
    document.addEventListener('click',e=>{const a=e.target.closest?.('[data-atelier-lesson]');if(!a)return;const k=a.dataset.atelierLesson;
      if(k==='plage'){const [lo,hi]=String(a.dataset.lessonN).split('-').map(Number);session=null;editing=false;setPrefs({mode:'range',from:lo,to:hi,reviewOnly:false});return;}
      if(!LESSON_PRESET[k])return;session=null;editing=false;setPrefs(lessonPreset(k,Number(a.dataset.lessonN)));});
    document.addEventListener('click',e=>{const b=e.target.closest('[data-atelier]');if(!b||!b.closest('.atelier'))return;e.preventDefault();act(b.dataset.atelier,b.dataset.arg);});
    document.addEventListener('change',e=>{
      const t=e.target;if(!t.closest?.('.atelier'))return;
      if(t.id==='atelier-autoplay'){setPrefs({autoplay:t.checked});return;}
      if(t.id==='atelier-gram-all'){setPrefs({grammarAllLessons:t.checked});update('#atelier-gram-all');return;}
      if(t.id==='atelier-review-only'){setPrefs({reviewOnly:t.checked});update('#atelier-review-only');return;}
      if(t.name==='atelier-activity'){setPrefs({activity:t.value});update(`input[name="atelier-activity"][value="${t.value}"]`);return;}
      const map={'atelier-mode':'mode','atelier-from':'from','atelier-to':'to','atelier-count':'count','atelier-direction':'direction','atelier-source':'source','atelier-words':'words','atelier-word-category':'wordCategory','atelier-listen':'listen','atelier-grammar':'grammar','atelier-sheets':'sheets','atelier-sheet':'sheets'};
      const key=t.type==='radio'?t.name:t.id;
      if(!map[key])return;
      const value=['from','to','count'].includes(map[key])?Number(t.value):t.value;
      setPrefs(map[key]==='words'?{words:value,wordCategory:''}:{[map[key]]:value});
      update(t.type==='radio'?`input[name="${key}"]:checked`:'#'+t.id);
    });
    document.addEventListener('toggle',e=>{const d=e.target;if(!d.classList?.contains('atelier-acc'))return;if(d.open)folded.delete(d.dataset.acc);else folded.add(d.dataset.acc);},true);
    document.addEventListener('keydown',e=>{if(e.target.id==='atelier-typed'&&e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();act('reveal');}});
  }

  // Toutes les listes « À revoir », résolues en éléments lisibles (Réglages → Mes données).
  function reviewEntries(){
    const pools={traduire:()=>translatable('tous'),ecouter:()=>dialogues(),mots:()=>Object.keys(WORDS).flatMap(k=>words(k)),grammaire:()=>Object.keys(GRAMMAR).flatMap(k=>grammarItems(k))};
    const out={};
    for(const [activity,all] of Object.entries(pools)){
      const keys=reviewList(activity);if(!keys.length){out[activity]=[];continue;}
      const byKey=new Map(all().map(x=>[reviewKey(x),x]));
      out[activity]=keys.map(k=>byKey.get(k)).filter(Boolean).map(x=>({it:x.it,fr:x.fr,href:x.href,ref:x.kind==='qcm'?`QCM · ${x.sheetTitle}`:x.kind?`${GRAMMAR[x.kind]} · ${x.ref}`:x.ref}));
    }
    return out;
  }
  return {render,afterRender,reviewEntries,lessonCount,_test:{reviewList,reviewItems,exercises,dialogues,translatable,grammarItems,words,wordCategories,pool,bounds,compare,prefs,act,get session(){return session;},set session(v){session=v;}}};
})();
