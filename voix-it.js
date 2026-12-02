/* Reconnaissance vocale de l'italien dans l'Atelier — lot 1 (2 décembre 2026, demande de CilMac).
   Un bouton micro sous chaque champ où l'on écrit de l'italien (Traduire vers l'italien, Dictée,
   Phrases à trous) : ce que le navigateur entend remplit le champ, puis la comparaison mot à mot
   existante de l'Atelier vérifie la réponse. Aucune note de prononciation : le navigateur ne donne
   que le texte qu'il a compris. Safari passe par le service d'Apple (Siri ou Dictée activés) ;
   Firefox (160 et suivants) reconnaît sur l'ordinateur après téléchargement de son modèle de langue. */
const VoixIt=(()=>{
 const Recognition=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition||null;
 const ICON='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
 const MESSAGES={
  'not-allowed':'Micro refusé : autorisez le micro pour ce site dans les réglages du navigateur, puis réessayez.',
  'service-not-allowed':'Reconnaissance vocale indisponible. Dans Safari, activez Siri ou la Dictée dans Réglages Système.',
  'no-speech':'Je n’ai rien entendu. Réessayez en parlant près du micro.',
  'audio-capture':'Aucun micro n’a été trouvé.',
  'network':'La reconnaissance vocale n’a pas pu joindre son service : vérifiez la connexion.',
  'language-not-supported':'L’italien n’est pas disponible pour la reconnaissance dans ce navigateur. Dans Firefox, le modèle de langue italien doit peut-être d’abord être téléchargé.',
  'aborted':''
 };
 const message=code=>Object.prototype.hasOwnProperty.call(MESSAGES,code)?MESSAGES[code]:`La reconnaissance vocale s’est arrêtée (${code||'erreur inconnue'}).`;
 const LABEL='Répondre à voix haute';
 let active=null;
 const status=bar=>bar.querySelector('.voice-status');
 function setState(bar,listening,text){
  const b=bar.querySelector('button');
  if(b){b.setAttribute('aria-pressed',String(listening));b.classList.toggle('is-listening',listening);b.innerHTML=ICON+`<span>${listening?'Arrêter l’écoute':LABEL}</span>`;}
  if(text!==undefined)status(bar).textContent=text;
 }
 function stop(abort){
  if(!active)return;const a=active;active=null;
  try{abort?a.rec.abort():a.rec.stop();}catch{}
  setState(a.bar,false);
 }
 // Un clic lance l'écoute ; un second clic sur le même bouton l'arrête.
 function listen(area,bar){
  if(active){const same=active.area===area;stop(false);if(same)return;}
  const rec=new Recognition();
  rec.lang='it-IT';rec.interimResults=false;rec.continuous=false;rec.maxAlternatives=1;
  let done=false;active={rec,area,bar};
  rec.onresult=e=>{
   const text=Array.from(e.results).map(r=>r[0]?.transcript||'').join(' ').replace(/\s+/g,' ').trim();
   if(!text)return;done=true;
   area.value=text;area.dispatchEvent(new Event('input',{bubbles:true}));
   setState(bar,false,`Entendu : « ${text} ». Corrige au clavier si besoin, puis vérifie.`);
  };
  rec.onerror=e=>{done=true;const m=message(e.error);if(m)status(bar).textContent=m;};
  rec.onend=()=>{if(active?.rec===rec)active=null;setState(bar,false);if(!done)status(bar).textContent='Je n’ai rien entendu. Réessaie.';};
  setState(bar,true,'Parle en italien… (clique de nouveau pour arrêter)');
  try{rec.start();}catch(err){active=null;setState(bar,false,message(err?.name));}
 }
 // Ajoute la barre micro sous chaque champ italien modifiable de l'Atelier (idempotent).
 function enhance(){
  for(const area of document.querySelectorAll('.atelier textarea[lang=it]')){
   const next=area.nextElementSibling,has=next?.classList?.contains('voice-bar');
   if(area.readOnly){if(has)next.remove();continue;}
   if(has)continue;
   const bar=document.createElement('div');bar.className='voice-bar';
   bar.innerHTML=Recognition?`<button type="button" class="voice-button" aria-pressed="false">${ICON}<span>${LABEL}</span></button><span class="voice-status" role="status"></span>`:'<span class="voice-status muted">La reconnaissance vocale n’est pas disponible dans ce navigateur : réponds au clavier.</span>';
   area.after(bar);
  }
  if(active&&!active.area.isConnected)stop(true);
 }
 document.addEventListener('click',e=>{const b=e.target.closest?.('.voice-button');if(!b)return;e.preventDefault();const bar=b.closest('.voice-bar');listen(bar.previousElementSibling,bar);});
 globalThis.addEventListener?.('hashchange',()=>stop(true));
 const main=document.querySelector('#main');
 if(main&&typeof MutationObserver!=='undefined')new MutationObserver(enhance).observe(main,{childList:true,subtree:true});
 return {supported:!!Recognition,listen,message,enhance,get listening(){return !!active;}};
})();
globalThis.VoixIt=VoixIt;
