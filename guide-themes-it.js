/* Same editorial theme families as Nihongo, mapped to actual Italian sections. */
const GuideThemes=[
 {id:'contacts',title:'Saluer et se faire comprendre',sources:[37,35]},
 {id:'presentation',title:'Se présenter et parler de soi',sources:[[38,['Se rencontrer','Se présenter ou présenter quelqu’un','Dire d’où l’on vient','Dire son âge','Famille','Emploi, occupation, études','Religion','Sentiments et opinions','L’ amour']]]},
 {id:'rencontres',title:'Inviter et organiser une rencontre',sources:[[38,['Invitation, visite','Un rendez-vous ?']],[48,['Fixer un rendez-vous']],[39,['Dire l’heure','Dire une date']]]},
 {id:'repas',title:'Manger et boire',sources:[46]},
 {id:'transports',title:'Voyager et prendre les transports',sources:[42,[43,['Métro et bus']]]},
 {id:'orientation',title:'Trouver son chemin et comprendre les panneaux',sources:[41,33,[43,['Pour trouver son chemin']]]},
 {id:'logement',title:'Se loger',sources:[45]},
 {id:'achats',title:'Acheter et payer',sources:[47,[42,['Change']],[43,['À la banque']],[45,['Régler la note']]]},
 {id:'temps',title:'Parler de l’heure, des dates et de la météo',sources:[39,32,30,[38,['Le temps qu’il fait']]]},
 {id:'sorties',title:'Visiter, sortir et profiter de la nature',sources:[44,[43,['Visite d’expositions, de musées et de sites touristiques','Autres curiosités','Sorties au cinéma, au théâtre, au concert et autres…']]]},
 {id:'aide',title:'Demander de l’aide et parler de sa santé',sources:[40,49]},
 {id:'services',title:'Téléphoner, utiliser les services et travailler',sources:[48,[43,['À la poste','Au téléphone','Internet','L’administration','Au commissariat','Chez le coiffeur']]]},
 {id:'italien',title:'Comprendre et prononcer l’italien',sources:[6,7,31,34],grammar:true}
];
function guideThemeMatches(theme,row){return theme.sources.some(s=>Array.isArray(s)?row.ci===s[0]&&s[1].includes(row.section):row.ci===s)||theme.grammar&&row.ci>=8&&row.ci<=28&&row.section==='Notes de grammaire';}
