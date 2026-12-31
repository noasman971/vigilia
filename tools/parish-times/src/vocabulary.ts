/**
 * Les mots des horaires, repliés (`fold`), en dix langues : français, anglais, espagnol, portugais, italien, allemand, polonais, hongrois,
 * néerlandais et catalan.
 */

const oneOf = (words: readonly string[]): string => words.join('|');

/** Jours, du dimanche au samedi. */
export const DAY_WORDS: readonly (readonly string[])[] = [
  [
    'dimanches?',
    'sundays?',
    'sun',
    'domingos?',
    'domenic[ah]e?',
    'sonntags?',
    'dim',
    'niedziel[aeiy]',
    'vasarnap(?:onkent)?',
    'zondags?',
    'diumenges?',
  ],
  [
    'lundis?',
    'mondays?',
    'mon',
    'lunes',
    'segundas?(?:-feiras?)?',
    'lunedi',
    'montags?',
    'lun',
    'poniedzial(?:ek|ki|ku)',
    'hetfo[n]?',
    'maandags?',
    'dilluns',
  ],
  [
    'mardis?',
    'tuesdays?',
    'tues?',
    'martes',
    'tercas?(?:-feiras?)?',
    'martedi',
    'dienstags?',
    'mar',
    'wtor(?:ek|ki|ku)',
    'kedd(?:en)?',
    'dinsdags?',
    'dimarts',
  ],
  [
    'mercredis?',
    'wednesdays?',
    'wed',
    'miercoles',
    'quartas?(?:-feiras?)?',
    'mercoledi',
    'mittwochs?',
    'mer',
    'srod[aeyo]',
    'szerd[a]n?',
    'woensdags?',
    'dimecres',
  ],
  [
    'jeudis?',
    'thursdays?',
    'thu(?:rs?)?',
    'jueves',
    'quintas?(?:-feiras?)?',
    'giovedi',
    'donnerstags?',
    'jeu',
    'czwart(?:ek|ki|ku)',
    'csutortok(?:on)?',
    'donderdags?',
    'dijous',
  ],
  [
    'vendredis?',
    'fridays?',
    'fri',
    'viernes',
    'sextas?(?:-feiras?)?',
    'venerdi',
    'freitags?',
    'ven',
    'piat(?:ek|ki|ku)',
    'pentek(?:en)?',
    'vrijdags?',
    'divendres',
  ],
  [
    'samedis?',
    'saturdays?',
    'sat',
    'sabados?',
    'sabat[oi]',
    'samstags?',
    'sonnabends?',
    'sam',
    'sobot[aeyo]',
    'szombat(?:on(?:kent)?)?',
    'zaterdags?',
    'dissabtes?',
  ],
];
export const ANY_DAY = DAY_WORDS.map(oneOf).join('|');
/** Sans les abréviations, qu'une phrase peut avoir par hasard. */
const LONG_DAY = DAY_WORDS.map((words) => oneOf(words.filter((word) => word.length > 4))).join('|');

export const EVERY_DAY = oneOf([
  ...[
    'tous les jours',
    'chaque jour',
    'every ?day',
    'daily',
    'todos los dias',
    'todos os dias',
    'diariamente',
    'ogni giorno',
  ],
  ...[
    'tutti i giorni',
    'taglich',
    'jeden tag',
    'codziennie',
    'minden ?nap',
    'naponta',
    'dagelijks',
    'elke dag',
    'tots els dies',
    'cada dia',
  ],
]);
export const WORKING_DAYS = oneOf([
  ...[
    'en semaine',
    'weekdays?',
    'dias de semana',
    'entre semana',
    'feriali',
    'werktags?',
    'dni powszednie',
    'hetkoznap(?:okon)?',
  ],
  ...['weekdagen', 'doordeweeks', 'dies feiners', 'entre setmana'],
]);
export const DAY = new RegExp(`\\b(?:${LONG_DAY}|${EVERY_DAY})\\b`, 'u');
export const DAY_OR_PERIOD = new RegExp(`\\b(?:${ANY_DAY}|${EVERY_DAY}|${WORKING_DAYS})\\b`, 'u');

