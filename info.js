// Fenêtre « À propos » : onglets accessibles (flèches, Début, Fin), fermeture par ✕, Échap ou clic sur le voile.
// Transposée de la fenêtre d'information de Météo_IA. L'ouverture reste dans app.js (bouton ⓘ).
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
    body.scrollTop = 0;
    if (focus) tab.focus();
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
  // À la fermeture, on revient sur « Mode d'emploi » : la fenêtre se rouvre toujours au même endroit.
  dlg.addEventListener('close', () => selectTab(tabs[0]));
  // Clic sur le voile : fermeture. Un bouton activé au clavier envoie un clic en (0, 0) : seule la cible
  // « le dialogue lui-même » avec des coordonnées hors du cadre compte.
  dlg.addEventListener('click', (e) => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
  });
})();
