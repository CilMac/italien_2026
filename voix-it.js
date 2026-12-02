/* Répondre à voix haute, partout où l'on tape (2 décembre 2026, demande de CilMac).
   - Champs de réponse de l'Atelier (Traduire, Dictée, Compréhension, Phrases à trous) : un bouton
     micro dans la langue du champ (attribut lang : it ou fr).
   - Champs de recherche (loupe, Leçons, Dictionnaire, Expressions, Guide) : on y cherche dans les
     deux langues, donc deux micros, « IT » et « FR ».
   Ce que le navigateur entend remplit le champ, puis l'événement input déclenche le comportement
   habituel (comparaison mot à mot de l'Atelier, recherche). Aucune note de prononciation : le
   navigateur ne donne que le texte qu'il a compris. Safari passe par le service d'Apple (Siri ou
   Dictée activés) ; Firefox (160 et suivants) reconnaît sur l'ordinateur après téléchargement de
   son modèle. */
const VoixIt=(()=>{
 const Recognition=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition||null;
 const ICON='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
 const MESSAGES={
  'not-allowed':'Micro refusé : autorisez le micro pour ce site dans les réglages du navigateur, puis réessayez.',
  'service-not-allowed':'Reconnaissance vocale indisponible. Dans Safari, activez Siri ou la Dictée dans Réglages Système.',
  'no-speech':'Je n’ai rien entendu. Réessayez en parlant près du micro.',
  'audio-capture':'Aucun micro n’a été trouvé.',
  'network':'La reconnaissance vocale n’a pas pu joindre son service : vérifiez la connexion.',
  'language-not-supported':'Cette langue n’est pas disponible pour la reconnaissance dans ce navigateur. Dans Firefox, son modèle de langue doit peut-être d’abord être téléchargé.',
  'aborted':''
 };
 const message=code=>Object.prototype.hasOwnProperty.call(MESSAGES,code)?MESSAGES[code]:`La reconnaissance vocale s’est arrêtée (${code||'erreur inconnue'}).`;
 const LANGS={it:{code:'it-IT',name:'italien',short:'IT'},fr:{code:'fr-FR',name:'français',short:'FR'}};
 const LABEL='Répondre à voix haute';
 const ANSWERS='.atelier textarea[lang=it],.atelier textarea[lang=fr]';
 const SEARCHES='input[type=search]';
 let active=null;
 const status=bar=>bar.querySelector('.voice-status');
 const buttonHTML=(lang,listening)=>lang?ICON+`<span>${listening?'Stop':LANGS[lang].short}</span>`:ICON+`<span>${listening?'Arrêter l’écoute':LABEL}</span>`;
 function setState(bar,button,listening,text){
  for(const b of bar.querySelectorAll('button')){
   const on=listening&&b===button;
   b.setAttribute('aria-pressed',String(on));b.classList.toggle('is-listening',on);
   b.innerHTML=buttonHTML(b.dataset?.voiceLang,on);
  }
  if(text!==undefined)status(bar).textContent=text;
 }
 function stop(abort){
  if(!active)return;const a=active;active=null;
  try{abort?a.rec.abort():a.rec.stop();}catch{}
  setState(a.bar,a.button,false);
 }
 // Un clic lance l'écoute ; un second clic sur le même bouton l'arrête.
 // lang : imposée par le bouton (recherche), sinon celle du champ (Atelier).
 function listen(area,bar,lang,button){
  button=button||bar.querySelector('button');
  if(active){const same=active.button===button;stop(false);if(same)return;}
  const L=LANGS[lang]||LANGS[area.lang]||LANGS.it,search=area.type==='search';
  const rec=new Recognition();
  rec.lang=L.code;rec.interimResults=false;rec.continuous=false;rec.maxAlternatives=1;
  let done=false;active={rec,area,bar,button};
  rec.onresult=e=>{
   let text=Array.from(e.results).map(r=>r[0]?.transcript||'').join(' ').replace(/\s+/g,' ').trim();
   // La reconnaissance ajoute souvent un point final (« maison. ») : une recherche ne trouverait plus rien.
   if(search)text=text.replace(/^[\s.,;:!?¡¿…«»"“”]+|[\s.,;:!?¡¿…«»"“”]+$/gu,'');
   if(search&&L.code==='fr-FR')text=singular(text);
   if(!text)return;done=true;
   if(active?.rec===rec)active=null; // une recherche peut redessiner la page dès l'événement input
   // Recherche : le texte entendu est dans le champ, la bulle d'état s'efface.
   setState(bar,button,false,search?'':`Entendu : « ${text} ». Corrige au clavier si besoin, puis vérifie.`);
   area.value=text;area.dispatchEvent(new Event('input',{bubbles:true}));
  };
  rec.onerror=e=>{done=true;const m=message(e.error);if(m)status(bar).textContent=m;};
  rec.onend=()=>{if(active?.rec===rec)active=null;setState(bar,button,false);if(!done)status(bar).textContent='Je n’ai rien entendu. Réessaie.';};
  setState(bar,button,true,`Parle en ${L.name}… (clique de nouveau pour arrêter)`);
  try{rec.start();}catch(err){active=null;setState(bar,button,false,message(err?.name));}
 }
 // Recherche dictée en français : « médicament » et « médicaments » se prononcent pareil, et la
 // reconnaissance choisit souvent le pluriel, que le dictionnaire ne contient pas. Un mot inconnu des
 // traductions françaises du Dictionnaire et des Expressions est remis au singulier si ce singulier,
 // lui, y figure (« médicaments » → « médicament ») ; un mot connu tel quel (« fois », « temps ») reste.
 let lexicon=null;
 // CarnetSearch est une constante globale (const) : visible par son nom, pas comme propriété de window.
 const carnet=()=>typeof CarnetSearch!=='undefined'?CarnetSearch:globalThis.CarnetSearch;
 function frenchLexicon(){
  if(lexicon?.size)return lexicon; // vide si demandé avant le chargement des données : on recommence
  const C=carnet();if(!C)return null;
  lexicon=new Set();
  for(const d of C.all())if(d.source==='dictionnaire'||d.source==='expressions')for(const f of d.fields)if(f.lang==='fr')for(const t of f.tokens)lexicon.add(t);
  return lexicon;
 }
 function singular(text){
  let lex;try{lex=frenchLexicon();}catch{lex=null;}
  if(!lex?.size)return text;
  const key=w=>carnet().words(w).join(' ');
  return text.replace(/[\p{L}]+/gu,w=>{
   const k=key(w);if(k.length<4||lex.has(k))return w;
   const options=/aux$/.test(k)?[w.slice(0,-3)+'al',w.slice(0,-1)]:/[sx]$/.test(k)?[w.slice(0,-1)]:[];
   return options.find(o=>lex.has(key(o)))||w;
  });
 }
 const UNSUPPORTED='<span class="voice-status muted">La reconnaissance vocale n’est pas disponible dans ce navigateur : réponds au clavier.</span>';
 // Ajoute les micros sous chaque champ de réponse et à côté de chaque recherche (idempotent).
 function enhance(){
  for(const area of document.querySelectorAll(ANSWERS)){
   const next=area.nextElementSibling,has=next?.classList?.contains('voice-bar');
   if(area.readOnly){if(has)next.remove();continue;}
   if(has)continue;
   const bar=document.createElement('div');bar.className='voice-bar';
   bar.innerHTML=Recognition?`<button type="button" class="voice-button" aria-pressed="false">${buttonHTML()}</button><span class="voice-status" role="status"></span>`:UNSUPPORTED;
   area.after(bar);
  }
  if(Recognition)for(const input of document.querySelectorAll(SEARCHES)){
   if(input.nextElementSibling?.classList?.contains('voice-search'))continue;
   const bar=document.createElement('span');bar.className='voice-bar voice-search';
   bar.innerHTML=Object.entries(LANGS).map(([k,L])=>`<button type="button" class="voice-button" data-voice-lang="${k}" aria-pressed="false" aria-label="Dicter en ${L.name}" title="Dicter en ${L.name}">${buttonHTML(k)}</button>`).join('')+'<span class="voice-status" role="status"></span>';
   input.after(bar);
  }
  if(active&&!active.area.isConnected)stop(true);
 }
 document.addEventListener('click',e=>{const b=e.target.closest?.('.voice-button');if(!b)return;e.preventDefault();const bar=b.closest('.voice-bar');listen(bar.previousElementSibling,bar,b.dataset.voiceLang,b);});
 globalThis.addEventListener?.('hashchange',()=>stop(true));
 const root=document.body;
 if(root&&typeof MutationObserver!=='undefined'){new MutationObserver(enhance).observe(root,{childList:true,subtree:true});enhance();}
 return {supported:!!Recognition,listen,message,enhance,singular,get listening(){return !!active;}};
})();
globalThis.VoixIt=VoixIt;