/** Rangs dans le mois. */
export const RANK_WORDS: readonly (readonly [rank: number, words: string])[] = [
  [1, 'premiers?|1ers?|first|1st|primer|primeir[oa]|1[oºa]|primo|ersten?|1\\.|pierwsz[ya]|elso|eerste'],
  [2, 'deuxiemes?|2e(?:me)?|second|2nd|segundo|seconda?|zweiten?|2\\.|drug[ia]|masodik|tweede'],
  [3, 'troisiemes?|3e(?:me)?|third|3rd|tercer|terceir[oa]|terzo|dritten?|3\\.|trzeci[a]?|harmadik|derde'],
  [4, 'quatriemes?|4e(?:me)?|fourth|4th|cuarto|quart[oa]|vierten?|4\\.|czwart[ya]|negyedik|vierde'],
  [-1, 'derniers?|last|ultim[oa]|letzten?|ostatni[a]?|utolso|laatste|darrer'],
];

/** Le sacrement, sous tous ses noms. */
export const CONFESSION =
  /\b(confess\w*|confesi\w*|confesa\w*|confiss\w*|reconcili\w*|riconciliazion\w*|penitenc\w*|penitenz\w*|beicht\w*|spowied\w*|gyon\w*|biecht\w*)/u;

/** Les autres rendez-vous d'une paroisse : leurs heures ne sont pas celles des confessions. */
export const OTHER_SERVICE = new RegExp(
  `\\b(${oneOf([
    ...[
      'messes?',
      'mass(?:es)?',
      'misas?',
      'missas?',
      '(?:s\\.|santa|santo) mess\\w*',
      'eucharist\\w*',
      'eucarist\\w*',
      'msz[aye]\\w*',
      'mise(?:k|t|ket|n|rend\\w*)?',
    ],
    ...[
      'szentmise\\w*',
      'missen',
      '(?:de|heilige|h\\.) mis',
      'viering(?:en)?',
      'misses',
      'adoration',
      'adoracao',
      'adoracion',
      'adorazione',
      'anbetung',
    ],
    ...[
      'adoracj\\w*',
      'szentsegimadas\\w*',
      'aanbidding',
      'chapelet',
      'rosary',
      'rosario',
      'terco',
      'rosenkranz',
      'rozan\\w*',
      'rozsafuzer\\w*',
    ],
    ...[
      'rozenkrans\\w*',
      'rosari',
      'vepres',
      'vespers',
      'visperas',
      'vespri',
      'nieszpor\\w*',
      'laudes',
      'lauds',
      'bapt\\w*',
      'batis\\w*',
      'bautis\\w*',
    ],
    ...[
      'battesim\\w*',
      'taufen?',
      'chrz[ce]\\w*',
      'keresztel\\w*',
      'doop\\w*',
      'mariages?',
      'weddings?',
      'bureau',
      'secretariat',
      'office',
      'secretaria',
    ],
    ...[
      'segreteria',
      'pfarrburo',
      'kancelari\\w*',
      'iroda\\w*',
      'secretariaat',
      'despatx',
      'catechese',
      'catequesis',
      'hittan\\w*',
      'gottesdienste?',
    ],
  ])})\\b`,
  'u',
);
/** « Avant la messe » parle de la confession, pas de la messe. */
export const RELATIVE =
  /\b(avant|apres|pendant|before|after|during|prior|antes|despues|depois|durante|prima|dopo|vor|nach|przed|po|elott|utan|voor|na|abans|despres)\b/u;

