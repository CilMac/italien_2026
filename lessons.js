/* Italian adaptation of Nihongo's lesson reader. Corpus files remain untouched. */
const LessonView = (() => {
  let selectedRows = [];
  let dictionaryReturn = null;
  let wordIndex = new Map(), indexedCount = -1;
  // Exercices (lignes T01 et suivantes) : français masqué par défaut, révélé ligne par ligne avec l’œil.
  const revealedFr = new Set();
  const eyeIcon = off => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>${off ? '<path d="M4 4l16 16"/>' : ''}</svg>`;
  const isExercise = line => /^T\d+$/.test(line) && line !== 'T00';
  function eyeButton(id, shown) {
    const label = shown ? 'Masquer la traduction française' : 'Afficher la traduction française';
    return `<button class="fav fr-toggle" data-fr-toggle="${esc(id)}" aria-pressed="${shown}" aria-label="${label}" title="${label}">${eyeIcon(!shown)}</button>`;
  }

  function selection() {
    const { id, detail } = route();
    const range = id === 'plage';
    const current = lessons.find(l => l.id === id) || lessons.find(l => l.id === settings.lesson) || lessons[0];
    const bounds = (detail || '').split('-').map(id => lessons.find(l => l.id === id)).filter(Boolean);
    const first = range ? bounds[0] || current : current;
    const last = range ? bounds[1] || first : current;
    const low = Math.min(Number(first.id.slice(1)), Number(last.id.slice(1)));
    const high = Math.max(Number(first.id.slice(1)), Number(last.id.slice(1)));
    return { range, current, low, high, selected: lessons.filter(l => Number(l.id.slice(1)) >= low && Number(l.id.slice(1)) <= high) };
  }

  function titleRecord(lesson) {
    const source = data.phrases.find(p => p.Leçon === lesson.id && p.Ligne === 'S00');
    return { id: `phrase-${lesson.id}-S00`, lesson: lesson.id, it: lesson.title, fr: lesson.fr, note: source?.Note_pedagogique || '', line: 'S00' };
  }

  function wordsFor(row) {
    if (indexedCount !== records.length) {
      wordIndex = new Map();
      for (const word of records.filter(r => r.type === 'dictionnaire')) {
        for (const ref of new Set(word.source?.match(/N\d+-S\d+/g) || [])) {
          if (!wordIndex.has(ref)) wordIndex.set(ref, []);
          wordIndex.get(ref).push(word);
        }
      }
      indexedCount = records.length;
    }
    return wordIndex.get(`${row.lesson}-${row.line || row.id.split('-').at(-1)}`) || [];
  }

  // Décorticage mot par mot (decorticage-it.js), transposé du modèle japonais : tableau Élément | Sens et rôle,
  // lien vers le dictionnaire pour chaque mot retrouvé, « À compléter » sinon, méthode et décomptes.
  let engine = null, engineCount = -1;
  const dictionaryIcon = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 3h15v18H6a2 2 0 0 1-2-2V3Zm0 14h15M8 3v14"/><path d="M11 7h5m-5 4h5"/></svg>';
  function decompose(text) {
    if (!globalThis.DecorticageIt) return null;
    if (!engine || engineCount !== records.length) {
      engine = DecorticageIt.create(records.filter(r => r.type === 'dictionnaire').map(r => ({ id: r.id, mot: r.it ?? r.mot, fr: r.fr, categorie_grammaticale: r.cat ?? r.categorie_grammaticale ?? '' })));
      engineCount = records.length;
    }
    return engine.analyze(text);
  }
  function sense(segment) {
    if (segment.kind === 'number') return '<div class="fr" lang="fr"><span>Nombre</span></div>';
    if (segment.kind === 'proper') return '<div class="fr" lang="fr"><span>Nom propre</span><span class="analysis-simple-role">Absent du dictionnaire de la méthode.</span></div>';
    if (segment.kind === 'unknown') return '<div class="fr analysis-unknown" lang="fr"><span>À compléter</span><span class="analysis-simple-role">Cette forme n’est pas encore retrouvée dans le dictionnaire de la méthode.</span></div>';
    // Un rôle commun à tous les sens (préposition contractée…) s’affiche une fois ; sinon chaque sens porte le sien.
    const roles = [...new Set(segment.candidates.map(c => c.role))];
    const shared = roles.length === 1 && roles[0] ? roles[0] : '';
    return `${shared ? `<p class="analysis-rule">${esc(shared)}</p>` : ''}${segment.candidates.map(({ entry, role }) => `<div class="analysis-sense"><div class="fr" lang="fr">${!shared && role ? `<span class="analysis-rule">${esc(role)}</span>` : ''}<span>${esc(entry.fr)}</span><span class="analysis-simple-role"><span lang="it">${esc(entry.mot)}</span>${entry.categorie_grammaticale ? ` · ${esc(entry.categorie_grammaticale)}` : ''}</span></div><a class="analysis-word-link dictionary-icon" data-lesson-dictionary href="#dictionnaire/${esc(entry.id)}" aria-label="Voir ${esc(entry.mot)} dans le dictionnaire" title="Voir dans le dictionnaire">${dictionaryIcon}</a></div>`).join('')}`;
  }

  // Encadré « La construction » : note du corpus, fiches où la phrase sert d’exemple, repères automatiques.
  function construction(row, result) {
    const line = row.line || row.id.split('-').at(-1), ref = `${row.lesson}-${line}`;
    const all = (typeof data !== 'undefined' && data?.grammaire?.fiches) || [];
    const sheets = all.flatMap(f => (f.exemples || []).filter(e => e.source === ref).map(e => ({ f, e })));
    const reps = result.reperes || [];
    if (!row.note && !sheets.length && !reps.length) return '';
    const title = id => all.find(f => f.id === id)?.titre || id;
    const link = id => id ? ` <a class="analysis-sheet" href="#grammaire/${esc(id)}" title="${esc(title(id))}">Fiche ${esc(id)} →</a>` : '';
    return `<section class="analysis-construction" aria-label="La construction"><h3>La construction</h3>
      ${row.note ? `<p class="note">${esc(row.note)}</p>` : ''}
      ${sheets.map(({ f, e }) => `<p class="analysis-example">Exemple de la fiche <a href="#grammaire/${esc(f.id)}">${esc(f.id)} — ${esc(f.titre)}</a> : <span lang="it">« ${esc(e.cible?.it || '')} »</span>${e.commentaire ? ` — ${esc(e.commentaire)}` : ''}</p>`).join('')}
      ${reps.length ? `<ul class="analysis-reperes">${reps.map(r => `<li>${esc(r.label)}${link(r.fiche)}</li>`).join('')}</ul><p class="muted">Repères trouvés automatiquement : ils signalent une construction, sans analyser toute la phrase.</p>` : ''}
    </section>`;
  }

  function analysis(row) {
    // Pas d’analyse sur la consigne T00 (« Esercizio 1 - Traducete »), répétée dans chaque leçon.
    const line = row.line || row.id.split('-').at(-1);
    if (line === 'T00') return '';
    const result = decompose(row.it);
    if (!result) return '';
    const { counts } = result;
    const labels = { dictionary: 'Forme trouvée telle quelle dans le dictionnaire', rule: 'Forme rattachée par une liste fermée', form: 'Forme conjuguée, pluriel, féminin ou dérivé', number: 'Nombre', proper: 'Nom propre', unknown: 'À compléter' };
    return `<details class="sentence-analysis"><summary>Décortiquer cette phrase</summary>
      <div class="analysis-content">
        ${construction(row, result)}
        <div class="analysis-heading"><span class="analysis-state">${result.partial ? 'Décorticage partiel' : 'Tous les mots retrouvés'}</span></div>
        <table class="analysis-simple"><caption class="visually-hidden">Décorticage de la phrase</caption>
        <thead><tr><th scope="col">Élément</th><th scope="col">Sens et rôle</th></tr></thead>
        <tbody>${result.segments.map(s => `<tr><td class="analysis-element">${italian(s.text)}</td><td class="analysis-meaning">${sense(s)}</td></tr>`).join('')}</tbody></table>
        <details class="analysis-method"><summary>Sources et méthode</summary>
        <p>Le calcul se fait dans ton navigateur, sans appel à une IA. La traduction vient de la leçon. Chaque mot est cherché dans le dictionnaire de la méthode : tel quel ; par des listes fermées (articles, prépositions contractées, élisions, formes tronquées, déterminants accordés) ; ou parmi les formes engendrées à partir des fiches (conjugaisons, avec les verbes irréguliers ; pluriels et féminins ; pronoms attachés au verbe ; superlatifs en -issimo).</p>
        <p>Quand une forme peut se lire de plusieurs façons, toutes les lectures sont listées : la traduction de la phrase indique la bonne. Le temps et la personne indiqués décrivent la forme, pas son emploi dans cette phrase.</p>
        <ul>${Object.entries(counts).filter(([, n]) => n).map(([k, n]) => `<li>${labels[k]} : ${n} mot${n > 1 ? 's' : ''}.</li>`).join('')}</ul>
        <p>Reconnaître les mots ne garantit pas que toute la construction soit comprise. Non relu par un linguiste.</p></details>
      </div></details>`;
  }

  function phrase(row, display) {
    const line = row.line || row.id.split('-').at(-1);
    const exercise = isExercise(line), shown = revealedFr.has(row.id);
    return `<article class="card lesson-card" id="${esc(row.lesson)}-${esc(line)}">
      <div class="card-head"><span class="number">${esc(row.lesson)} · ${esc(line)}</span><div class="card-actions">${exercise ? eyeButton(row.id, shown) : ''}${favoriteButton(row.id)}</div></div>
      <div class="language-block"><p class="italian">${italian(row.it)}</p>${exercise ? `<p class="fr" lang="fr" data-fr-of="${esc(row.id)}"${shown ? '' : ' hidden'}>${esc(row.fr)}</p>` : french(row.fr)}</div>
      ${display === 'normal' ? analysis(row) : ''}
      </article>`;
  }

  function render() {
    const s = selection();
    settings.lesson = s.range ? s.selected[0].id : s.current.id;
    save();
    const display = ['normal', 'compact', 'list'].includes(settings.lessonDisplay) ? settings.lessonDisplay : 'normal';
    const options = value => lessons.map(l => `<option value="${l.id}" ${l.id === value ? 'selected' : ''}>Leçon ${l.id.slice(1)} — ${esc(l.fr)}</option>`).join('');
    const index = lessons.indexOf(s.current);
    const dictionaryPath = s.range ? `plage/N${s.low}-N${s.high}` : s.current.id;
    selectedRows = s.selected.flatMap(l => [titleRecord(l), ...l.rows]);
    const count = s.selected.reduce((sum, l) => sum + l.rows.length, 0);
    return intro('Leçons', 'Retrouve les dialogues, une phrase après l’autre.', 'ÉCOUTER · LIRE · RÉPÉTER', false, 'lecons') + `
      <div class="lesson-commands"><div class="toolbar lesson-toolbar">
        <div class="lesson-selector"><button data-go-lesson="${lessons[index-1]?.id || ''}" ${s.range || index===0 ? 'disabled' : ''} aria-label="Leçon précédente">←</button>
        <label for="lesson-select">Leçon</label><span class="lesson-pick"><span class="lesson-pick-label" aria-hidden="true">${s.range ? 'Plage de leçons…' : `Leçon ${s.current.id.slice(1)} — ${esc(s.current.fr)}`}</span><select id="lesson-select"><option value="plage" ${s.range ? 'selected' : ''}>Plage de leçons…</option>${options(s.range ? '' : s.current.id)}</select></span>
        <button data-go-lesson="${lessons[index+1]?.id || ''}" ${s.range || index===lessons.length-1 ? 'disabled' : ''} aria-label="Leçon suivante">→</button></div>
        ${s.range ? `<div class="lesson-range"><label>De <select id="lesson-from" aria-label="Première leçon">${options('N'+s.low)}</select></label><label>à <select id="lesson-to" aria-label="Dernière leçon">${options('N'+s.high)}</select></label></div>` : ''}
        <span class="lesson-play"><button class="speak" id="play-lesson">▶ Écouter ${s.range ? 'la sélection' : 'la leçon'}</button><span class="muted">${count} phrases${s.range ? ` · leçons ${s.low} à ${s.high}` : ''}</span></span>
        <label for="lesson-display">Affichage <select id="lesson-display"><option value="normal" ${display==='normal'?'selected':''}>Normal</option><option value="compact" ${display==='compact'?'selected':''}>Compact · sans décorticage</option><option value="list" ${display==='list'?'selected':''}>Liste compressée · toutes les phrases</option></select></label>
        <div class="lesson-shortcuts">${s.range ? `<a data-lesson-dictionary href="#dictionnaire/${dictionaryPath}">Vocabulaire →</a><a href="#atelier" data-atelier-lesson="plage" data-lesson-n="${s.low}-${s.high}">Atelier →</a>` : '<button type="button" class="lesson-to-aside" data-lesson-aside>S’entraîner sur cette leçon <span aria-hidden="true">↓</span></button>'}</div>
      </div></div>
      <div class="lesson-layout ${s.range?'lesson-selection':''} ${display==='compact'?'lesson-compact':''} ${display==='list'?'lesson-list':''}"><div class="stack">${s.selected.map(l => `${s.range ? `<h2 class="lesson-list-heading"><a href="#lecons/${l.id}">Leçon ${l.id.slice(1)} — ${esc(l.fr)}</a></h2>` : ''}${[titleRecord(l),...l.rows].map(r => phrase(r,display)).join('')}`).join('')}</div>
      ${s.range ? '' : aside(s)}</div>`;
  }

  function afterRender() {
    const {tab,id,detail} = route();
    if (tab !== 'lecons') return;
    if (detail && id !== 'plage') {
      const el = document.getElementById(`${id}-${detail}`);
      el?.classList.add('highlight');
      el?.scrollIntoView({block:'center'});
    }
  }

  document.addEventListener('click', e => {
    const go = e.target.closest('[data-go-lesson]');
    if (go?.dataset.goLesson) location.hash = 'lecons/' + go.dataset.goLesson;
    if (e.target.closest('[data-lesson-aside]')) { const a = document.querySelector('.lesson-aside'); if (a) { a.focus({ preventScroll: true }); window.scrollTo({ top: Math.max(0, a.getBoundingClientRect().top + window.scrollY - 84), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }
    if (e.target.closest('#play-lesson')) LessonAudio.play(selectedRows.map(r => ({text:r.it,ref:`${r.lesson}-${r.line||r.id.split('-').at(-1)}`})));
    if (e.target.closest('#pause-audio')) LessonAudio.togglePause();
    if (!window.ContextNavigation && e.target.closest('[data-lesson-dictionary]')) {
      dictionaryReturn = {hash:location.hash || '#lecons',scroll:window.scrollY,open:[...document.querySelectorAll('.lesson-card details[open]')].map(el=>el.closest('.lesson-card').id)};
    }
    if (e.target.closest('[data-return-lesson]') && dictionaryReturn) {
      e.preventDefault();
      location.hash=dictionaryReturn.hash;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        for(const id of dictionaryReturn.open) document.getElementById(id)?.querySelector('details')?.setAttribute('open','');
        window.scrollTo(0,dictionaryReturn.scroll);
      }));
    }
  });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-fr-toggle]');
    if (!b) return;
    const id = b.dataset.frToggle, shown = !revealedFr.has(id);
    shown ? revealedFr.add(id) : revealedFr.delete(id);
    b.outerHTML = eyeButton(id, shown);
    document.querySelectorAll('[data-fr-toggle]').forEach(x => { if (x.dataset.frToggle === id) x.focus(); });
    const fr = [...document.querySelectorAll('[data-fr-of]')].find(x => x.dataset.frOf === id);
    if (fr) fr.hidden = !shown;
  });

  document.addEventListener('change', e => {
    const {id,value,checked}=e.target;
    if (id==='lesson-display') {settings.lessonDisplay=value;save();window.renderLessonRefresh();}
    if (id==='lesson-french') {settings.translation=checked;save();window.renderLessonRefresh();}
    if (id==='lesson-from'||id==='lesson-to') {
      let first=document.querySelector('#lesson-from').value,last=document.querySelector('#lesson-to').value;
      if(Number(first.slice(1))>Number(last.slice(1))) {if(id==='lesson-from')last=first;else first=last;}
      location.hash=`lecons/plage/${first}-${last}`;
    }
  });

  function dictionaryRows(items) {
    const {id,detail}=route();
    if(!id)return items;
    if(id.startsWith('vocab-'))return items.filter(r=>r.id===id);
    const bounds=id==='plage'?(detail||'').split('-'):[id,id];
    const low=Number(bounds[0]?.slice(1)),high=Number((bounds[1]||bounds[0])?.slice(1));
    if(!Number.isFinite(low)||!Number.isFinite(high))return items;
    return items.filter(r=>(r.source?.match(/\bN\d+/g)||[]).some(n=>Number(n.slice(1))>=Math.min(low,high)&&Number(n.slice(1))<=Math.max(low,high)));
  }

  // Encart à côté de la leçon (refait le 6 décembre 2026 à la demande de CilMac) : s'entraîner sur cette leçon seule
  // dans l'Atelier, son vocabulaire et ses expressions, puis ses fiches de grammaire avec leurs exemples tirés de la leçon.
  function aside(s) {
    const id = s.current.id, n = Number(id.slice(1)), plural = (c, w) => `${c} ${w}${c > 1 ? 's' : ''}`;
    const at = (kind, label, unit) => {
      const c = typeof AtelierView !== 'undefined' && AtelierView.lessonCount ? AtelierView.lessonCount(kind, n) : 0;
      return c ? `<a class="aside-practice is-${kind}" href="#atelier" data-atelier-lesson="${kind}" data-lesson-n="${n}"><span>${label}</span><span class="aside-count">${plural(c, unit)}</span></a>` : '';
    };
    const practice = at('traduire', 'Traduire', 'phrase') + at('mots', 'Mots', 'carte') + at('ecouter', 'Écouter', 'réplique');
    const words = typeof records !== 'undefined' ? records.filter(r => r.type === 'dictionnaire' && (r.source?.match(/\bN\d+/g) || []).includes(id)).length : 0;
    const expr = typeof ExpressionView !== 'undefined' && ExpressionView.lessonCount ? ExpressionView.lessonCount(id) : 0;
    const order = s.current.rows.map(r => r.id.split('-').at(-1));
    return `<aside class="panel lesson-aside" aria-label="Avec cette leçon" tabindex="0">
      ${practice ? `<h3>S’entraîner sur cette leçon</h3><div class="aside-practices">${practice}</div>` : ''}
      ${words || expr ? '<h3>Mots et expressions</h3>' : ''}
      ${words ? `<a class="aside-link is-methode" data-lesson-dictionary href="#dictionnaire/${id}"><span>Vocabulaire</span><span class="aside-count">${plural(words, 'mot')}</span></a>` : ''}
      ${expr ? `<a class="aside-link is-expressions" data-expression-lesson="${id}" href="#expressions"><span>Expressions</span><span class="aside-count">${plural(expr, 'expression')}</span></a>` : ''}
      <h3>La grammaire de la leçon</h3>${GrammarView.lessonLinks(id, order)}
    </aside>`;
  }

  function returnLink() {
    if(!route().id)return '';
    return `${dictionaryReturn?`<a class="back" data-return-lesson href="${esc(dictionaryReturn.hash)}">← Retour à la leçon</a> · `:''}<a class="back" href="#dictionnaire">Tout le dictionnaire</a>`;
  }

  return {render, afterRender, dictionaryRows, returnLink, wordsFor, selection, analysisFor: analysis};
})();
