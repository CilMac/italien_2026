/* Recherche globale du carnet (loupe), conçue de zéro le 2 décembre 2026 à la demande de CilMac,
   sans reprendre la recherche du modèle japonais. Principes : mots entiers (accents et apostrophes
   ignorés), classement net en trois niveaux, résultats groupés par rubrique. Aucune notion devinée. */
const CarnetSearch=(()=>{
 // Ordre des onglets : le dictionnaire d'abord, c'est la réponse la plus directe à « que veut dire ce mot ? ».
 const sources={dictionnaire:'Dictionnaire',lecons:'Leçons',expressions:'Expressions',grammaire:'Grammaire',guide:'Guide'};
 const kinds={phrase:'Phrases',mot:'Mots',tableau:'Tableaux',explication:'Explications',exercice:'Exercices'};
 const words=s=>norm(s).split(/[^a-z0-9œæ]+/).filter(Boolean);
 const flat=s=>words(s).join(' ');
 let indexed=null,cache=[];
 function guideParts(b){
  if(b.type==='expression')return [{lang:'it',text:b.italien},{lang:'fr',text:b.francais||''}];
  if(b.type==='dialogue')return b.repliques.flatMap(r=>[{lang:'it',text:r.italien},{lang:'fr',text:r.francais}]);
  if(b.format==='bilingue'||b.type==='glossaire')return b.lignes.flatMap(r=>[{lang:'it',text:r.italien},{lang:'fr',text:r.francais}]);
  if(b.type==='exercice')return b.elements.map(r=>({lang:r.italien?'it':'fr',text:r.italien||r.francais}));
  return [{lang:'fr',text:b.texte||b.francais||b.elements?.join(' · ')||b.lignes?.map(r=>r.join(' · ')).join(' · ')||''}];
 }
 // Prépare les champs interrogés : chaque champ est cherché seul (un résultat = une phrase, un mot, une ligne).
 function prepare(d,heads){
  d.fields=d.parts.map((p,i)=>({i,lang:p.lang,text:p.text,tokens:words(p.text)})).filter(f=>f.tokens.length);
  // « Têtes » : ce qui, à l'identique, fait d'un document la réponse exacte (mot du dictionnaire, titre de fiche…).
  d.heads=heads.flatMap(h=>String(h||'').split(/\s*[,;/]\s*|\s*\(.*?\)\s*/)).map(flat).filter(Boolean);
  return d;
 }
 function all(){
  if(indexed===data.guide)return cache;
  indexed=data.guide;
  cache=records.filter(r=>r.type!=='grammaire').map(r=>prepare({id:r.id,source:r.type,kind:r.type==='dictionnaire'?'mot':'phrase',title:r.it,location:r.source||'',category:r.cat||'',gender:r.gender||'',lesson:r.lesson,lessons:[...new Set((r.source?.match(/N\d+/g)||[r.lesson]).filter(Boolean))],chapter:'',extra:r.extra||'',href:r.href?r.href:r.type==='lecons'?`#lecons/${r.lesson}/${r.id.split('-').at(-1)}`:`#${r.type}/${r.id}`,parts:[{lang:'it',text:r.it||''},{lang:'fr',text:r.fr||''}],record:r},r.type==='lecons'?[]:[r.it,r.fr]));
  for(const g of GrammarView.searchDocs())cache.push(prepare({...g,parts:[{lang:'fr',text:g.title},...g.parts]},[g.title]));
  for(const row of GuideView.blocks){
   const b=row.block;
   cache.push(prepare({id:GuideView.passageId(row),source:'guide',kind:b.type==='tableau'?'tableau':b.type==='exercice'?'exercice':['expression','dialogue'].includes(b.type)?'phrase':'explication',title:b.type==='tableau'?row.title:row.text.slice(0,100),location:row.path.join(' → '),category:row.section,chapter:String(row.ci),lessons:[],href:`#guide/${row.ci}/guide-${row.ci}-b${row.bi}`,parts:[...(b.type==='tableau'&&row.title?[{lang:'fr',text:row.title}]:[]),...guideParts(b)],row},b.type==='tableau'?[row.title]:[]));
  }
  return cache;
 }
 // ——— Toutes les formes (3 décembre 2026, demande de CilMac) : vado, andiamo, andato… → andare. ———
 // Chaque mot italien du carnet est rattaché à ses entrées du Dictionnaire par l'outil du décorticage
 // (decorticage-formes-it.js : conjugaisons, pluriels, féminins engendrés par règles et tables, rien de deviné).
 // Une forme cherchée ramène alors toutes les formes de la même entrée présentes dans le carnet.
 let lex=null;
 const rawWords=t=>String(t||'').normalize('NFC').toLowerCase().replace(/[’`´]/g,"'").match(/\p{L}+/gu)||[];
 function lexicon(){
  if(lex&&lex.indexed===indexed)return lex;
  const F=globalThis.DecorticageFormes;if(!F)return null;
  const entries=records.filter(r=>r.type==='dictionnaire').map(r=>({id:r.id,mot:r.it??r.mot,fr:r.fr,genre:r.gender||'',categorie_grammaticale:r.cat??r.categorie_grammaticale??''}));
  const forms=F.build(entries),byId=new Map(entries.map(e=>[e.id,e])),heads=new Map();
  for(const e of entries){const w=String(e.mot).toLowerCase();if(!/\s/.test(w)){if(!heads.has(w))heads.set(w,[]);heads.get(w).push(e.id);}}
  const rawToIds=new Map(),normToIds=new Map(),idToNorms=new Map();
  const link=(raw,ids)=>{const n=flat(raw);if(!n||n.includes(' '))return;for(const id of ids){if(!idToNorms.has(id))idToNorms.set(id,new Set());idToNorms.get(id).add(n);if(!normToIds.has(n))normToIds.set(n,new Set());normToIds.get(n).add(id);}};
  // Lectures d'une forme : entrée identique, forme fléchie ; sinon pronom attaché (farlo) ou féminin, superlatif.
  const idsOf=w=>{const ids=new Set(heads.get(w)||[]);for(const x of forms.forms(w))ids.add(x.entry.id);if(!ids.size)for(const x of forms.withClitic(w).concat(forms.fallback(w)))ids.add(x.entry.id);return ids;};
  for(const [w,ids] of heads)link(w,ids);
  for(const d of all())for(const f of d.fields){if(f.lang!=='it')continue;for(const w of rawWords(f.text)){if(rawToIds.has(w))continue;const ids=idsOf(w);rawToIds.set(w,ids);link(w,ids);}}
  lex={indexed,idsOf,rawToIds,normToIds,idToNorms,byId};
  return lex;
 }
 // Pour chaque mot de la recherche : ses entrées du Dictionnaire et les formes acceptées.
 // Sans accent (« ando ») on retrouve « andò » ; mais un mot qui existe tel quel (« e ») ne devient pas « è ».
 function expand(raw,tokens){
  const L=lexicon();if(!L)return null;
  const rw=rawWords(raw);if(rw.length!==tokens.length)return null;
  return tokens.map((t,i)=>{
   const w=rw[i];let ids=L.rawToIds.get(w);
   if(!ids)ids=L.idsOf(w);
   if(!ids.size&&!L.rawToIds.has(w))ids=L.normToIds.get(t)||new Set();
   const alts=new Set([t]);for(const id of ids)for(const n of L.idToNorms.get(id)||[])alts.add(n);
   return {token:t,alts,entries:[...ids].map(id=>L.byId.get(id)).filter(Boolean)};
  });
 }
 // Lecture de la requête : des guillemets imposent l'expression telle quelle.
 function parse(query,withForms=false){
  const raw=String(query||'').trim(),quoted=/^["«“].*["»”]$/.test(raw)&&raw.length>2;
  const tokens=words(raw),q={raw,quoted,tokens,phrase:tokens.join(' ')};
  // Guillemets : l'expression exacte, donc jamais d'autres formes.
  if(withForms&&!quoted&&tokens.length){const x=expand(raw,tokens);if(x&&x.some(e=>e.alts.size>1)){q.forms=x;q.lemmaHeads=x.length===1?x[0].entries.map(e=>flat(e.mot)):[];}}
  return q;
 }
 const contains=(tokens,seq)=>{for(let i=0;i+seq.length<=tokens.length;i++)if(seq.every((t,j)=>tokens[i+j]===t))return true;return false;};
 // Niveau 3 : réponse exacte ; 2 : tous les mots entiers ; 1 : mots proches (un mot commence par la recherche).
 function match(d,q){
  let best=null;
  // Avec toutes les formes, « vado » a pour réponse exacte l'entrée « andare » du Dictionnaire.
  const exact=q.tokens.length&&(d.heads.includes(q.phrase)||d.source==='dictionnaire'&&q.lemmaHeads?.some(h=>d.heads.includes(h)));
  for(const f of d.fields){
   const set=new Set(f.tokens),phrase=contains(f.tokens,q.tokens),same=q.tokens.every(t=>set.has(t));
   let tier=0,other=false;
   if(q.quoted){if(phrase)tier=2;}
   else if(same)tier=2;
   else if(q.forms&&f.lang==='it'&&q.forms.every(x=>[...x.alts].some(a=>set.has(a)))){tier=2;other=true;}
   // Les mots d'une ou deux lettres (a, y, di…) ne valent que s'ils sont entiers.
   else if(q.tokens.some(t=>t.length>=3&&!set.has(t))&&q.tokens.every(t=>set.has(t)||t.length>=3&&f.tokens.some(w=>w.startsWith(t))))tier=1;
   if(!tier)continue;
   // À niveau égal : expression d'un seul tenant, premier champ (l'italien ou le titre), texte court.
   const score=(exact?3000:0)+tier*1000+(other?0:150)+(phrase&&q.tokens.length>1?300:0)+(f.i===0?60:0)+(f.lang==='it'?20:0)-Math.min(f.tokens.length,200);
   if(!best||score>best.score)best={d,field:f,tier:exact?3:tier,score};
  }
  return best;
 }
 // state : {query, from, to, chapter, favorites}. Plage de leçons pour les Leçons, chapitre pour le Guide.
 function select(state){
  const q=parse(state.query,state.forms),groups=Object.fromEntries(Object.keys(sources).map(s=>[s,{main:[],near:[]}]));
  if(!q.tokens.length)return {query:q,groups,total:0};
  const low=Math.min(+state.from||1,+state.to||100),high=Math.max(+state.from||1,+state.to||100);
  for(const d of all()){
   if(state.favorites&&!favorites.has(d.id))continue;
   if(d.source==='lecons'&&(low>1||high<100)){const n=Number(String(d.lesson).slice(1));if(!(n>=low&&n<=high))continue;}
   if(d.source==='guide'&&state.chapter&&d.chapter!==state.chapter)continue;
   const m=match(d,q);if(!m)continue;
   groups[d.source][m.tier>1?'main':'near'].push(m);
  }
  const order=(a,b)=>b.score-a.score||a.d.title.localeCompare(b.d.title,'it');
  let total=0;for(const g of Object.values(groups)){g.main.sort(order);g.near.sort(order);total+=g.main.length;}
  return {query:q,groups,total};
 }
 // Surlignage des mots trouvés, mot par mot, sur le texte d'origine (accents et apostrophes conservés).
 function highlight(text,q,near=false){
  const set=new Set(q.tokens);for(const x of q.forms||[])for(const a of x.alts)set.add(a);
  return String(text).split(/([^\p{L}\p{N}]+)/u).map(w=>{const n=norm(w);return w&&/[\p{L}\p{N}]/u.test(w)&&(set.has(n)||near&&q.tokens.some(t=>t.length>=3&&n.startsWith(t)))?`<mark>${esc(w)}</mark>`:esc(w);}).join('');
 }
 // Extrait d'un texte long, centré sur le premier mot trouvé.
 function excerpt(text,q,max=200){
  text=String(text);if(text.length<=max)return text;
  const re=/[\p{L}\p{N}]+/gu;let at=0,m;
  while((m=re.exec(text))){const n=norm(m[0]);if(q.tokens.some(t=>n.startsWith(t))||q.forms?.some(x=>x.alts.has(n))){at=m.index;break;}}
  let start=Math.max(0,at-70);if(start>0){const sp=text.indexOf(' ',start);start=sp>=0&&sp<at?sp+1:start;}
  let end=Math.min(text.length,start+max);if(end<text.length){const sp=text.lastIndexOf(' ',end);if(sp>at)end=sp;}
  return (start>0?'… ':'')+text.slice(start,end)+(end<text.length?' …':'');
 }
 // Ligne italienne et ligne française à montrer pour un résultat du Guide : la ligne trouvée et sa paire.
 function pair(d,field){
  const p=d.parts,i=field.i,other=p[i].lang==='it'?p[i+1]:p[i-1];
  const it=p[i].lang==='it'?p[i]:other?.lang==='it'?other:null,fr=p[i].lang==='fr'?p[i]:other?.lang==='fr'?other:null;
  return {it:it?.text||'',fr:fr?.text||''};
 }
 // ——— Parcourir sans rien taper : ce que chaque rubrique contient réellement. ———
 // Natures du dictionnaire regroupées ; un mot « adjectif / adverbe » figure dans les deux groupes.
 const families=[['nom','Noms',['nom']],['verbe','Verbes',['verbe']],['adjectif','Adjectifs',['adjectif']],['adverbe','Adverbes',['adverbe']],['preposition','Prépositions',['préposition']],['conjonction','Conjonctions',['conjonction']],['pronom','Pronoms, articles, déterminants',['pronom','pronom personnel','possessif','démonstratif','indéfini','interrogatif','relatif','déterminant','article défini','article indéfini']],['numeral','Nombres',['numéral']],['interjection','Interjections',['interjection']],['abreviation','Abréviations',['abréviation']]];
 const familiesOf=d=>{const cats=String(d.category).split(/\s*\/\s*/);return families.filter(([,,keys])=>cats.some(c=>keys.includes(c))).map(([id])=>id);};
 const collections={methode:'De la méthode',quotidien:'Du quotidien',familier:'Familières'};
 const collectionOf=d=>d.extra||'methode';
 const initial=d=>words(d.title)[0]?.[0]||'';
 const byTitle=(a,b)=>norm(a.title).localeCompare(norm(b.title),'it');
 const count=(list,key)=>{const m=new Map();for(const x of list)for(const k of [].concat(key(x)))if(k)m.set(k,(m.get(k)||0)+1);return m;};
 function catalog(){
  const docs=all(),dict=docs.filter(d=>d.source==='dictionnaire'),expr=docs.filter(d=>d.source==='expressions'),gram=docs.filter(d=>d.source==='grammaire');
  const letters=count(dict,initial),fam=count(dict,familiesOf);
  const expressions=Object.entries(collections).map(([id,label])=>{const list=expr.filter(d=>collectionOf(d)===id);return {id,label,total:list.length,categories:[...count(list.filter(d=>d.category),d=>d.category)].sort((a,b)=>a[0].localeCompare(b[0],'fr'))};});
  const grammar=[];for(const d of gram){const family=d.location.split(' · ').slice(1).join(' · ');let g=grammar.find(x=>x.label===family);if(!g)grammar.push(g={label:family,sheets:[]});g.sheets.push(d);}
  const guide=[];data.guide.chapitres.forEach((c,i)=>{if(c.masque)return;let p=guide.find(x=>x.label===c.partie);if(!p)guide.push(p={label:c.partie||'Avant-propos',chapters:[]});p.chapters.push({index:i,title:c.titre});});
  return {
   dictionary:{total:dict.length,letters:[...letters].sort((a,b)=>a[0].localeCompare(b[0])),families:families.filter(([id])=>fam.get(id)).map(([id,label])=>({id,label,total:fam.get(id)}))},
   lessons:lessons.map(l=>({id:l.id,number:Number(l.id.slice(1)),title:l.title,fr:l.fr,sentences:l.rows.length})),
   expressions,grammar,guide
  };
 }
 // Liste à parcourir : {source:'dictionnaire', letter|family} ou {source:'expressions', collection, category?}.
 function browse(spec){
  const docs=all().filter(d=>d.source===spec.source&&(!spec.favorites||favorites.has(d.id)));
  if(spec.source==='dictionnaire')return docs.filter(d=>spec.letter?initial(d)===spec.letter:familiesOf(d).includes(spec.family)).sort(byTitle);
  if(spec.source==='expressions')return docs.filter(d=>collectionOf(d)===spec.collection&&(!spec.category||d.category===spec.category)).sort(byTitle);
  return [];
 }
 const familyLabel=id=>families.find(f=>f[0]===id)?.[1]||'';
 // Préparation en tâche de fond (index et formes), pour que la première recherche soit immédiate.
 const warm=()=>{all();lexicon();};
 return {warm,sources,kinds,all,parse,select,highlight,excerpt,pair,words,catalog,browse,familiesOf,familyLabel,collections,collectionOf};
})();
