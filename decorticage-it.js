/* Décorticage mot par mot, transposé du modèle japonais (decorticage.js / decorticage-auto.js).
   Moteur déterministe, sans réseau ni IA : chaque mot de la phrase est cherché dans le dictionnaire
   de la méthode, sous sa forme exacte ou par des listes fermées (articles, prépositions contractées,
   élisions, troncatures, déterminants). Rien n’est deviné : un mot non retrouvé reste « à compléter ». */
(function(root) {
  'use strict';
  const norm = s => String(s || '').normalize('NFC').replace(/’/g, "'").toLowerCase();
  const LETTER = 'A-Za-zÀ-ÖØ-öø-ÿ';
  const TOKEN = new RegExp(`[${LETTER}]+(?:-[${LETTER}]+)*'?|\\d+(?:[.,:]\\d+)*`, 'gu');

  // Listes fermées. Chaque forme renvoie à une ou plusieurs lectures possibles ; toutes sont affichées.
  const rules = new Map();
  const add = (form, base, role, cats) => {
    if (!rules.has(form)) rules.set(form, []);
    rules.get(form).push({ bases: [].concat(base), role, cats });
  };
  const ARTICLE_DEF = /article défini/, ARTICLE_INDEF = /article indéfini|numéral/, PRON = /pronom/;

  for (const f of ['lo', 'la', 'i', 'gli', 'le', "l'"]) add(f, 'il', 'Article défini, forme de « il »', ARTICLE_DEF);
  for (const f of ['la', 'le', "l'"]) add(f, 'lo', 'Ou pronom complément, forme de « lo »', PRON);
  add('li', 'lo', 'Pronom complément, forme de « lo » (masculin pluriel)', PRON);
  for (const f of ['un', "un'"]) add(f, 'uno', 'Article indéfini ou nombre, forme de « uno »', ARTICLE_INDEF);
  add('una', 'uno', 'Forme féminine de « uno »');

  const preps = { di: 'de', a: 'a', da: 'da', in: 'ne', su: 'su' };
  for (const [prep, stem] of Object.entries(preps)) {
    for (const end of ['l', 'llo', 'lla', 'i', 'gli', 'lle', "ll'"]) {
      add(stem + end, [prep, 'il'], `Préposition contractée : « ${prep} » + article défini`, null);
    }
  }
  add('col', ['con', 'il'], 'Préposition contractée : « con » + article défini', null);
  add('coi', ['con', 'il'], 'Préposition contractée : « con » + article défini', null);
  add('dai', 'dare', 'Ou verbe « dare » : tu donnes ; « dai ! » = allez !', /verbe/);

  const elided = {
    "c'": 'ci', "d'": 'di', "anch'": 'anche', "quell'": 'quello', "quest'": 'questo', "com'": 'come',
    "tutt'": 'tutto', "cos'": 'cosa', "cent'": 'cento', "dov'": 'dove', "n'": 'ne', "s'": 'si',
    "mezz'": 'mezzo', "senz'": 'senza', "quand'": 'quando', "m'": 'mi', "t'": 'ti', "v'": 'vi',
    "bell'": 'bello', "sant'": 'santo', "buon'": 'buono', "nessun'": 'nessuno', "grand'": 'grande'
  };
  for (const [form, base] of Object.entries(elided)) add(form, base, `Forme élidée de « ${base} » (devant voyelle)`);
  add("po'", 'poco', 'Forme tronquée de « poco » : un po’ = un peu');
  add("gliel'", ['gli', 'lo'], 'Forme élidée de « glielo » ou « gliela » : gli + lo / la');
  for (const [form, base] of Object.entries({ "va'": 'andare', "sta'": 'stare', "fa'": 'fare', "da'": 'dare', "di'": 'dire' })) {
    add(form, base, `Impératif tronqué de « ${base} » (tu)`, /verbe/);
  }
  for (const [form, base] of Object.entries({ ad: 'a', ed: 'e', od: 'o' })) add(form, base, `Forme de « ${base} » devant voyelle`);

  const truncated = {
    quel: 'quello', bel: 'bello', buon: 'buono', gran: 'grande', san: 'santo', signor: 'signore',
    nessun: 'nessuno', qual: 'quale', ben: 'bene', fin: 'fino', dottor: 'dottore', professor: 'professore',
    alcun: 'alcuno', ciascun: 'ciascuno', mal: 'male', ingegner: 'ingegnere', maggior: 'maggiore', miglior: 'migliore',
    qualcun: 'qualcuno', minor: 'minore', peggior: 'peggiore'
  };
  for (const [form, base] of Object.entries(truncated)) add(form, base, `Forme tronquée de « ${base} »`);

  for (const [form, base] of Object.entries({ ce: 'ci', me: 'mi', te: 'ti', se: 'si', ve: 'vi' })) {
    add(form, base, `Ou forme de « ${base} » devant lo, la, li, le, ne`, PRON);
  }
  for (const end of ['lo', 'la', 'li', 'le', 'ne']) add('glie' + end, ['gli', end === 'ne' ? 'ne' : 'lo'], `Pronoms combinés : gli + ${end}`);

  // Déterminants et indéfinis : accord en genre et en nombre (liste fermée).
  const agreement = {
    questo: ['questa', 'questi', 'queste'], quello: ['quella', 'quelli', 'quelle', 'quei', 'quegli'],
    mio: ['mia', 'miei', 'mie'], tuo: ['tua', 'tuoi', 'tue'], suo: ['sua', 'suoi', 'sue'],
    nostro: ['nostra', 'nostri', 'nostre'], vostro: ['vostra', 'vostri', 'vostre'],
    tutto: ['tutta', 'tutti', 'tutte'], molto: ['molta', 'molti', 'molte'], poco: ['poca', 'pochi', 'poche'],
    tanto: ['tanta', 'tanti', 'tante'], troppo: ['troppa', 'troppi', 'troppe'], altro: ['altra', 'altri', 'altre'],
    quanto: ['quanta', 'quanti', 'quante'], stesso: ['stessa', 'stessi', 'stesse'],
    alcuno: ['alcuna', 'alcuni', 'alcune'], nessuno: ['nessuna'], ciascuno: ['ciascuna'], proprio: ['propria', 'propri', 'proprie']
  };
  for (const f of ['bei', 'begli', 'belle', 'belli', 'bella']) add(f, 'bello', 'Forme accordée de « bello »');
  for (const [base, forms] of Object.entries(agreement)) for (const f of forms) add(f, base, `Forme accordée de « ${base} »`);

  // Repères de construction : règles très simples, appliquées seulement quand les mots concernés
  // n’ont qu’une lecture possible. Ils signalent une construction ; ils n’analysent pas toute la phrase.
  const labelsOf = (seg, lemma) => seg.candidates.filter(c => c.entry.mot === lemma)
    .flatMap(c => c.role && c.role.includes(' : ') ? c.role.slice(c.role.indexOf(' : ') + 3).split(' ; ') : ['forme de base']);
  const only = (seg, lemma) => !!seg && seg.candidates.length > 0 && seg.candidates.every(c => c.entry.mot === lemma);
  const isVerb = c => (c.entry.categorie_grammaticale || '') === 'verbe';
  const low = seg => norm(seg.text);
  const isInfinitive = seg => !!seg && seg.candidates.some(c => isVerb(c) && ((c.origin === 'dictionary' && norm(c.entry.mot) === low(seg)) || /infinitif/.test(c.role)));
  const participleOf = seg => seg && seg.candidates.find(c => isVerb(c) && /: participe passé/.test(c.role));
  const allLabels = seg => seg.candidates.flatMap(c => c.role && c.role.includes(' : ') ? c.role.slice(c.role.indexOf(' : ') + 3).split(' ; ') : ['?']);
  const allVerbWith = (seg, re) => seg.candidates.length > 0 && seg.candidates.every(isVerb) && allLabels(seg).every(l => re.test(l));
  const CLITIC = new Set(['mi', 'ti', 'si', 'ci', "c'", 'vi', 'lo', 'la', "l'", 'li', 'le', 'ne', 'gli', 'me', 'te', 'se', 'ce', 've', 'glielo', 'gliela', 'glieli', 'gliele', 'gliene', "m'", "t'", "s'", "v'", "n'"]);
  const FILLERS = new Set(['non', 'già', 'mai', 'ancora', 'anche', 'sempre', 'appena', 'proprio', 'solo', 'pure', 'più', 'tanto', 'molto', 'poco', 'bene', 'davvero', 'quasi', 'subito', 'tutto', 'tutti']);
  const NEG = new Set(['mai', 'niente', 'nulla', 'nessuno', 'nessuna', 'nessun', 'neanche', 'nemmeno', 'neppure', 'mica', 'affatto']);
  const ESSERE_3 = new Set(['è', 'era', 'erano', 'sono', 'sarà', 'saranno', 'sarebbe', 'sarebbero', 'sia', 'siano', 'fosse', 'fossero', 'fu', 'furono', 'stato', 'stata', 'stati', 'state']);
  const COMPOUND = [
    [/^présent/, 'passé composé', 'G24', 'G25'], [/^imparfait/, 'plus-que-parfait', 'G27', 'G27'], [/^futur/, 'futur antérieur', 'G29', 'G29'],
    [/^conditionnel/, 'conditionnel passé', 'G31', 'G31'], [/^subjonctif présent/, 'subjonctif passé', 'G32', 'G32'], [/^subjonctif imparfait/, 'subjonctif plus-que-parfait', 'G38', 'G38'],
    [/^passé simple/, 'passé antérieur', 'G28', 'G28'], [/^gérondif/, 'gérondif passé', 'G43', 'G43'], [/^forme de base|^infinitif/, 'infinitif passé', 'G43', 'G43']
  ];

  function reperes(segs, text) {
    const out = [], seen = new Set(), used = new Set();
    const add = (key, label, fiche) => { if (!seen.has(key)) { seen.add(key); out.push({ label, fiche }); } };
    // Deux mots sont « voisins » si seuls des adverbes courts les séparent, sans ponctuation entre eux.
    const next = (i, max = 2) => {
      for (let j = i + 1, k = 0; j < segs.length && k <= max; j++) {
        if (/[.,;:!?…«»“”()–—]/.test(text.slice(segs[j - 1].end, segs[j].at))) return -1;
        if (FILLERS.has(low(segs[j]))) { k++; continue; }
        return j;
      }
      return -1;
    };
    const quote = (i, j) => `« ${text.slice(segs[i].at, segs[j].end)} »`;
    const t = text.trim();
    if (/\?\s*[»”"]?$/.test(t)) add('question', 'Question : l’ordre des mots peut rester celui d’une affirmation ; l’intonation et le point d’interrogation font la question.', 'G03');

    segs.forEach((s, i) => {
      const w = low(s);
      // Négation : seulement si un verbe suit (en sautant les pronoms compléments), pas dans « americani e non ».
      let v = i + 1; while (segs[v] && CLITIC.has(low(segs[v]))) v++;
      if (w === 'non' && segs[v] && segs[v].candidates.some(isVerb)) {
        const j = segs.slice(i + 1).findIndex(x => NEG.has(low(x)));
        if (j >= 0) add('neg2', `Double négation : non … ${low(segs[i + 1 + j])}. En italien, non reste devant le verbe même quand un autre mot négatif suit.`, 'G04');
        else add('neg', 'Négation : non se place devant le verbe (et devant les pronoms compléments).', 'G04');
      }
      // « il y a » : pas quand ci veut dire « y » devant un temps composé (ci è andato, ci sono stato, io ci sono vissuta).
      const be = segs[i + 1], after = segs[i + 2] && low(segs[i + 2]);
      const compound = be && after && participleOf(segs[i + 2]) && !(/^stat[oaie]$/.test(after) && (low(be) !== 'sono' || /^stat[ie]$/.test(after)));
      if ((w === "c'" || w === 'ci') && be && ESSERE_3.has(low(be)) && only(be, 'essere') && !compound && low(segs[i - 1] || { text: '' }) !== 'io' && !(low(be) === 'sono' && after === 'io')) {
        add('ce', `${quote(i, i + 1)} : « il y a » (ci + essere, accordé avec ce qui suit).`, 'G11');
      }
      // Auxiliaire + participe passé.
      for (const aux of ['avere', 'essere']) {
        if (!only(s, aux) || used.has(i)) continue;
        const j = next(i);
        if (j < 0) continue;
        let p = participleOf(segs[j]);
        if (!p) continue;
        used.add(i);
        // essere + participe : on écarte un participe qui est aussi un adjectif ou un nom du dictionnaire (« è aperto »),
        // sauf après un pronom réfléchi (mi sono sbagliato), où c’est bien un temps composé.
        const reflexive = i > 0 && /^(mi|ti|si|ci|vi|m'|t'|s')$/.test(low(segs[i - 1]));
        if (aux === 'essere' && !reflexive && segs[j].candidates.some(c => !isVerb(c) && c.origin === 'dictionary')) continue;
        // Toutes les lectures de l’auxiliaire : aveste = passé simple ou subjonctif imparfait → deux temps possibles.
        const rows = [...new Set(labelsOf(s, aux).map(l => COMPOUND.find(([re]) => re.test(l))).filter(Boolean))];
        if (!rows.length) continue;
        const pcSubj = rows.length === 2 && rows[0][1] === 'passé composé' && rows[1][1] === 'subjonctif passé';
        const row = rows.length === 1 ? rows[0] : pcSubj ? [null, 'passé composé (même forme au subjonctif passé)', rows[0][2], rows[0][3]] : [null, rows.map(r => r[1]).join(' ou '), rows[0][2], rows[0][3]];
        used.add(i); used.add(j);
        let k = j;
        if (aux === 'essere' && /^stat[oaie]$/.test(low(segs[j]))) { const k2 = next(j, 0); if (k2 > 0 && participleOf(segs[k2]) && !segs[k2].candidates.some(c => !isVerb(c) && c.origin === 'dictionary')) { k = k2; used.add(k2); } }
        if (aux === 'avere') add('aux-' + row[1], `${quote(i, k)} : ${row[1]}, avec avere + participe passé.`, row[2]);
        else if (k !== j) add('passif-' + row[1], `${quote(i, k)} : essere + stato + participe passé, forme passive (${row[1]}). Le participe s’accorde avec le sujet.`, 'G36');
        else add('aux-e-' + row[1], `${quote(i, k)} : essere + participe passé, soit ${row[1]} d’un verbe qui se conjugue avec essere, soit forme passive ou simple état ; la traduction tranche. Le participe s’accorde avec le sujet.`, row[3]);
      }
      // Modal + infinitif.
      for (const modal of ['potere', 'volere', 'dovere', 'sapere']) {
        if (!only(s, modal)) continue;
        const j = next(i);
        if (j > 0 && isInfinitive(segs[j])) add('modal-' + modal, `${quote(i, j)} : ${modal} + infinitif ; le second verbe reste à l’infinitif.`, 'G17');
      }
      // stare + gérondif ; stare per + infinitif.
      if (only(s, 'stare')) {
        const j = next(i, 1);
        if (j > 0 && segs[j].candidates.some(c => isVerb(c) && /gérondif/.test(c.role))) { add('stare-ger', `${quote(i, j)} : stare + gérondif, une action en cours (« être en train de »).`, 'G18'); used.add(j); }
        if (low(segs[i + 1] || { text: '' }) === 'per' && isInfinitive(segs[i + 2])) { add('stare-per', `${quote(i, i + 2)} : stare per + infinitif, « être sur le point de ».`, 'G18'); used.add(i + 1); }
      }
      // per + infinitif = but (sauf après grazie / scusa, et sauf infinitif passé, qui exprime la cause).
      if (w === 'per' && !used.has(i) && isInfinitive(segs[i + 1]) && !/^(grazie|scus[aie]|scusate)$/.test(low(segs[i - 1] || { text: '' }))) {
        const inf = segs[i + 1], after = segs[i + 2];
        const past = /^(aver|avere|esser|essere)$/.test(low(inf)) && after && participleOf(after);
        if (!past) add('per-inf', `${quote(i, i + 1)} : per + infinitif exprime le but (« pour » + infinitif).`, null);
      }
      // piacere : ce qui plaît est le sujet.
      if (only(s, 'piacere') && s.candidates.some(c => c.role)) add('piacere', `${quote(i, i)} : avec piacere, ce qui plaît est le sujet du verbe ; la personne est un complément (mi piace = cela me plaît).`, 'G16');
      // Temps sans ambiguïté.
      if (!used.has(i) && allVerbWith(s, /^futur/)) add('fut', `${quote(i, i)} : futur.`, 'G29');
      if (!used.has(i) && allVerbWith(s, /^conditionnel/)) add('cond', `${quote(i, i)} : conditionnel (souhait poli, conseil, hypothèse).`, 'G30');
      if (!used.has(i) && allVerbWith(s, /^passé simple/)) add('ps', `${quote(i, i)} : passé simple, temps du récit.`, 'G28');
      if (!used.has(i) && allVerbWith(s, /^subjonctif imparfait/)) add('cimp', `${quote(i, i)} : subjonctif imparfait.`, 'G32');
      if (!used.has(i) && allVerbWith(s, /^gérondif$/)) add('ger', `${quote(i, i)} : gérondif employé seul (« en » + participe présent, ou « comme », « pendant que » selon le sens).`, 'G43');
      if (s.candidates.length && s.candidates.every(c => isVerb(c) && /\+ pronom/.test(c.role))) {
        const m = s.candidates[0].role.match(/pronom « ([^»]+) »/);
        add('encl', `${quote(i, i)} : pronom attaché à la fin du verbe (${m ? m[1].trim() : ''}).`, /\+/.test(m?.[1] || '') ? 'G20' : 'G19');
      }
    });
    // Hypothèse : se + subjonctif imparfait … conditionnel.
    const si = segs.findIndex(x => low(x) === 'se');
    if (si >= 0) {
      const subj = segs.slice(si + 1).some(x => allVerbWith(x, /^subjonctif (imparfait|plus)/) || (only(x, 'avere') || only(x, 'essere')) && labelsOf(x, x.candidates[0].entry.mot).every(l => /^subjonctif imparfait/.test(l)));
      const cond = segs.some(x => x.candidates.length && x.candidates.every(isVerb) && allLabels(x).every(l => /^conditionnel/.test(l)));
      if (subj && cond) add('hyp', (si > 0 && low(segs[si - 1]) === 'come') ? 'Come se + subjonctif imparfait : « comme si ».' : 'Hypothèse : se + subjonctif (imparfait ou plus-que-parfait), puis conditionnel dans la principale.', (si > 0 && low(segs[si - 1]) === 'come') ? 'G39' : 'G33');
      else if (subj && si > 0 && low(segs[si - 1]) === 'come') add('comese', 'Come se + subjonctif imparfait : « comme si ».', 'G39');
    }
    return out;
  }

  function create(vocabulary) {
    const index = new Map();
    for (const word of vocabulary) {
      const k = norm(word.mot);
      if (!index.has(k)) index.set(k, []);
      index.get(k).push(word);
    }
    // Lot B : formes fléchies engendrées à partir du dictionnaire (decorticage-formes-it.js).
    const Formes = root.DecorticageFormes || (typeof module !== 'undefined' && module.exports ? require('./decorticage-formes-it.js') : null);
    const forms = Formes ? Formes.build(vocabulary) : null;
    const formRole = x => `Forme de « ${x.entry.mot} » : ${x.label}`;
    const lookup = (base, cats) => (index.get(base) || []).filter(w => !cats || cats.test(w.categorie_grammaticale || ''));

    function candidatesFor(key) {
      const out = [], seen = new Set();
      const push = (entry, role, origin) => { if (!seen.has(entry.id)) { seen.add(entry.id); out.push({ entry, role, origin }); } };
      for (const entry of index.get(key) || []) push(entry, '', 'dictionary');
      for (const rule of rules.get(key) || []) {
        for (const base of rule.bases) for (const entry of lookup(base, rule.bases.length > 1 && base === 'il' ? ARTICLE_DEF : rule.cats)) push(entry, rule.role, 'rule');
      }
      // Mots grammaticaux des listes fermées (agli, dai…) : pas de lecture fléchie en plus.
      if (forms && !rules.has(key)) for (const x of forms.forms(key)) push(x.entry, formRole(x), 'form');
      return out;
    }
    // Lectures de second rang, seulement quand rien d’autre ne convient : pronom attaché au verbe, superlatif, féminin.
    function secondary(key) {
      if (!forms) return [];
      const found = forms.withClitic(key).concat(forms.fallback(key));
      const seen = new Set();
      return found.filter(x => !seen.has(x.entry.id + x.label) && seen.add(x.entry.id + x.label)).map(x => ({ entry: x.entry, role: formRole(x), origin: 'form' }));
    }
    const kindOf = c => c.some(x => x.origin === 'dictionary') ? 'dictionary' : c.some(x => x.origin === 'rule') ? 'rule' : 'form';

    function analyze(text) {
      // L’apostrophe typographique est ramenée à ' pour la recherche ; l’affichage garde le texte d’origine.
      const original = String(text || '').normalize('NFC'), source = original.replace(/’/g, "'");
      const raw = [...source.matchAll(TOKEN)].map(m => ({ text: original.slice(m.index, m.index + m[0].length), at: m.index }));
      const segments = [];
      for (let i = 0; i < raw.length; i++) {
        const tok = raw[i], key = norm(tok.text);
        // Entrées de plusieurs mots du dictionnaire (luna park, low cost…).
        const next = raw[i + 1];
        if (next && /^\s+$/.test(source.slice(tok.at + tok.text.length, next.at))) {
          const pair = `${key} ${norm(next.text)}`;
          if (index.has(pair)) {
            segments.push({ at: tok.at, end: next.at + next.text.length, text: `${tok.text} ${next.text}`, kind: 'dictionary', candidates: index.get(pair).map(entry => ({ entry, role: '', origin: 'dictionary' })) });
            i++; continue;
          }
        }
        if (/^\d/.test(key)) { segments.push({ at: tok.at, end: tok.at + tok.text.length, text: tok.text, kind: 'number', candidates: [] }); continue; }
        let candidates = candidatesFor(key);
        // Mot composé avec trait d’union : luna-park = luna park dans le dictionnaire.
        if (!candidates.length && key.includes('-')) candidates = candidatesFor(key.replace(/-/g, ' '));
        // Mot composé avec trait d’union absent du dictionnaire : on cherche chaque partie.
        if (!candidates.length && key.includes('-')) {
          for (const part of tok.text.split('-')) {
            let c = candidatesFor(norm(part));
            if (!c.length) c = secondary(norm(part));
            segments.push({ at: tok.at, end: tok.at + tok.text.length, text: part, kind: c.length ? kindOf(c) : 'unknown', candidates: c });
          }
          continue;
        }
        if (candidates.length) {
          segments.push({ at: tok.at, end: tok.at + tok.text.length, text: tok.text, kind: kindOf(candidates), candidates });
          continue;
        }
        const before = source.slice(0, tok.at).trimEnd();
        const sentenceStart = !before || /[.?!…:«“"—–\-(]$/.test(before);
        if (/^[A-ZÀ-ÖØ-Þ]/.test(tok.text) && !sentenceStart) { segments.push({ at: tok.at, end: tok.at + tok.text.length, text: tok.text, kind: 'proper', candidates: [] }); continue; }
        candidates = secondary(key);
        segments.push({ at: tok.at, end: tok.at + tok.text.length, text: tok.text, kind: candidates.length ? 'form' : 'unknown', candidates });
      }
      const counts = { dictionary: 0, rule: 0, form: 0, number: 0, proper: 0, unknown: 0 };
      for (const s of segments) counts[s.kind]++;
      return { segments, counts, partial: counts.unknown > 0, reperes: reperes(segments, source) };
    }
    return { analyze };
  }

  const api = { create, rules };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DecorticageIt = api;
})(globalThis);
