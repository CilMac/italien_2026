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

  function analysis(row) {
    // Pas d’analyse sur le titre ni sur les exercices (lignes T), à la demande de CilMac.
    const line = row.line || row.id.split('-').at(-1);
    if (line === 'S00' || line.startsWith('T')) return '';
    const words = wordsFor(row);
    return `<details class="sentence-analysis"><summary>Décortiquer cette phrase</summary>
      <div class="analysis-content">
        ${row.note ? `<h3>À comprendre</h3><p class="note">${esc(row.note)}</p>` : ''}
        <h3>Vocabulaire de la phrase</h3>
        <p class="muted">Entrées rattachées à cette phrase dans le dictionnaire fourni. Ce relevé ne constitue pas une analyse complète de la construction.</p>
        ${words.length ? `<div class="table-wrap"><table><thead><tr><th>Italien</th><th>Sens</th><th>Catégorie</th><th>Explorer</th></tr></thead><tbody>${words.map(v => `<tr><td>${italian(v.it)}</td><td>${esc(v.fr)}</td><td>${esc(v.cat || 'Non précisée')}</td><td><a data-lesson-dictionary href="#dictionnaire/${esc(v.id)}">Voir la fiche</a></td></tr>`).join('')}</tbody></table></div>` : '<p>Aucune entrée n’est rattachée explicitement à cette phrase.</p>'}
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
    const notes = s.current.rows.filter(r => r.note);
    return intro('Leçons', 'Retrouvez les dialogues, une phrase après l’autre.', 'ÉCOUTER · LIRE · RÉPÉTER') + `
      <div class="lesson-commands"><div class="toolbar lesson-toolbar">
        <div class="lesson-selector"><button data-go-lesson="${lessons[index-1]?.id || ''}" ${s.range || index===0 ? 'disabled' : ''} aria-label="Leçon précédente">←</button>
        <label for="lesson-select">Leçon</label><select id="lesson-select"><option value="plage" ${s.range ? 'selected' : ''}>Plage de leçons…</option>${options(s.range ? '' : s.current.id)}</select>
        <button data-go-lesson="${lessons[index+1]?.id || ''}" ${s.range || index===lessons.length-1 ? 'disabled' : ''} aria-label="Leçon suivante">→</button></div>
        ${s.range ? `<div class="lesson-range"><label>De <select id="lesson-from" aria-label="Première leçon">${options('N'+s.low)}</select></label><label>à <select id="lesson-to" aria-label="Dernière leçon">${options('N'+s.high)}</select></label></div>` : ''}
        <button class="speak" id="play-lesson">▶ Écouter ${s.range ? 'la sélection' : 'la leçon'}</button><span class="muted">${count} phrases${s.range ? ` · leçons ${s.low} à ${s.high}` : ''}</span>
        <label for="lesson-display">Affichage <select id="lesson-display"><option value="normal" ${display==='normal'?'selected':''}>Normal</option><option value="compact" ${display==='compact'?'selected':''}>Compact · sans décorticage</option><option value="list" ${display==='list'?'selected':''}>Liste compressée · toutes les phrases</option></select></label>
        <div class="lesson-shortcuts"><a data-lesson-dictionary href="#dictionnaire/${dictionaryPath}">Vocabulaire →</a><span class="muted">Atelier à venir</span></div>
      </div></div>
      <div class="lesson-layout ${s.range?'lesson-selection':''} ${display==='compact'?'lesson-compact':''} ${display==='list'?'lesson-list':''}"><div class="stack">${s.selected.map(l => `${s.range ? `<h2 class="lesson-list-heading"><a href="#lecons/${l.id}">Leçon ${l.id.slice(1)} — ${esc(l.fr)}</a></h2>` : ''}${[titleRecord(l),...l.rows].map(r => phrase(r,display)).join('')}`).join('')}</div>
      ${s.range ? '' : `<aside class="panel lesson-aside" aria-label="Autour de la leçon" tabindex="0"><p class="eyebrow">AUTOUR DE LA LEÇON</p><h3>Pratiquer</h3><a data-lesson-dictionary href="#dictionnaire/${s.current.id}">Voir le vocabulaire de cette leçon →</a><a href="#atelier">Traduire les phrases d’exercice dans l’Atelier →</a><h3>À comprendre dans cette leçon</h3>${notes.length ? notes.map(r=>`<details><summary>${s.current.id} · ${r.id.split('-').at(-1)}</summary><p>${esc(r.note)}</p><a href="#lecons/${s.current.id}/${r.id.split('-').at(-1)}">Repérer dans la phrase →</a></details>`).join('') : '<p class="muted">Aucune note pédagogique fournie pour cette leçon.</p>'}<h3>Grammaire à retrouver</h3>${GrammarView.lessonLinks(s.current.id)}<p class="muted">Écoutez, puis répétez à voix haute. La pause entre les phrases se règle dans les réglages.</p></aside>`}</div>`;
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

  function returnLink() {
    if(!route().id)return '';
    return `${dictionaryReturn?`<a class="back" data-return-lesson href="${esc(dictionaryReturn.hash)}">← Retour à la leçon</a> · `:''}<a class="back" href="#dictionnaire">Tout le dictionnaire</a>`;
  }

  return {render, afterRender, dictionaryRows, returnLink, wordsFor, selection};
})();
