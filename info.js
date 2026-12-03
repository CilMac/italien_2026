// Page Infos (refaite le 3 décembre 2026, demande de CilMac) : fenêtre plein écran à deux onglets.
// Onglets accessibles (flèches, Début, Fin), fermeture par ✕, Échap ou clic sur le voile ; l'ouverture reste dans app.js (bouton ⓘ).
// Mode d'emploi : plan interactif des rubriques (traits dessinés entre les cases), fiche détaillée, parcours en étapes.
// Sous le capot : schéma contenus → carnet → navigateur, avec le détail de l'élément choisi.
(function () {
  const dlg = document.getElementById('info');
  if (!dlg) return;
  const body = dlg.querySelector('.info-body');
  const tabs = [...dlg.querySelectorAll('.info-tab')];

  function selectTab(tab, focus = false) {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }
    dlg.querySelector('#info-title').textContent = tab.id === 'info-tab-tech' ? 'Le carnet, sous le capot' : 'Le carnet, mode d’emploi';
    body.scrollTop = 0;
    if (focus) tab.focus();
    drawLinks();
  }

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t));
    t.addEventListener('keydown', (e) => {
      const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
      if (next === null) return;
      e.preventDefault();
      selectTab(tabs[(next + tabs.length) % tabs.length], true);
    });
  });

  document.getElementById('info-close').addEventListener('click', () => dlg.close());
  // À la fermeture, on revient sur « Mode d'emploi » et sur la fiche Leçons : la page se rouvre toujours au même endroit.
  dlg.addEventListener('close', () => { selectTab(tabs[0]); pick('lecons'); step('1'); tech(null); });
  // Clic sur le voile : fermeture. Un bouton activé au clavier envoie un clic en (0, 0) : seule la cible
  // « le dialogue lui-même » avec des coordonnées hors du cadre compte.
  dlg.addEventListener('click', (e) => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
  });

  // ——— Plan du carnet ———
  const map = dlg.querySelector('#ip-map');
  const svg = map.querySelector('.ip-links');
  const NS = 'http://www.w3.org/2000/svg';
  // Ce qui circule d'une rubrique à l'autre (le Guide est indépendant).
  const LINKS = [
    ['lecons', 'dictionnaire', 'décorticage'],
    ['lecons', 'expressions', 'méthode'],
    ['lecons', 'atelier', 'Traduire · Écouter'],
    ['dictionnaire', 'atelier', 'Mots'],
    ['expressions', 'atelier', 'Mots'],
    ['grammaire', 'atelier', 'exercices'],
  ];
  let current = 'lecons';
  const node = id => map.querySelector(`.ip-node[data-node="${id}"]`);

  function drawLinks() {
    svg.replaceChildren();
    const box = map.getBoundingClientRect();
    if (!box.width || getComputedStyle(svg).display === 'none') return;
    for (const [a, b, label] of LINKS) {
      const ra = node(a).getBoundingClientRect(), rb = node(b).getBoundingClientRect();
      const x1 = ra.left + ra.width / 2 - box.left, y1 = ra.top + ra.height / 2 - box.top;
      const x2 = rb.left + rb.width / 2 - box.left, y2 = rb.top + rb.height / 2 - box.top;
      const on = current === a || current === b;
      const line = document.createElementNS(NS, 'line');
      Object.entries({ x1, y1, x2, y2 }).forEach(([k, v]) => line.setAttribute(k, v.toFixed(1)));
      if (on) line.classList.add('on');
      const text = document.createElementNS(NS, 'text');
      // Étiquette au milieu de l'espace libre entre les deux cases.
      const horizontal = Math.abs(y1 - y2) < 4, vertical = Math.abs(x1 - x2) < 4;
      let mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      if (horizontal) my -= 8;
      if (!horizontal && !vertical) { mx = x1 + (x2 - x1) * 0.3; my = y1 + (y2 - y1) * 0.3; }
      if (vertical) my += 10;
      text.setAttribute('x', mx.toFixed(1)); text.setAttribute('y', my.toFixed(1));
      text.setAttribute('text-anchor', vertical ? 'end' : 'middle');
      if (vertical) text.setAttribute('x', (mx - 8).toFixed(1));
      text.setAttribute('dominant-baseline', 'middle');
      text.textContent = label;
      if (on) text.classList.add('on');
      svg.append(line, text);
    }
  }
  new ResizeObserver(drawLinks).observe(map);

  function pick(id, scroll = false) {
    current = id;
    dlg.querySelectorAll('.ip-node,.ip-tool').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.node === id)));
    let shown = null;
    dlg.querySelectorAll('.ip-detail').forEach(d => { d.hidden = d.dataset.for !== id; if (!d.hidden) shown = d; });
    drawLinks();
    // Sur petit écran, la fiche est sous le schéma : on l'amène à l'écran.
    if (scroll) reveal(shown);
  }

  // Amène à l'écran une fiche qui s'affiche sous le schéma, si elle n'y est pas déjà.
  function reveal(el) {
    if (!el) return;
    const r = el.getBoundingClientRect(), b = body.getBoundingClientRect();
    if (r.top > b.bottom - 80 || r.top < b.top) el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  // ——— Parcours ———
  function step(n) {
    dlg.querySelectorAll('[data-step]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.step === n)));
    dlg.querySelectorAll('[data-step-text]').forEach(p => { p.hidden = p.dataset.stepText !== n; });
  }

  // ——— Sous le capot ———
  function tech(id) {
    dlg.querySelectorAll('.it-node').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tech === id)));
    dlg.querySelectorAll('.it-detail[data-tech-for]').forEach(d => { d.hidden = d.dataset.techFor !== id; });
    dlg.querySelector('.it-empty').hidden = !!id;
  }

  dlg.addEventListener('click', (e) => {
    const n = e.target.closest('[data-node]');
    if (n) { pick(n.dataset.node, true); return; }
    const s = e.target.closest('[data-step]');
    if (s) { step(s.dataset.step); return; }
    const t = e.target.closest('[data-tech]');
    if (t) { tech(t.dataset.tech); reveal(dlg.querySelector(`.it-detail[data-tech-for="${t.dataset.tech}"]`)); return; }
    // « Ouvrir la rubrique » : on ferme la page et on y va.
    const go = e.target.closest('[data-info-go]');
    if (go) { dlg.close(); location.hash = go.dataset.infoGo; return; }
    // « Essayer » un outil du haut : on ferme la page et on actionne le vrai bouton.
    const tryIt = e.target.closest('[data-info-try]');
    if (tryIt) { dlg.close(); setTimeout(() => document.querySelector(`.tools [data-action="${tryIt.dataset.infoTry}"], [data-action="${tryIt.dataset.infoTry}"]`)?.click(), 0); }
  });
  tech(null);

  // ——— Petit « i » à côté du titre de chaque rubrique (3 décembre 2026, demande de CilMac) ———
  // Il ouvre la fiche de la rubrique, la même que dans « Mode d'emploi » (un seul texte à tenir à jour).
  const rh = document.getElementById('rubric-help');
  let rhFor = 'lecons';
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rubric-help]');
    if (!b) return;
    const src = dlg.querySelector(`.ip-detail[data-for="${b.dataset.rubricHelp}"]`);
    if (!src) return;
    rhFor = b.dataset.rubricHelp;
    const card = src.cloneNode(true);
    card.hidden = false;
    card.querySelectorAll('[data-info-go]').forEach(x => x.remove());
    card.querySelector('h4')?.setAttribute('id', 'rubric-help-title');
    rh.querySelector('.rh-body').replaceChildren(card);
    rh.showModal();
    rh.style.setProperty('--rh-c', getComputedStyle(card).getPropertyValue('--ip-c').trim() || '#91a583');
    rh.querySelector('.rh-body').scrollTop = 0;
  });
  rh.querySelector('.rh-close').addEventListener('click', () => rh.close());
  rh.querySelector('.rh-more').addEventListener('click', () => { rh.close(); dlg.showModal(); pick(rhFor); });
  rh.addEventListener('click', (e) => {
    const tryIt = e.target.closest('[data-info-try]');
    if (tryIt) { rh.close(); setTimeout(() => document.querySelector(`.tools [data-action="${tryIt.dataset.infoTry}"], [data-action="${tryIt.dataset.infoTry}"]`)?.click(), 0); return; }
    if (e.target !== rh) return;
    const r = rh.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) rh.close();
  });
})();
