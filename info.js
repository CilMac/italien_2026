// Fenêtre Infos (bouton ⓘ), à deux onglets (6 décembre 2026, demande de CilMac) :
// « Mode d’emploi » affiche mode-emploi.html dans un cadre (seule source : la même page sert seule et pour le PDF) ;
// « Sous le capot » : schéma contenus → carnet → navigateur, avec le détail de l’élément choisi.
// Onglets accessibles (flèches, Début, Fin), fermeture par ✕, Échap ou clic sur le voile ; app.js ouvre la fenêtre (bouton ⓘ) par InfoPanel.open().
(function () {
  const dlg = document.getElementById('info');
  if (!dlg) return;
  const body = dlg.querySelector('.info-body');
  const tabs = [...dlg.querySelectorAll('.info-tab')];
  const frame = dlg.querySelector('.info-frame');
  const rh = document.getElementById('rubric-help');
  const more = rh.querySelector('.rh-more');
  const guideUrl = more.getAttribute('href').split('#')[0];   // avec son ?v= dans site-public

  // Affiche le mode d’emploi dans le cadre, au début ou sur une carte (#rubrique-…). Chargé une seule fois.
  function showGuide(anchor = '') {
    if (!frame.getAttribute('src')) { frame.src = guideUrl + anchor; return; }
    let doc = null;
    try { doc = frame.contentDocument; } catch (_) {}
    if (!doc || doc.readyState !== 'complete') return;
    // Après la remise en page du cadre (il était masqué avec la fenêtre), sinon son ancienne position revient.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const target = anchor && doc.querySelector(anchor);
      if (target) target.scrollIntoView({ block: 'start' });
      else frame.contentWindow.scrollTo(0, 0);
    }));
  }

  function selectTab(tab, focus = false) {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }
    const how = tab === tabs[0];
    body.classList.toggle('is-frame', how);
    dlg.querySelector('#info-title').textContent = how ? 'Le carnet, mode d’emploi' : 'Le carnet, sous le capot';
    body.scrollTop = 0;
    if (focus) tab.focus();
  }

  // Ouvre la fenêtre sur un onglet ; anchor (#rubrique-…) amène le mode d’emploi sur une rubrique.
  // Le bouton ⓘ (app.js) appelle InfoPanel.open() : le mode d’emploi repart alors du début.
  function open(which = 'how', anchor = '') {
    selectTab(which === 'tech' ? tabs[1] : tabs[0]);
    if (!dlg.open) dlg.showModal();
    if (which !== 'tech') showGuide(anchor);
  }
  window.InfoPanel = { open };

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { selectTab(t); if (t === tabs[0] && !frame.getAttribute('src')) showGuide(); });   // changer d’onglet garde la position
    t.addEventListener('keydown', (e) => {
      const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
      if (next === null) return;
      e.preventDefault();
      const tab = tabs[(next + tabs.length) % tabs.length];
      selectTab(tab, true);
      if (tab === tabs[0] && !frame.getAttribute('src')) showGuide();
    });
  });

  document.getElementById('info-close').addEventListener('click', () => dlg.close());
  // À la fermeture, on revient sur « Mode d’emploi » : la fenêtre se rouvre toujours au même endroit.
  dlg.addEventListener('close', () => { selectTab(tabs[0]); tech(null); });
  // Clic sur le voile : fermeture. Un bouton activé au clavier envoie un clic en (0, 0) : seule la cible
  // « le dialogue lui-même » avec des coordonnées hors du cadre compte.
  dlg.addEventListener('click', (e) => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
  });

  // Amène à l'écran une fiche qui s'affiche sous le schéma, si elle n'y est pas déjà.
  function reveal(el) {
    if (!el) return;
    const r = el.getBoundingClientRect(), b = body.getBoundingClientRect();
    if (r.top > b.bottom - 80 || r.top < b.top) el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  // ——— Sous le capot ———
  function tech(id) {
    dlg.querySelectorAll('.it-node').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tech === id)));
    dlg.querySelectorAll('.it-detail[data-tech-for]').forEach(d => { d.hidden = d.dataset.techFor !== id; });
    dlg.querySelector('.it-empty').hidden = !!id;
  }

  dlg.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tech]');
    if (t) { tech(t.dataset.tech); reveal(dlg.querySelector(`.it-detail[data-tech-for="${t.dataset.tech}"]`)); }
  });
  tech(null);
  selectTab(tabs[0]);

  // Lien « Sous le capot » de mode-emploi.html ouverte seule : index.html?infos.
  if (new URLSearchParams(location.search).has('infos')) {
    history.replaceState(null, '', location.pathname + location.hash);
    open('tech');
  }

  // ——— Petit « i » à côté du titre de chaque rubrique (3 décembre 2026, demande de CilMac) ———
  // Depuis le 6 décembre 2026, il affiche la carte de la rubrique tirée de mode-emploi.html (data-rubrique) :
  // un seul texte à tenir à jour. La page est chargée une fois, à la première ouverture.
  let guide = null, rhFor = 'lecons';
  const loadGuide = () => guide || (guide = fetch(guideUrl)
    .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(html => new DOMParser().parseFromString(html, 'text/html'))
    .catch(err => { guide = null; throw err; }));

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-rubric-help]');
    if (!b) return;
    rhFor = b.dataset.rubricHelp;
    const zone = rh.querySelector('.rh-body');
    zone.replaceChildren();
    rh.showModal();
    try {
      const doc = await loadGuide();
      const src = doc.querySelector(`.card[data-rubrique="${rhFor}"]`);
      if (!src) throw new Error('fiche absente');
      const card = document.importNode(src, true);
      card.removeAttribute('id');
      card.querySelector('h3')?.setAttribute('id', 'rubric-help-title');
      zone.replaceChildren(card);
      rh.style.setProperty('--rh-c', getComputedStyle(card).getPropertyValue('--c').trim() || '#91a583');
    } catch (err) {
      zone.innerHTML = '<p class="rh-error" id="rubric-help-title">La fiche n’a pas pu être chargée. Vérifie ta connexion, ou ouvre le mode d’emploi complet.</p>';
    }
    zone.scrollTop = 0;
  });
  // « Tout le mode d’emploi » : la fenêtre Infos, ouverte sur la carte de la rubrique.
  more.addEventListener('click', (e) => { e.preventDefault(); rh.close(); open('how', `#rubrique-${rhFor}`); });
  rh.querySelector('.rh-close').addEventListener('click', () => rh.close());
  rh.addEventListener('click', (e) => {
    if (e.target !== rh) return;
    const r = rh.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) rh.close();
  });
})();
