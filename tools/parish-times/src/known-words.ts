/**
 * Mots qu'un horaire peut avoir sans rien changer à ses heures. Tout autre mot empêche l'horaire de sortir seul : « pas de », « Noël »,
 * « des enfants », « à Saint-Paul ». Ajouter un mot ici, c'est affirmer qu'il ne change jamais ni le jour, ni l'heure, ni le lieu.
 */
const WORDS = `
nom telephone courriel
individuel recevoir assure propose proposee proposees celebration nous chez pere night folgende angeboten penance partir timings direcao
confession confessions confesser confesse confesiones confesion confissao confissoes confessione confessioni beichte beichten beichtgelegenheit
beichtgelegenheiten beichtzeit beichtzeiten beichttermin beichttermine beichtmoglichkeit beichtmoglichkeiten beichtgesprach versohnung spowiedz spowiedzi gyonas gyontatas gyonasi gyontatasok gyonasok rendje atya biecht biechten biechtgelegenheid confessar
reconciliation reconciliacion reconciliacao riconciliazione verzoening reconciliacio pojednania
penitence penitencia penitenza pokuty sacrement sacrament sacramento sakrament sacrements sacraments sakramentu sacramental sagrament szentgyonas
horaire horaires heure heures schedule times time hours horario horarios orario orari zeiten zeit uhr uhrzeit uur godzina godziny godz ido idopontja horari hores
le la les l un une du de des d en a au aux par et puis chaque tous toutes jour jours semaine semaines mois
the of on in at from and every each week weekly month day days is are it our with there also they
el los las lo cada todos todas semana mes dia dias y os as da do das dos na nas nos e aos ao
il gli i di del della delle dei dalle dalla dal alle ogni settimana mese giorno giorni tutti tutte nella
der die das den dem des am im um von vom und jeden jede jeder jedes woche monat tag tage
w we od do kazda kazdy kazde kazdego dzien dni miesiaca i az egy minden hetente ig tol kor orakor oratol oraig ora
op van tot elke iedere dag dagen en het een de els dels dies cada
h hs hrs am pm midi noon
pretre pretres est sont votre vos disposition dans eglise accueil accueille permanence permanences possible possibilite individuelle individuelles
se avoir lieu ont notre paroisse regulierement habituellement ordinaires assuree assurees soir matin hebdomadaires
priest priests father fathers available be will offered held heard hearing church confessional confessionals individual for you may can evening
evenings afternoon afternoons morning mornings take takes place places beginning begins starts celebrated received regular regularly normally
usually ordinarily parish
aconselhamento aconselhamentos espiritual celebracion between sacerdote sacerdotes disponible disponibles iglesia templo confesionario horas atencion para parroquia individuales administra celebra tarde manana noche
padre padres atendimento atendimentos igreja individual individuais paroquia disponivel noite manha
ore chiesa disponibile disponibili sante santa ss confessionale confessionali parrocchia parrocchiale possibile individuali confessarsi mattina
pomeriggio sera serale feriali sabati
regelmassige regelmassig regel wann haben sie unserer gemeinde moglichkeit zu einem gegeben pater in kirche ist sind wir bieten priester pfarrkirche gelegenheit zur zum moglich besteht es findet statt immer
vormittag nachmittag abend termin
kosciele kosciol parafialnym okazja rano wieczorem templomban lehetoseg van reggel este kerk mogelijk gelegenheid avond ochtend esglesia
`;
const KNOWN = new Set(WORDS.split(/\s+/u).filter((word) => word !== ''));

/** « St. Anthony » pour « Saint-Antoine » : le mot « saint » ne dit rien, c'est le nom d'après qui compte. */
export const NAME_FILLERS = new Set(
  (
    'st ste s ss saint sainte saints san sant sants santa santo sao sankt hl heilig heilige sw swietego swietej swiety szent sint church parish chapel ' +
    'catholic roman eglise chapelle paroisse catholique iglesia parroquia parroquial catolica igreja paroquia matriz chiesa parrocchia parrocchiale ' +
    'kirche pfarrkirche katholische kosciol parafia kaplica rzymskokatolicka templom plebania kerk parochie esglesia the of de del della di do da dos du des ' +
    'la le les el los las and et y e und i our lady notre dame nuestra senora nossa cathedral cathedrale catedral cattedrale basilica basilique mission'
  ).split(' '),
);

/** « À la cathédrale », pour une église qui n'en est pas une : c'est ailleurs. */
const OTHER_BUILDINGS = new Set(
  'chapel chapelle capilla capela cappella kapelle kaplica cathedral cathedrale catedral cattedrale basilica basilique mission matriz'.split(
    ' ',
  ),
);

/** « À Notre-Dame », pour une église Saint-Paul : ailleurs aussi. Pour une église de la Vierge, toutes les langues valent. */
const OUR_LADY = ['notre', 'dame', 'our', 'lady', 'nuestra', 'senora', 'nossa'];

/** Mots qu'un passage a le droit d'avoir : les mots connus, et ceux du nom de l'église et de sa ville. */
export function describeKnownWords(names: readonly string[]): (word: string) => boolean {
  const own = new Set(names);
  if (OUR_LADY.some((word) => own.has(word))) for (const word of OUR_LADY) own.add(word);
  // « Na Igreja Matriz » : l'église de la paroisse, pas une de ses chapelles.
  if (own.has('paroquia') || own.has('parroquia')) own.add('matriz');
  const elsewhere = new Set([...OTHER_BUILDINGS, ...OUR_LADY]);
  return (word) =>
    KNOWN.has(word) || own.has(word) || (own.size > 0 && NAME_FILLERS.has(word) && !elsewhere.has(word));
}
