/* Réglages · Mes données et Nettoyage (3 décembre 2026, demande de CilMac).
   Le carnet personnel vit dans le navigateur (localStorage) : favoris, listes « À revoir » et choix de l'Atelier,
   réglages, option « Toutes les formes » et recherches récentes. On peut le sauvegarder dans un fichier,
   le restaurer (après confirmation), effacer les recherches récentes ou tout remettre à zéro (après confirmation). */
(() => {
  const KEYS = ['italiano-settings', 'italiano-favorites', 'italiano-search-forms', 'italiano-search-recent'];
  const FORMAT = 'italiano-carnet';
  const ACTIVITIES = [['traduire', 'Traduire'], ['mots', 'Mots'], ['ecouter', 'Écouter'], ['grammaire', 'Grammaire']];
  const box = document.querySelector('#settings');
  if (!box) return;
  const $s = sel => box.querySelector(sel);
  let pending = null; // action en attente de confirmation : { run }

  const many = (n, one, more) => `${n.toLocaleString('fr-FR')} ${n > 1 ? more : one}`;
  const parse = (text, fallback) => { try { const v = JSON.parse(text); return v ?? fallback; } catch { return fallback; } };
  const read = () => { const out = {}; try { KEYS.forEach(k => { const v = localStorage.getItem(k); if (v !== null) out[k] = v; }); } catch {} return out; };

  // Ce que contient un jeu de données (celui du navigateur ou celui d'un fichier).
  function describe(stored) {
    const settings = parse(stored['italiano-settings'], {}) || {};
    const favorites = parse(stored['italiano-favorites'], []);
    const recent = parse(stored['italiano-search-recent'], []);
    const review = settings.atelierReview && typeof settings.atelierReview === 'object' ? settings.atelierReview : {};
    const byActivity = ACTIVITIES.map(([id, label]) => [label, Array.isArray(review[id]) ? review[id].length : 0]).filter(([, n]) => n);
    const reviewTotal = byActivity.reduce((sum, [, n]) => sum + n, 0);
    return {
      favorites: Array.isArray(favorites) ? favorites.length : 0,
      reviewTotal,
      reviewDetail: byActivity.map(([label, n]) => `${label} ${n}`).join(', '),
      recent: Array.isArray(recent) ? recent.length : 0,
      lesson: typeof settings.lesson === 'string' ? settings.lesson : '',
    };
  }
  const summaryText = d => [
    many(d.favorites, 'favori', 'favoris'),
    `${d.reviewTotal.toLocaleString('fr-FR')} à revoir${d.reviewDetail ? ` (${d.reviewDetail})` : ''}`,
    many(d.recent, 'recherche récente', 'recherches récentes'),
  ].join(' · ');

  // Le détail, à la demande : une section repliée par type de données.
  const esc = t => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const open = new Set(); // sections ouvertes, gardées pendant la visite
  function section(id, title, count, body) {
    return `<details class="set-data-sec" data-sec="${id}" ${open.has(id) ? 'open' : ''}><summary><span>${title}</span><span class="set-data-count">${count.toLocaleString('fr-FR')}</span></summary><div class="set-data-body">${body}</div></details>`;
  }
  function favoritesHTML() {
    let list = [];
    try { list = CarnetShell.favoriteDocs(); } catch { return '<p class="set-note">Liste disponible une fois le carnet chargé.</p>'; }
    if (!list.length) return '<p class="set-note">Aucun favori : utilise les étoiles ☆ du carnet.</p>';
    return `<ul class="set-data-items">${list.map(f => `<li><a href="${esc(f.href)}"><small>${esc(f.source)}</small><span>${esc(f.title)}</span></a></li>`).join('')}</ul>`;
  }
  function reviewHTML() {
    let all = null;
    try { all = AtelierView.reviewEntries(); } catch { return '<p class="set-note">Liste disponible une fois le carnet chargé.</p>'; }
    const groups = ACTIVITIES.map(([id, label]) => [label, all[id] || []]).filter(([, l]) => l.length);
    if (!groups.length) return '<p class="set-note">Rien à revoir : dans l’Atelier, « À revoir » ajoute un élément à cette liste.</p>';
    return groups.map(([label, list]) => `<p class="set-data-group">${esc(label)} <span>${list.length}</span></p><ul class="set-data-items">${list.map(x => `<li><a href="${esc(x.href)}"><small>${esc(x.ref)}</small><span lang="it">${esc(x.it)}</span><em lang="fr">${esc(x.fr)}</em></a></li>`).join('')}</ul>`).join('')
      + '<p class="set-note">Pour les travailler : Atelier → l’activité → « Seulement mes éléments à revoir ».</p>';
  }
  function recentHTML(stored) {
    const list = parse(stored['italiano-search-recent'], []);
    if (!Array.isArray(list) || !list.length) return '<p class="set-note">Aucune recherche récente.</p>';
    return `<div class="set-data-chips">${list.filter(x => typeof x === 'string').map(x => `<button type="button" class="set-data-chip" data-set-search="${esc(x)}">${esc(x)}</button>`).join('')}</div><p class="set-note">Touche une recherche pour la relancer.</p>`;
  }
  // Ce qui est choisi, rappelé sur la ligne de chaque accordéon replié.
  function summaries(d) {
    const label = sel => box.querySelector(sel)?.closest('label')?.querySelector('span')?.textContent?.trim() || '';
    const size = box.querySelector('input[name="italianSize"]:checked')?.nextElementSibling?.getAttribute('aria-label') || '';
    $s('#set-size-sum').textContent = size ? `Taille ${size.toLowerCase()}` : '';
    const v = $s('#voice'), voice = v?.value ? v.selectedOptions[0]?.textContent : 'Automatique';
    $s('#set-voice-sum').textContent = [voice, label('input[name="rate"]:checked'), label('input[name="gap"]:checked')].filter(Boolean).join(' · ');
    $s('#set-data-sum').textContent = summaryText(d);
    $s('#set-clean-sum').textContent = 'Effacer, remettre à zéro';
  }
  function refresh() {
    const stored = read(), d = describe(stored);
    summaries(d);
    $s('#set-data-lists').innerHTML = section('favoris', '☆ Favoris', d.favorites, favoritesHTML())
      + section('revoir', '↻ À revoir (Atelier)', d.reviewTotal, reviewHTML())
      + section('recherches', '🔍 Recherches récentes', d.recent, recentHTML(stored));
    $s('#set-clear-recent').disabled = !d.recent;
  }

  function ask(message, confirmLabel, run) {
    pending = { run };
    $s('#set-confirm-text').textContent = message;
    $s('#set-confirm-yes').textContent = confirmLabel;
    $s('#set-confirm').hidden = false;
    $s('#set-confirm-yes').focus();
  }
  function cancel() { pending = null; $s('#set-confirm').hidden = true; }
  function say(message) { $s('#set-data-status').textContent = message; }

  // Sauvegarde : un fichier JSON daté, qui reprend tel quel le contenu des clés du carnet.
  function backup() {
    const now = new Date();
    const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const file = { format: FORMAT, version: 1, date: now.toISOString(), donnees: read() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `italiano-carnet-${day}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    say(`Fichier « ${a.download} » créé : ${summaryText(describe(file.donnees))}.`);
  }

  // Restauration : le fichier est vérifié, son contenu est annoncé, puis remplacé seulement après confirmation.
  function check(text) {
    const file = parse(text, null);
    if (!file || file.format !== FORMAT || typeof file.donnees !== 'object' || !file.donnees) throw new Error('Ce fichier n’est pas une sauvegarde du carnet Italiano.');
    const stored = {};
    for (const [k, v] of Object.entries(file.donnees)) {
      if (!KEYS.includes(k)) continue;
      if (typeof v !== 'string') throw new Error('Sauvegarde abîmée : contenu illisible.');
      stored[k] = v;
    }
    if (!stored['italiano-settings'] && !stored['italiano-favorites']) throw new Error('Sauvegarde vide : ni réglages ni favoris.');
    const settings = parse(stored['italiano-settings'] ?? '{}', null), favorites = parse(stored['italiano-favorites'] ?? '[]', null);
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) throw new Error('Sauvegarde abîmée : réglages illisibles.');
    if (!Array.isArray(favorites) || favorites.some(x => typeof x !== 'string')) throw new Error('Sauvegarde abîmée : favoris illisibles.');
    return { stored, date: new Date(file.date) };
  }
  function restore(stored) {
    try {
      LessonAudio?.stop?.();
      KEYS.forEach(k => localStorage.removeItem(k));
      Object.entries(stored).forEach(([k, v]) => localStorage.setItem(k, v));
    } catch { say('Impossible d’écrire dans ce navigateur : rien n’a été restauré.'); return; }
    sessionStorage.setItem('italiano-data-message', 'Carnet restauré depuis la sauvegarde.');
    location.reload();
  }
  function wipe() {
    try { LessonAudio?.stop?.(); KEYS.forEach(k => localStorage.removeItem(k)); } catch {}
    sessionStorage.setItem('italiano-data-message', 'Carnet remis à zéro.');
    location.reload();
  }

  box.addEventListener('change', () => summaries(describe(read())));
  // Accordéons : repliés ou ouverts selon ton dernier choix pendant la visite (Taille et Voix repliées au départ).
  box.addEventListener('toggle', e => { const acc = e.target.closest?.('.set-acc'); if (acc && e.target === acc) sessionStorage.setItem('italiano-set-acc', JSON.stringify([...box.querySelectorAll('.set-acc[open]')].map(x => x.dataset.acc))); }, true);
  try { const keep = JSON.parse(sessionStorage.getItem('italiano-set-acc')); if (Array.isArray(keep)) box.querySelectorAll('.set-acc').forEach(x => { x.open = keep.includes(x.dataset.acc); }); } catch {}
  box.addEventListener('toggle', e => { const sec = e.target.closest?.('.set-data-sec'); if (sec) sec.open ? open.add(sec.dataset.sec) : open.delete(sec.dataset.sec); }, true);
  box.addEventListener('click', e => {
    // Un lien vers le carnet ferme les Réglages ; une recherche récente se relance dans la loupe.
    if (e.target.closest('.set-data-items a')) { box.close(); return; }
    const again = e.target.closest('[data-set-search]');
    if (again) {
      box.close();
      try { CarnetShell.openSearch(); const q = document.querySelector('#corpus-query'); q.value = again.dataset.setSearch; q.dispatchEvent(new Event('input', { bubbles: true })); } catch {}
      return;
    }
    const id = e.target.closest('button')?.id;
    if (id === 'set-backup') backup();
    if (id === 'set-restore') { cancel(); $s('#set-restore-file').click(); }
    if (id === 'set-clear-recent') {
      try { localStorage.removeItem('italiano-search-recent'); } catch {}
      refresh(); say('Recherches récentes effacées.');
    }
    if (id === 'set-reset') {
      const d = describe(read());
      ask(`Tout effacer de ce navigateur : ${summaryText(d)}, ainsi que les choix de l’Atelier, la leçon en cours et les réglages. Rien ne pourra être récupéré sans sauvegarde.`, 'Tout effacer', wipe);
    }
    if (id === 'set-confirm-yes' && pending) { const { run } = pending; pending = null; run(); }
    if (id === 'set-confirm-no') { cancel(); say(''); }
  });
  $s('#set-restore-file').addEventListener('change', async e => {
    const input = e.target, f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      const { stored, date } = check(await f.text());
      const when = isNaN(date) ? '' : ` du ${date.getDate() === 1 ? '1er' : date.getDate()} ${date.toLocaleDateString('fr-FR', { month: 'long' })} ${date.getFullYear()} à ${date.getHours()} h ${String(date.getMinutes()).padStart(2, '0')}`;
      say('');
      ask(`Sauvegarde${when} : ${summaryText(describe(stored))}. Elle remplacera tout le carnet de ce navigateur (${summaryText(describe(read()))}).`, 'Remplacer mon carnet', () => restore(stored));
    } catch (err) { cancel(); say(err.message || 'Fichier illisible.'); }
  });

  // À chaque ouverture des Réglages : résumé à jour, pas de confirmation en suspens.
  document.addEventListener('click', e => { if (e.target.closest('[data-action="display"]')) { cancel(); say(''); refresh(); } });
  box.addEventListener('close', cancel);
  // Message après rechargement (restauration ou remise à zéro).
  const after = sessionStorage.getItem('italiano-data-message');
  if (after) { sessionStorage.removeItem('italiano-data-message'); setTimeout(() => typeof notify === 'function' && notify(after), 600); }
})();
