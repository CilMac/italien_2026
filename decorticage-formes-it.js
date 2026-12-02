/* Formes fléchies pour le décorticage (lot B) : conjugaisons, pluriels, féminins.
   On part des entrées du dictionnaire de la méthode et on engendre leurs formes ; une forme de la phrase
   n’est rattachée que si elle figure dans ce qui a été engendré. Pas d’apprentissage ni de devinette :
   règles régulières de la grammaire italienne + tables des verbes irréguliers du dictionnaire. */
(function(root) {
  'use strict';
  const PERS = ['io', 'tu', 'lui, lei', 'noi', 'voi', 'loro'];
  const list = s => s.split(' ');

  const END = {
    are: { pres: 'o i a iamo ate ano', imp: 'avo avi ava avamo avate avano', rem: 'ai asti ò ammo aste arono', cong: 'i i i iamo iate ino', cimp: 'assi assi asse assimo aste assero', ger: 'ando', part: 'ato', impv: ['a', 'iamo', 'ate'], fut: 'er' },
    ere: { pres: 'o i e iamo ete ono', imp: 'evo evi eva evamo evate evano', rem: 'ei/etti esti é/è/ette emmo este erono/ettero', cong: 'a a a iamo iate ano', cimp: 'essi essi esse essimo este essero', ger: 'endo', part: 'uto', impv: ['i', 'iamo', 'ete'], fut: 'er' },
    ire: { pres: 'o i e iamo ite ono', imp: 'ivo ivi iva ivamo ivate ivano', rem: 'ii isti ì immo iste irono', cong: 'a a a iamo iate ano', cimp: 'issi issi isse issimo iste issero', ger: 'endo', part: 'ito', impv: ['i', 'iamo', 'ite'], fut: 'ir' }
  };
  const FUT = list('ò ai à emo ete anno'), COND = list('ei esti ebbe emmo este ebbero');
  const ISC = new Set(list('capire concepire condire contribuire costituire costruire dimagrire finire garantire gradire inserire partorire patire preferire rabbrividire restituire ricostruire riferire rifinire seppellire spedire stabilire tramortire trasferire unire usufruire tossire'));
  const ISC_BOTH = new Set(['tossire']);

  // Verbes irréguliers (formes de référence). pres/cong/rem : 6 personnes, « - » = forme régulière, « 0 » = pas de forme.
  // base : infinitif servant aux temps réguliers (fare → facere : facevo, facendo…). remS : radical fort du passé simple.
  const IRR = {
    essere: { pres: 'sono sei è siamo siete sono', imp: 'ero eri era eravamo eravate erano', rem: 'fui fosti fu fummo foste furono', fut: 'sar', cong: 'sia sia sia siamo siate siano', cimp: 'fossi fossi fosse fossimo foste fossero', impv: 'sii - siate', part: 'stato', ger: 'essendo' },
    avere: { pres: 'ho hai ha abbiamo avete hanno', rem: 'ebbi avesti ebbe avemmo aveste ebbero', fut: 'avr', cong: 'abbia abbia abbia abbiamo abbiate abbiano', impv: 'abbi - abbiate' },
    andare: { pres: 'vado vai va andiamo andate vanno', fut: 'andr', cong: 'vada vada vada andiamo andiate vadano', impv: "vai/va' - -" },
    fare: { base: 'facere', pres: 'faccio fai fa facciamo fate fanno', rem: 'feci facesti fece facemmo faceste fecero', fut: 'far', cong: 'faccia faccia faccia facciamo facciate facciano', impv: "fai/fa' - fate", part: 'fatto' },
    stare: { pres: 'sto stai sta stiamo state stanno', rem: 'stetti stesti stette stemmo steste stettero', fut: 'star', cong: 'stia stia stia stiamo stiate stiano', cimp: 'stessi stessi stesse stessimo steste stessero', impv: "stai/sta' - -" },
    dare: { pres: 'do dai dà diamo date danno', rem: 'diedi/detti desti diede/dette demmo deste diedero/dettero', fut: 'dar', cong: 'dia dia dia diamo diate diano', cimp: 'dessi dessi desse dessimo deste dessero', impv: "dai/da' - -" },
    dire: { base: 'dicere', pres: 'dico dici dice diciamo dite dicono', rem: 'dissi dicesti disse dicemmo diceste dissero', fut: 'dir', cong: 'dica dica dica diciamo diciate dicano', impv: "di' - dite", part: 'detto' },
    potere: { pres: 'posso puoi può possiamo potete possono', fut: 'potr', cong: 'possa possa possa possiamo possiate possano', impv: '0 0 0' },
    volere: { impv: '0 0 0', pres: 'voglio vuoi vuole vogliamo volete vogliono', rem: 'volli volesti volle volemmo voleste vollero', fut: 'vorr', cong: 'voglia voglia voglia vogliamo vogliate vogliano' },
    dovere: { pres: 'devo/debbo devi deve dobbiamo dovete devono/debbono', fut: 'dovr', cong: 'debba debba debba dobbiamo dobbiate debbano', impv: '0 0 0' },
    sapere: { pres: 'so sai sa sappiamo sapete sanno', rem: 'seppi sapesti seppe sapemmo sapeste seppero', fut: 'sapr', cong: 'sappia sappia sappia sappiamo sappiate sappiano', impv: 'sappi - sappiate' },
    venire: { pres: 'vengo vieni viene veniamo venite vengono', rem: 'venni venisti venne venimmo veniste vennero', fut: 'verr', cong: 'venga venga venga veniamo veniate vengano', impv: 'vieni - -', part: 'venuto' },
    tenere: { pres: 'tengo tieni tiene teniamo tenete tengono', rem: 'tenni tenesti tenne tenemmo teneste tennero', fut: 'terr', cong: 'tenga tenga tenga teniamo teniate tengano', impv: 'tieni - -' },
    uscire: { pres: 'esco esci esce usciamo uscite escono', cong: 'esca esca esca usciamo usciate escano', impv: 'esci - -' },
    bere: { base: 'bevere', pres: 'bevo bevi beve beviamo bevete bevono', rem: 'bevvi bevesti bevve bevemmo beveste bevvero', fut: 'berr' },
    rimanere: { pres: 'rimango rimani rimane rimaniamo rimanete rimangono', remS: 'rimas', fut: 'rimarr', cong: 'rimanga rimanga rimanga rimaniamo rimaniate rimangano', part: 'rimasto' },
    piacere: { pres: 'piaccio piaci piace piacciamo piacete piacciono', remS: 'piacqu', cong: 'piaccia piaccia piaccia piacciamo piacciate piacciano', part: 'piaciuto' },
    sedere: { pres: 'siedo siedi siede sediamo sedete siedono', cong: 'sieda sieda sieda sediamo sediate siedano', impv: 'siedi - -' },
    morire: { pres: 'muoio muori muore moriamo morite muoiono', fut: 'morir/morr', cong: 'muoia muoia muoia moriamo moriate muoiano', impv: 'muori - -', part: 'morto' },
    salire: { pres: 'salgo sali sale saliamo salite salgono', cong: 'salga salga salga saliamo saliate salgano' },
    scegliere: { pres: 'scelgo scegli sceglie scegliamo scegliete scelgono', remS: 'scels', cong: 'scelga scelga scelga scegliamo scegliate scelgano', part: 'scelto' },
    cogliere: { pres: 'colgo cogli coglie cogliamo cogliete colgono', remS: 'cols', cong: 'colga colga colga cogliamo cogliate colgano', part: 'colto' },
    spegnere: { pres: 'spengo spegni spegne spegniamo spegnete spengono', remS: 'spens', cong: 'spenga spenga spenga spegniamo spegniate spengano', part: 'spento' },
    porre: { base: 'ponere', pres: 'pongo poni pone poniamo ponete pongono', remS: 'pos', fut: 'porr', cong: 'ponga ponga ponga poniamo poniate pongano', part: 'posto', inf: 'por' },
    durre: { base: 'ducere', pres: 'duco duci duce duciamo ducete ducono', remS: 'duss', fut: 'durr', cong: 'duca duca duca duciamo duciate ducano', part: 'dotto', inf: 'dur' },
    trarre: { base: 'traere', pres: 'traggo trai trae traiamo traete traggono', remS: 'trass', fut: 'trarr', cong: 'tragga tragga tragga traiamo traiate traggano', part: 'tratto', inf: 'trar' },
    valere: { pres: 'valgo vali vale valiamo valete valgono', remS: 'vals', fut: 'varr', cong: 'valga valga valga valiamo valiate valgano', part: 'valso' },
    cuocere: { pres: 'cuocio cuoci cuoce cuociamo cuocete cuociono', remS: 'coss', cong: 'cuocia cuocia cuocia cuociamo cuociate cuociano', part: 'cotto' },
    riempire: { pres: 'riempio riempi riempie riempiamo riempite riempiono', cong: 'riempia riempia riempia riempiamo riempiate riempiano' },
    compiere: { impv: 'compi - -', pres: 'compio compi compie compiamo compite compiono', cong: 'compia compia compia compiamo compiate compiano', part: 'compiuto' },
    vedere: { remS: 'vid', fut: 'vedr', part: 'visto/veduto' },
    provvedere: { remS: 'provvid', part: 'provvisto/provveduto' },
    vivere: { remS: 'viss', fut: 'vivr', part: 'vissuto' },
    cadere: { remS: 'cadd', fut: 'cadr' },
    nascere: { remS: 'nacqu', part: 'nato' },
    crescere: { remS: 'crebb', part: 'cresciuto' },
    conoscere: { remS: 'conobb', part: 'conosciuto' },
    rompere: { remS: 'rupp', part: 'rotto' },
    leggere: { remS: 'less', part: 'letto' },
    scrivere: { remS: 'scriss', part: 'scritto' },
    mettere: { remS: 'mis', part: 'messo' },
    prendere: { remS: 'pres', part: 'preso' },
    chiedere: { remS: 'chies', part: 'chiesto' },
    chiudere: { remS: 'chius', part: 'chiuso' },
    rispondere: { remS: 'rispos', part: 'risposto' },
    dividere: { remS: 'divis', part: 'diviso' },
    vincere: { remS: 'vins', part: 'vinto' },
    giungere: { remS: 'giuns', part: 'giunto' },
    dipingere: { remS: 'dipins', part: 'dipinto' },
    accendere: { remS: 'acces', part: 'acceso' },
    accorgere: { remS: 'accors', part: 'accorto' },
    assumere: { remS: 'assuns', part: 'assunto' },
    stringere: { remS: 'strins', part: 'stretto' },
    tendere: { remS: 'tes', part: 'teso' },
    pendere: { remS: 'pes', part: 'peso' },
    cidere: { remS: 'cis', part: 'ciso' },
    primere: { remS: 'press', part: 'presso' },
    fondere: { remS: 'fus', part: 'fuso' },
    mergere: { remS: 'mers', part: 'merso' },
    dirigere: { remS: 'diress', part: 'diretto' },
    distinguere: { remS: 'distins', part: 'distinto' },
    discutere: { remS: 'discuss', part: 'discusso' },
    connettere: { part: 'connesso' },
    riflettere: { part: 'riflettuto/riflesso' },
    muovere: { remS: 'moss', part: 'mosso' },
    mordere: { remS: 'mors', part: 'morso' },
    mungere: { remS: 'muns', part: 'munto' },
    porgere: { remS: 'pors', part: '0' }, // participe « porto » écarté : il se confondrait avec porto, porta, porte
    sorgere: { remS: 'sors', part: 'sorto' },
    proteggere: { remS: 'protess', part: 'protetto' },
    rendere: { remS: 'res', part: 'reso' },
    spendere: { remS: 'spes', part: 'speso' },
    piangere: { remS: 'pians', part: 'pianto' },
    solvere: { remS: 'sols', part: 'solto' },
    volgere: { remS: 'vols', part: 'volto' },
    sconfiggere: { remS: 'sconfiss', part: 'sconfitto' },
    friggere: { remS: 'friss', part: 'fritto' },
    perdere: { remS: 'pers', part: 'perso/perduto' },
    correre: { remS: 'cors', part: 'corso' },
    succedere: { remS: 'success', part: 'successo/succeduto' },
    piovere: { remS: 'piovv' },
    assistere: { part: 'assistito' }, insistere: { part: 'insistito' }, evolvere: { part: 'evoluto' },
    aprire: { part: 'aperto' }, coprire: { part: 'coperto' }, offrire: { part: 'offerto' }, soffrire: { part: 'sofferto' },
    seppellire: { part: 'sepolto/seppellito' }
  };
  // Composés : préfixe + verbe de la table (seulement ceux du dictionnaire, listés un par un).
  const COMPOUNDS = {
    avvenire: ['av', 'venire'], convenire: ['con', 'venire'], divenire: ['di', 'venire'],
    contenere: ['con', 'tenere'], mantenere: ['man', 'tenere'], ottenere: ['ot', 'tenere'], trattenere: ['trat', 'tenere'],
    riuscire: ['ri', 'uscire'], dispiacere: ['dis', 'piacere'], possedere: ['pos', 'sedere'], risalire: ['ri', 'salire'],
    raccogliere: ['rac', 'cogliere'], comporre: ['com', 'porre'], esporre: ['es', 'porre'], proporre: ['pro', 'porre'], supporre: ['sup', 'porre'],
    tradurre: ['tra', 'durre'], produrre: ['pro', 'durre'], attrarre: ['at', 'trarre'], distrarre: ['dis', 'trarre'],
    prevalere: ['pre', 'valere'], prevedere: ['pre', 'vedere'], scadere: ['s', 'cadere'], riconoscere: ['ri', 'conoscere'],
    interrompere: ['inter', 'rompere'], rileggere: ['ri', 'leggere'], iscrivere: ['i', 'scrivere'],
    emettere: ['e', 'mettere'], permettere: ['per', 'mettere'], scommettere: ['scom', 'mettere'], smettere: ['s', 'mettere'],
    comprendere: ['com', 'prendere'], intraprendere: ['intra', 'prendere'], riprendere: ['ri', 'prendere'],
    richiedere: ['ri', 'chiedere'], racchiudere: ['rac', 'chiudere'], richiudere: ['ri', 'chiudere'],
    corrispondere: ['cor', 'rispondere'], condividere: ['con', 'dividere'], convincere: ['con', 'vincere'],
    aggiungere: ['ag', 'giungere'], raggiungere: ['rag', 'giungere'], ridipingere: ['ri', 'dipingere'], riaccendere: ['ri', 'accendere'],
    intendere: ['in', 'tendere'], pretendere: ['pre', 'tendere'], appendere: ['ap', 'pendere'], dipendere: ['di', 'pendere'],
    decidere: ['de', 'cidere'], coincidere: ['coin', 'cidere'], uccidere: ['uc', 'cidere'], esprimere: ['es', 'primere'], deprimere: ['de', 'primere'],
    diffondere: ['dif', 'fondere'], immergere: ['im', 'mergere'], riemergere: ['rie', 'mergere'],
    rimpiangere: ['rim', 'piangere'], risolvere: ['ri', 'solvere'], rivolgere: ['ri', 'volgere'], svolgere: ['s', 'volgere'],
    soffriggere: ['sof', 'friggere'], percorrere: ['per', 'correre'], riaprire: ['ri', 'aprire'], scoprire: ['s', 'coprire']
  };

  const conjOf = inf => inf.endsWith('are') ? 'are' : inf.endsWith('ire') ? 'ire' : 'ere';
  function join(stem, ending, conj) {
    if (conj === 'are' && /[cg]$/.test(stem) && /^[ei]/.test(ending)) return [stem + 'h' + ending];
    if (conj === 'are' && /[cg]i$/.test(stem) && /^[ei]/.test(ending)) return [stem.slice(0, -1) + ending];
    if (conj === 'are' && /i$/.test(stem) && /^i/.test(ending)) return [stem.slice(0, -1) + ending, stem + ending];
    return [stem + ending];
  }
  const alts = s => s.split('/');

  // Formes d’un verbe : liste de [forme, étiquette].
  function verbForms(inf) {
    const out = [];
    const put = (forms, label) => { for (const f of [].concat(forms)) for (const a of alts(f)) if (a && a !== '-' && a !== '0') out.push([a, label]); };
    let prefix = '', key = inf;
    if (COMPOUNDS[inf]) [prefix, key] = COMPOUNDS[inf];
    const irr = IRR[key] || {};
    const base = irr.base || key, conj = conjOf(base), stem = base.slice(0, -3), E = END[conj];
    const isc = conj === 'ire' && ISC.has(inf), both = ISC_BOTH.has(inf);
    const six = (spec, regEnds, label, iscEnds) => {
      const given = spec ? list(spec) : null;
      const ends = list(regEnds), iscs = iscEnds ? list(iscEnds) : null;
      for (let i = 0; i < 6; i++) {
        const l = `${label}, ${PERS[i]}`;
        if (given && given[i] !== '-') { put(given[i], l); continue; }
        for (const e of alts(ends[i])) {
          if (!isc || !iscs || both) put(join(stem, e, conj), l);
          if (isc && iscs) put(join(stem, iscs[i], conj), l);
        }
      }
    };
    six(irr.pres, E.pres, 'présent', isc ? 'isco isci isce iamo ite iscono' : null);
    six(irr.imp, E.imp, 'imparfait');
    if (irr.rem) six(irr.rem, E.rem, 'passé simple');
    else if (irr.remS) {
      const r = list(E.rem);
      for (let i = 0; i < 6; i++) {
        const l = `passé simple, ${PERS[i]}`;
        if (i === 0) put(irr.remS + 'i', l); else if (i === 2) put(irr.remS + 'e', l); else if (i === 5) put(irr.remS + 'ero', l);
        else for (const e of alts(r[i])) put(join(stem, e, conj), l);
      }
    } else six(null, E.rem, 'passé simple');
    const futStems = irr.fut ? alts(irr.fut) : join(stem, E.fut, conj);
    for (const fs of futStems) {
      for (let i = 0; i < 6; i++) { put(fs + FUT[i], `futur, ${PERS[i]}`); put(fs + COND[i], `conditionnel, ${PERS[i]}`); }
    }
    six(irr.cong, E.cong, 'subjonctif présent', isc ? 'isca isca isca iamo iate iscano' : null);
    // Le subjonctif présent de la 3e personne sert aussi d’impératif de politesse (Scusi ! Senta !).
    for (const item of out) if (item[1] === 'subjonctif présent, lui, lei') item[1] = 'subjonctif présent, lui, lei (ou impératif de politesse, Lei)';
    six(irr.cimp, E.cimp, 'subjonctif imparfait');
    // Impératif : tu, noi, voi (Lei et loro = subjonctif présent, déjà engendré).
    const impv = irr.impv ? list(irr.impv) : ['-', '-', '-'];
    const impvTu = conj === 'are' ? join(stem, 'a', conj) : isc ? join(stem, 'isci', conj).concat(both ? join(stem, 'i', conj) : []) : join(stem, 'i', conj);
    const presNoi = irr.pres ? list(irr.pres)[3] : join(stem, 'iamo', conj);
    const presVoi = irr.pres ? list(irr.pres)[4] : join(stem, E.impv[2], conj);
    put(impv[0] !== '-' ? impv[0] : impvTu, 'impératif, tu');
    put(impv[1] !== '-' ? impv[1] : presNoi, 'impératif, noi');
    put(impv[2] !== '-' ? impv[2] : presVoi, 'impératif, voi');
    put(irr.ger || join(stem, E.ger, conj), 'gérondif');
    const parts = irr.part === '0' ? [] : irr.part ? alts(irr.part) : join(stem, E.part, conj);
    for (const p of parts) {
      const s = p.slice(0, -1);
      put(p, 'participe passé'); put(s + 'a', 'participe passé, féminin'); put(s + 'i', 'participe passé, masculin pluriel'); put(s + 'e', 'participe passé, féminin pluriel');
    }
    const pre = f => prefix + f;
    return out.map(([f, l]) => [pre(f), l]);
  }

  // Pronoms enclitiques (infinitif, gérondif, impératif + pronom : farlo, dicendomi, guardalo).
  const SIMPLE = list('mi ti si ci vi lo la li le ne gli');
  const CLITICS = [...SIMPLE];
  for (const a of list('me te se ce ve')) for (const b of list('lo la li le ne')) CLITICS.push(a + b);
  for (const b of list('lo la li le ne')) CLITICS.push('glie' + b);
  CLITICS.sort((a, b) => b.length - a.length);
  // Impératifs monosyllabiques : la consonne du pronom double (dimmi, fallo, vacci…).
  const DOUBLED = { di: 'dire', fa: 'fare', da: 'dare', va: 'andare', sta: 'stare' };

  function nounForms(entry) {
    const w = entry.mot, out = [];
    if (/\s/.test(w) || !/[aeiou]$/.test(w) || /[àèéìòù]$/.test(w)) return out;
    // Le genre du dictionnaire n’est pas toujours sûr : -o → -i quel que soit le genre ; -a → -i seulement pour un nom marqué masculin.
    const pl = f => out.push([f, 'pluriel']);
    if (/[cg]o$/.test(w)) { pl(w.slice(0, -1) + 'hi'); pl(w.slice(0, -1) + 'i'); }
    else if (/io$/.test(w)) { pl(w.slice(0, -1)); pl(w.slice(0, -1) + 'i'); }
    else if (/o$/.test(w)) pl(w.slice(0, -1) + 'i');
    else if (/[cg]a$/.test(w)) { pl(w.slice(0, -1) + 'he'); if (/m/.test(entry.genre || '')) pl(w.slice(0, -1) + 'hi'); }
    else if (/[cg]ia$/.test(w)) { pl(w.slice(0, -1) + 'e'); pl(w.slice(0, -2) + 'e'); }
    else if (/a$/.test(w)) { pl(w.slice(0, -1) + 'e'); if (/m/.test(entry.genre || '')) pl(w.slice(0, -1) + 'i'); }
    else if (/e$/.test(w)) pl(w.slice(0, -1) + 'i');
    return out;
  }
  function adjectiveForms(w) {
    const out = [];
    if (/\s/.test(w)) return out;
    const add = (f, l) => out.push([f, l]);
    if (/[cg]o$/.test(w)) { const s = w.slice(0, -1); add(s + 'a', 'féminin'); add(s + 'hi', 'masculin pluriel'); add(s + 'i', 'masculin pluriel'); add(s + 'he', 'féminin pluriel'); }
    else if (/[cg]io$/.test(w)) { const s = w.slice(0, -1); add(s + 'a', 'féminin'); add(s, 'masculin pluriel'); add(s.slice(0, -1) + 'e', 'féminin pluriel'); add(s + 'e', 'féminin pluriel'); }
    else if (/io$/.test(w)) { const s = w.slice(0, -1); add(s + 'a', 'féminin'); add(s, 'masculin pluriel'); add(s + 'i', 'masculin pluriel'); add(s + 'e', 'féminin pluriel'); }
    else if (/o$/.test(w)) { const s = w.slice(0, -1); add(s + 'a', 'féminin'); add(s + 'i', 'masculin pluriel'); add(s + 'e', 'féminin pluriel'); }
    else if (/e$/.test(w)) add(w.slice(0, -1) + 'i', 'pluriel');
    else if (/ista$/.test(w)) { add(w.slice(0, -1) + 'i', 'masculin pluriel'); add(w.slice(0, -1) + 'e', 'féminin pluriel'); }
    return out;
  }
  // Pluriels irréguliers (notes du dictionnaire et grammaire courante).
  const IRREGULAR_PLURALS = {
    uomo: 'uomini', uovo: 'uova', dito: 'dita', braccio: 'braccia', paio: 'paia', mano: 'mani', labbro: 'labbra', ginocchio: 'ginocchia/ginocchi',
    osso: 'ossa', lenzuolo: 'lenzuola', centinaio: 'centinaia', migliaio: 'migliaia', ala: 'ali', arma: 'armi', grido: 'grida/gridi',
    muro: 'muri/mura', orecchio: 'orecchie/orecchi', dio: 'dei', bue: 'buoi', amico: 'amici', collega: 'colleghi/colleghe', moglie: 'mogli',
    tempio: 'templi', medico: 'medici', greco: 'greci', porco: 'porci', nemico: 'nemici', psicologo: 'psicologi'
  };
  // Dérivés sûrs, utilisés seulement si la forme n’a aucune autre lecture : superlatif absolu, féminin des noms de personne.
  const SUPERLATIVE_ADVERBS = { bene: 'benissimo', male: 'malissimo', molto: 'moltissimo', poco: 'pochissimo', tanto: 'tantissimo', presto: 'prestissimo', tardi: 'tardissimo', spesso: 'spessissimo' };
  function superlatives(w) {
    if (/\s/.test(w) || !/[oe]$/.test(w)) return [];
    let s = w.slice(0, -1);
    if (/[cg]o$/.test(w)) s += 'h';
    if (/i$/.test(s)) s = s.slice(0, -1);
    return [[s + 'issimo', 'superlatif absolu'], [s + 'issima', 'superlatif absolu, féminin'], [s + 'issimi', 'superlatif absolu, masculin pluriel'], [s + 'issime', 'superlatif absolu, féminin pluriel']];
  }
  // Noms de personne en -o (ou -iere) dont le féminin est en -a : liste fermée.
  const PERSONS_O = new Set(list('ragazzo nonno bambino cugino figlio contadino padroncino impiegato fidanzato sposo maestro cuoco vicino amico zio cittadino straniero psicologo'));
  const PERSON_FEMININES = { signore: 'signora/signore', dottore: 'dottoressa/dottoresse', professore: 'professoressa/professoresse', studente: 'studentessa/studentesse', presidente: 'presidentessa/presidentesse' };

  function build(vocabulary) {
    const main = new Map(), fallback = new Map();
    const add = (map, form, entry, label) => {
      if (!form || form === entry.mot) return;
      if (!map.has(form)) map.set(form, new Map());
      const byEntry = map.get(form);
      if (!byEntry.has(entry.id)) byEntry.set(entry.id, { entry, labels: [] });
      const labels = byEntry.get(entry.id).labels;
      if (!labels.includes(label)) labels.push(label);
    };
    const verbs = new Map(), vocabByWord = new Map();
    for (const e of vocabulary) { const k = String(e.mot).toLowerCase(); if (!vocabByWord.has(k)) vocabByWord.set(k, []); vocabByWord.get(k).push(e); }
    for (const entry of vocabulary) {
      const cat = entry.categorie_grammaticale || '', w = String(entry.mot).toLowerCase();
      if (cat === 'verbe') {
        verbs.set(w, entry);
        for (const [f, l] of verbForms(w)) add(main, f, entry, l);
      }
      if (/\bnom\b/.test(cat)) {
        if (IRREGULAR_PLURALS[w]) for (const f of alts(IRREGULAR_PLURALS[w])) add(main, f, entry, 'pluriel');
        else for (const [f, l] of nounForms(entry)) add(main, f, entry, l);
        if (/iere$/.test(w) && entry.genre !== 'f') {
          add(fallback, w.slice(0, -1) + 'a', entry, 'féminin');
          add(fallback, w.slice(0, -1) + 'e', entry, 'féminin pluriel');
        }
        if (PERSON_FEMININES[w]) {
          const [fem, femPl] = alts(PERSON_FEMININES[w]);
          add(fallback, fem, entry, 'féminin');
          add(fallback, femPl, entry, 'féminin pluriel');
        } else if (/tore$/.test(w) && entry.genre === 'm/f') {
          add(fallback, w.slice(0, -4) + 'trice', entry, 'féminin');
          add(fallback, w.slice(0, -4) + 'trici', entry, 'féminin pluriel');
        } else if (/[ae]$/.test(w)) {
          add(fallback, w.slice(0, -1) + 'essa', entry, 'féminin');
          add(fallback, w.slice(0, -1) + 'esse', entry, 'féminin pluriel');
        } else if (/o$/.test(w) && (entry.genre === 'm/f' || PERSONS_O.has(w))) {
          add(fallback, w.slice(0, -1) + 'a', entry, 'féminin');
          add(fallback, w.slice(0, -1) + (/[cg]o$/.test(w) ? 'he' : 'e'), entry, 'féminin pluriel');
        }
      }
      // Possessifs et démonstratifs : listes fermées de decorticage-it.js (sinon « mi » passerait pour un pluriel de « mio »).
      if (/adjectif|indéfini|interrogatif/.test(cat)) {
        for (const [f, l] of adjectiveForms(w)) add(main, f, entry, l);
        for (const [f, l] of superlatives(w)) add(fallback, f, entry, l);
      }
      if (SUPERLATIVE_ADVERBS[w] && /adverbe/.test(cat)) add(fallback, SUPERLATIVE_ADVERBS[w], entry, 'superlatif absolu');
    }
    const flatten = map => form => [...(map.get(form)?.values() || [])].map(x => ({ entry: x.entry, label: x.labels.join(' ; ') }));
    const fromMain = flatten(main), fromFallback = flatten(fallback);

    // Formes verbales pouvant porter un pronom enclitique : infinitif sans -e, gérondif, impératif tu/noi/voi.
    const show = c => c.startsWith('glie') ? 'gli + ' + c.slice(4) : c.length === 4 && /^[mtscv]e/.test(c) ? c.slice(0, 2) + ' + ' + c.slice(2) : c;
    function withClitic(form) {
      const all = [];
      for (const c of CLITICS) {
        if (!form.endsWith(c) || form.length <= c.length + 1) continue;
        const host = form.slice(0, -c.length), found = [];
        // Infinitif : mangiar|lo, por|lo, tradur|lo.
        for (const inf of [host + 'e', host + 're']) {
          const v = verbs.get(inf);
          if (v && (inf === host + 'e' || inf.endsWith('rre'))) found.push({ entry: v, label: `infinitif + pronom « ${show(c)} »` });
        }
        // Gérondif ou impératif.
        for (const x of fromMain(host)) {
          if (/gérondif|impératif, (tu|noi|voi)/.test(x.label) && /verbe/.test(x.entry.categorie_grammaticale)) {
            const kept = x.label.split(' ; ').filter(l => /gérondif|impératif, (tu|noi|voi)/.test(l)).join(' ; ');
            found.push({ entry: x.entry, label: `${kept} + pronom « ${show(c)} »` });
          }
        }
        // Impératif monosyllabique, consonne doublée : di|mmi → di + mi.
        const first = c[0];
        if (host.endsWith(first) && DOUBLED[host.slice(0, -1)]) {
          const v = verbs.get(DOUBLED[host.slice(0, -1)]);
          if (v) found.push({ entry: v, label: `impératif, tu + pronom « ${show(c)} »` });
        }
        // ecco + pronom (eccoti, eccola), participe passé + pronom (vistolo, datogli).
        if (host === 'ecco') found.push(...(vocabByWord.get('ecco') || []).map(e => ({ entry: e, label: `ecco + pronom « ${show(c)} »` })));
        for (const x of fromMain(host)) {
          if (x.label.split(' ; ').includes('participe passé') && /verbe/.test(x.entry.categorie_grammaticale)) found.push({ entry: x.entry, label: `participe passé + pronom « ${show(c)} »` });
        }
        all.push(...found);
      }
      if (all.length) return all;
      // Infinitif tronqué devant un autre mot : poter fare, lasciar perdere.
      if (/r$/.test(form) && verbs.get(form + 'e')) return [{ entry: verbs.get(form + 'e'), label: 'infinitif tronqué' }];
      return [];
    }
    return { forms: fromMain, fallback: fromFallback, withClitic, verbForms };
  }

  const api = { build, verbForms, IRR, COMPOUNDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DecorticageFormes = api;
})(globalThis);
