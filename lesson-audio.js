/* Shared synthesis player: one utterance at a time, cancellable repetition gaps. */
const LessonAudio = (() => {
  let queue = [], index = 0, generation = 0, timer = null;
  let active = false, paused = false, waiting = false, remaining = 0, deadline = 0;
  let currentUtterance = null;

  function refresh() {
    const pause = document.querySelector('#pause-audio');
    if (pause) {
      const label = paused ? 'Reprendre l’écoute' : 'Mettre l’écoute en pause';
      // Visible seulement pendant l'écoute d'une leçon, pause comprise (3 décembre 2026, accord de CilMac) :
      // auparavant (modèle japonais) il restait affiché, grisé, sur toute la page des leçons.
      pause.hidden = !active || (typeof route === 'function' && route().tab !== 'lecons');
      pause.disabled = !active;
      pause.setAttribute('aria-pressed', String(paused));
      pause.setAttribute('aria-label', label);
      pause.title = label;
    }
    document.querySelector('#set-try')?.setAttribute('aria-pressed', String(active));
    const status = document.querySelector('#lesson-audio-status');
    if (status) status.textContent = active ? `${paused ? 'En pause' : 'Écoute'} · ${index + 1} / ${queue.length}` : '';
    document.querySelectorAll('.lesson-card.is-playing').forEach(el => el.classList.remove('is-playing'));
    const card = active && queue[index]?.ref ? document.getElementById(queue[index].ref) : null;
    card?.classList.add('is-playing');
    follow(card);
  }

  // Garde à l'écran la phrase en cours de lecture, sans la cacher sous la barre du haut ni sous le lecteur du bas.
  let followed = null;
  function follow(card) {
    if (!card || card === followed) { if (!card) followed = null; return; }
    followed = card;
    const r = card.getBoundingClientRect();
    const top = (document.querySelector('#context-return:not([hidden])')?.offsetHeight || 0) + 12;
    const bottom = innerHeight - (document.querySelector('.audio-player')?.offsetHeight || 0) - 30;
    if (r.top >= top && r.bottom <= bottom) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    card.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }

  function stop() {
    generation++;
    clearTimeout(timer);
    active = paused = waiting = false;
    queue = [];
    currentUtterance = null;
    window.speechSynthesis?.cancel();
    refresh();
  }

  function schedule(token, delay) {
    waiting = true;
    remaining = delay;
    deadline = Date.now() + delay;
    if (!paused) timer = setTimeout(() => {
      if (token !== generation || !active) return;
      waiting = false;
      index++;
      next(token);
    }, delay);
  }

  function next(token) {
    if (token !== generation || !active) return;
    if (index >= queue.length) { stop(); return; }
    const voices = italianVoices();
    const voice = voices.find(v => v.voiceURI === settings.voice) || preferredVoice(voices);
    if (!voice) { stop(); notify('Aucune voix italienne disponible. Choisissez une voix dans les réglages.'); return; }
    const utterance = new SpeechSynthesisUtterance(queue[index].text);
    currentUtterance = utterance;
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = Number(queue[index].rate || settings.rate);
    utterance.onend = () => {
      if (token !== generation) return;
      currentUtterance = null;
      if (index === queue.length - 1) stop();
      else schedule(token, Number(settings.gap ?? 2000));
    };
    utterance.onerror = event => {
      if (token !== generation) return;
      stop();
      if (!['interrupted', 'canceled'].includes(event.error)) notify('Lecture interrompue. Essayez une autre voix italienne.');
    };
    refresh();
    window.speechSynthesis.speak(utterance);
  }

  function play(items) {
    stop();
    if (!window.speechSynthesis) { notify('Synthèse vocale indisponible dans ce navigateur.'); return; }
    queue = items.filter(item => item.text?.trim());
    if (!queue.length) return;
    index = 0;
    active = true;
    next(generation);
  }

  function togglePause() {
    if (!active) return;
    paused = !paused;
    if (waiting) {
      if (paused) { remaining = Math.max(0, deadline - Date.now()); clearTimeout(timer); }
      else schedule(generation, remaining);
    }
    else if (paused) window.speechSynthesis.pause();
    else window.speechSynthesis.resume();
    refresh();
  }

  if (typeof window.addEventListener === 'function') window.addEventListener('hashchange', refresh);
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('DOMContentLoaded', refresh);
  return { play, stop, togglePause, refresh };
})();
