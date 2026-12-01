/* Search over visible corpus data only. No invented grammatical annotation. */
const CarnetSearch=(()=>{
 const sources={lecons:'Leçons',dictionnaire:'Dictionnaire',expressions:'Expressions',grammaire:'Grammaire',guide:'Guide'};
 const kinds={phrase:'Phrases',mot:'Mots',tableau:'Tableaux',explication:'Explications',exercice:'Exercices'};
 const notions=[
  {id:'possessifs',label:'Possessifs',triggers:['possessif','possessifs','possession'],terms:['possessif','possessifs','mio','tuo','suo','nostro','vostro']},
  {id:'passe',label:'Passé composé',triggers:['passé composé','passato prossimo'],terms:['passé composé','passato prossimo','participe passé']},
  {id:'articles',label:'Articles définis et indéfinis',triggers:['article','articles'],terms:['article défini','articles définis','article indéfini','articles indéfinis']},
  {id:'conditionnel',label:'Conditionnel',triggers:['conditionnel','condizionale'],terms:['conditionnel','condizionale']},
  {id:'subjonctif',label:'Subjonctif',triggers:['subjonctif','congiuntivo'],terms:['subjonctif','congiuntivo']},
  {id:'prepositions',label:'Prépositions',triggers:['préposition','prépositions'],terms:['préposition','prépositions']},
  {id:'pluriel',label:'Singulier et pluriel',triggers:['pluriel','singulier'],terms:['pluriel','singulier']},
  {id:'negation',label:'Négation',triggers:['négation','négatif','negative'],terms:['négation','négative','négatif']}
 ];
 let indexed=null,cache=[];
 const clean=s=>norm(s).replace(/\s+/g,' ').trim();
 function parts(b){
  if(b.type==='expression')return [{lang:'it',text:b.italien},{lang:'fr',text:b.francais||''}];
  if(b.type==='dialogue')return b.repliques.flatMap(r=>[{lang:'it',text:r.italien},{lang:'fr',text:r.francais}]);
  if(b.format==='bilingue'||b.type==='glossaire')return b.lignes.flatMap(r=>[{lang:'it',text:r.italien},{lang:'fr',text:r.francais}]);
  if(b.type==='exercice')return b.elements.map(r=>({lang:r.italien?'it':'fr',text:r.italien||r.francais}));
  return [{lang:'fr',text:b.texte||b.francais||b.elements?.join(' · ')||b.lignes?.map(r=>r.join(' · ')).join(' · ')||''}];
 }
 function all(){
  if(indexed===data.guide)return cache;
  indexed=data.guide;
  cache=records.filter(r=>r.type!=='grammaire').map(r=>({id:r.id,source:r.type,kind:r.type==='dictionnaire'?'mot':'phrase',title:r.it,location:r.source,category:r.cat||'',lesson:r.lesson,lessons:[...new Set((r.source?.match(/N\d+/g)||[r.lesson]).filter(Boolean))],chapter:'',themes:[],href:r.href?r.href:r.type==='lecons'?`#lecons/${r.lesson}/${r.id.split('-').at(-1)}`:`#${r.type}/${r.id}`,parts:[{lang:'it',text:r.it},{lang:'fr',text:r.fr}],context:[{lang:'it',text:r.example?.it||''},{lang:'fr',text:r.example?.fr||''},{lang:'fr',text:r.note||''}],record:r}));
  cache.push(...GrammarView.searchDocs());
  for(const row of GuideView.blocks){
   const b=row.block;cache.push({id:GuideView.passageId(row),source:'guide',kind:b.type==='tableau'?'tableau':b.type==='exercice'?'exercice':['expression','dialogue'].includes(b.type)?'phrase':'explication',title:b.type==='tableau'?row.title:row.text.slice(0,100),location:row.path.join(' → '),category:row.section,chapter:String(row.ci),lessons:[],themes:GuideThemes.filter(t=>guideThemeMatches(t,row)).map(t=>t.id),href:`#guide/${row.ci}/guide-${row.ci}-b${row.bi}`,parts:parts(b),context:[],row});
  }
  return cache;
 }
 const stopwords=new Set('comment pourquoi quel quelle quelles quels est sont le la les un une des du de d à au aux et ou en dans pour je tu il elle nous vous ils elles ce cette ces on peut faire utilise utiliser différence entre'.split(' '));
 function queryInfo(query,mode){
  const q=clean(query),quoted=/^["«].*["»]$/.test(query.trim()),exact=mode==='exact'||quoted;
  const literal=q.replace(/^["«]|["»]$/g,'').trim();
  const tokens=literal.split(/\s+/).filter(Boolean),terms=exact?[literal]:tokens.length>1?tokens.filter(t=>!stopwords.has(t)):tokens;
  const concepts=exact?[]:notions.filter(n=>n.triggers.some(t=>q.includes(clean(t))));
  return {literal,exact,terms:terms.length?terms:tokens,concepts};
 }
 function select(state){
  const info=queryInfo(state.query,state.mode),low=Math.min(+state.from||1,+state.to||100),high=Math.max(+state.from||1,+state.to||100);
  const candidates=all().filter(d=>(!state.kind||d.kind===state.kind)&&(!state.category||d.category===state.category)&&(!state.chapter||d.chapter===state.chapter)&&(!state.theme||d.themes.includes(state.theme))&&(!state.favorites||favorites.has(d.id))&&(state.scope==='all'||d.lessons.length&&d.lessons.every(n=>{const k=Number(n.slice(1));return state.scope==='lesson'?k===high:state.scope==='through'?k<=high:k>=low&&k<=high;})));
  const ranked=candidates.map(d=>{
   const text=clean([...d.parts,...d.context].filter(p=>state.lang==='all'||p.lang===state.lang).map(p=>p.text).join(' '));
   const context=state.lang==='it'?'':clean(d.title+' '+d.location+' '+d.category);
   const direct=info.terms.every(t=>(text+' '+(!info.exact?context:'')).includes(t));
   const related=!info.exact&&info.concepts.some(n=>n.terms.some(t=>(text+' '+context).includes(clean(t))));
   const matched=state.mode==='notion'?related:direct||related;
   const score=clean(d.title)===info.literal?100:direct?50:related?10:0;
   return {d,matched,score,related:!direct&&related};
  }).filter(x=>x.matched).sort((a,b)=>b.score-a.score);
  const counts=Object.fromEntries(Object.keys(sources).map(k=>[k,ranked.filter(x=>x.d.source===k).length]));
  return {rows:ranked.filter(x=>!state.source||x.d.source===state.source),counts,concepts:info.concepts};
 }
 function contextHTML(d){return d.row?GuideView.renderBlock(d.row.block,d.row.ci,d.row.bi):d.context.filter(p=>p.text).map(p=>p.lang==='it'?`<p>${italian(p.text)}</p>`:`<p class="fr">${esc(p.text)}</p>`).join('')||'<p>Aucune note supplémentaire dans la source.</p>';}
 return {sources,kinds,notions,all,select,contextHTML,queryInfo};
})();