const MONTHS = oneOf([
  ...'janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre'.split(' '),
  ...'january february march april may june july august september october november december'.split(' '),
  ...'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' '),
  ...'janeiro fevereiro marco maio junho julho setembro outubro novembro dezembro'.split(' '),
  ...'gennaio febbraio aprile maggio giugno luglio settembre ottobre dicembre januar februar marz juni juli oktober dezember'.split(
    ' ',
  ),
  ...'stycznia lutego marca kwietnia maja czerwca lipca sierpnia wrzesnia pazdziernika listopada grudnia'.split(
    ' ',
  ),
  ...'januari februari maart mei augustus'.split(' '),
]);

/** Ce qui change le sens d'un horaire, et comment le dire. */
export const RESERVATIONS: readonly (readonly [pattern: RegExp, words: string])[] = [
  [
    /\b(sauf|except\w*|excepto|exceto|tranne|ausser|salvo|oprocz|poza|wyjatkiem|kiveve|behalve|llevat)\b/u,
    'exception',
  ],
  [
    /\b(vacances|ete|hiver|summer|winter|verano|invierno|verao|inverno|estate|sommer|avent|careme|advent|lent|cuaresma|quaresma|adviento|fastenzeit|holidays?|feries?|feriados?|wakacj\w*|adwen\w*|postu|nyar\w*|telen|nagybojt\w*|vakantie|zomer|estiu|hivern)\b/u,
    'saison ou période',
  ],
  [
    /\b(rendez-vous|appointments?|cita previa|con cita|agendamento|su appuntamento|nach vereinbarung|sur demande|by request|on request|po umowieniu|afspraak|cita previa)\b/u,
    'sur rendez-vous',
  ],
  [
    /\b(avant|apres|pendant|durant|before|after|during|prior|antes|despues|depois|durante|prima|dopo|vor|nach|wahrend|przed|po|podczas|voor|na|tijdens|abans|despres)\b[^.;]{0,30}\b(mess\w*|mass\w*|mis(?:as?|e|ek|sas?|sen)?|msz\w*|eucarist\w*|eucharist\w*|celebra\w*|office|viering\w*)\b|\b(szent)?mis[ea]\w* (elott|utan|alatt)\b/u,
    'heure donnée par rapport à la messe',
  ],
  [
    /\b(pas de|no hay|no confess\w*|nao ha|suspendu\w*|suspended|cancel\w*|annul\w*|suspendid\w*|keine?|nie ma|nincs|geen|no hi ha)\b/u,
    'peut-être supprimé',
  ],
  [
    new RegExp(`\\b(?:\\d{1,2}(?:er|st|nd|rd|th|\\.)? (?:de )?(?:${MONTHS})|(?:${MONTHS}) \\d{1,2})\\b`, 'u'),
    'date particulière',
  ],
  // « 14.01.2027 », « 14/01/27 », « Samedi, 14.01., 17:00 ».
  [
    /(?<![\d.:/-])\d{1,2}([./-])(?:0?[1-9]|1[0-2])\1(?:20)?\d{2}(?![\d:])|(?<![\d.:-])\d{1,2}\.(?:0?[1-9]|1[0-2])\.(?=\s*,|\s+\d)/u,
    'date particulière',
  ],
];
/** Une ligne qui change les heures d'au-dessus se garde, et l'horaire ne sort pas seul. */
export const QUALIFIER = new RegExp(
  `\\b(${oneOf([
    ...[
      MONTHS,
      'only',
      'seulement',
      'uniquement',
      'solo',
      'solamente',
      'somente',
      'apenas',
      'soltanto',
      'nur',
      'tylko',
      'csak',
      'alleen',
      'nomes',
    ],
    ...[
      'jusqu\\w*',
      'until',
      'starting',
      'partir',
      'desde',
      'depuis',
      'hors',
      'relache',
      'ferme\\w*',
      'closed',
      'cerrad\\w*',
      'fechad\\w*',
    ],
    ...[
      'chius\\w*',
      'geschlossen',
      'zamkni\\w*',
      'zarva',
      'gesloten',
      'tancat',
      'covid',
      'provisoire\\w*',
      'temporar\\w*',
      'nouveau\\w*',
      'nouvel\\w*',
      'new',
    ],
  ])})\\b`,
  'u',
);
