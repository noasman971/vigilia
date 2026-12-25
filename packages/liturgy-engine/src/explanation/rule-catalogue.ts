/**
 * Catalogue des règles (ADR 0008, section 3.6) : chaque étape de l'explication nomme une règle par son
 * `RuleId` (`<domaine>.<règle>`, en anglais, minuscules et tirets). Le catalogue en donne un modèle de
 * phrase en français, les règles écrites citées et les lignes de Divinum Officium. Le moteur ne
 * fabrique aucune phrase : la CLI (lot P16) et l'app (phase 3) les rendent.
 *
 * Contenu initial (lot P08) : les branches de l'occurrence et de la préséance de l'ADR 0008,
 * section 5.4. Leurs lignes de `hc` (`web/cgi-bin/horas/horascommon.pl`) ont été lues le 4 décembre
 * 2026 ; quatre phrases (b1, abaissement en Avent et Carême, temporal par défaut, temporal non dépassé)
 * ont été relues dans la copie le 10 décembre 2026 et suivent les conditions de DO (l. 392-394, 464,
 * 478-483, 484-514). Le lot qui porte une branche (P10, P11) relit ses lignes, et précise le modèle de
 * phrase et ses paramètres (fait au lot P10 pour l'occurrence, la préséance et la classe, avec leurs
 * décisions ; nouvelles règles : samedi empêché, octave de l'Épiphanie, vigile de l'Avent et vigile de
 * l'Ascension à la messe, numéro du tableau n. 91, classe ; à sa relecture, trois issues de décision que
 * le modèle de la branche contredisait : saint gardé le dimanche du Saint Nom, dimanche gardé quand la
 * marque de fête du Seigneur vaut faux, office du samedi posé le 12 janvier).
 * `occurrence.laudes-only-heading` (même tableau) attend son lot : ses
 * règles sont renvoyées à la phase 5 (`septemberEmberUnderMatthew`). Chaque lot ajoute
 * ses règles (transferts T1-T17 au lot P09, messe au lot P12, `MASS_RULES`…), écrites d'abord dans
 * `docs/calendrier.md` ou `docs/messe.md`.
 *
 * Office divin (phase 5) : un fichier par domaine (`rule-catalogue-office-….ts`), pour que des lots
 * parallèles ne se croisent pas ; vides au lot L1. Règles écrites d'abord dans `docs/office.md`.
 *
 * `decisionIds` : décisions du registre que la règle consulte par `applyDecision`. Une étape ne porte
 * une décision que si sa règle la déclare ici (`recordStep` le vérifie). Vide tant que le lot de la
 * règle n'a pas écrit ses points de décision.
 */
import type { RubricDecisionId } from '../rubric-decisions/decision-register.ts';
import type { DoSourceCitation, RubricCitation } from './citations.ts';
import { CONCURRENCE_RULES } from './rule-catalogue-office-concurrence.ts';
import { LAUDS_AND_VESPERS_RULES } from './rule-catalogue-office-lauds-vespers.ts';
import { MATINS_RULES } from './rule-catalogue-office-matins.ts';
import { MINOR_HOUR_RULES } from './rule-catalogue-office-minor-hours.ts';
import { OFFICE_ORATION_RULES } from './rule-catalogue-office-orations.ts';
import { PRIME_RULES } from './rule-catalogue-office-prime.ts';
import { PSALMODY_RULES } from './rule-catalogue-office-psalmody.ts';
import { SPECIAL_DAY_RULES } from './rule-catalogue-office-special-days.ts';
import { HOUR_STRUCTURE_RULES } from './rule-catalogue-office-structure.ts';

/** Une règle du catalogue. */
export type RuleCatalogueEntry = {
  /** Modèle de phrase en français, avec ses paramètres entre accolades (« {temporal} »). */
  readonly summary: string;
  /**
   * Règles écrites citées. Une règle qui n'est pas propre à DO cite le Code (CR) ; seules les exceptions
   * listées par `test/explanation/rule-catalogue.test.ts`, avec leur raison, citent une autre règle
   * écrite seulement (VAR…). Un numéro du Code ne s'ajoute qu'après lecture soumise au propriétaire.
   */
  readonly citations: readonly RubricCitation[];
  readonly doSource: readonly DoSourceCitation[];
  /** Vrai pour une règle propre à DO, sans numéro du Code. */
  readonly isDoOnly: boolean;
  /** Décisions du registre que la règle consulte. */
  readonly decisionIds: readonly RubricDecisionId[];
};

const cr = (...numbers: string[]): RubricCitation[] => numbers.map((number) => ({ source: 'CR', number }));
const hc = (lines: string): DoSourceCitation[] => [{ file: 'hc', lines }];
const transferTables = (files: string, lines: string): DoSourceCitation => ({
  file: `Transfer/${files}`,
  lines,
});

/**
 * Transferts T1 à T17 (lot P09 ; ADR 0008, section 5.2 ; `docs/calendrier.md`, « Transferts T1 à
 * T17 »). Paramètres : `key` (clé du sanctoral du jour d'arrivée), `value` (valeur de la table).
 */
const TRANSFER_RULES = {
  'transfer.t1-holy-name': {
    summary: 'Saint Nom de Jésus : dimanche du 2 au 5 janvier, sinon le 2 ({key}).',
    citations: cr('17a'),
    doSource: [transferTables('a.txt à g.txt', 'l. 2')],
    isDoOnly: false,
    decisionIds: ['holyNamePlacement'],
  },
  'transfer.t2-christ-the-king': {
    summary: 'Christ-Roi : dernier dimanche d’octobre ({key}).',
    citations: cr('17d'),
    doSource: [transferTables('a.txt à g.txt', '10-DUr')],
    isDoOnly: false,
    decisionIds: [],
  },
  'transfer.t3-christmas-octave-sunday': {
    summary: 'Dimanche dans l’octave de Noël, du 26 au 31 décembre ({value}).',
    citations: cr('69'),
    doSource: [transferTables('a.txt, c.txt à g.txt', 'Nat1-0, Nat1-0a')],
    isDoOnly: false,
    decisionIds: [],
  },
  'transfer.t4-christmas-eve-sunday': {
    summary: 'Vigile de Noël un dimanche : office de la vigile (12-24s).',
    citations: cr('30a'),
    doSource: [transferTables('a.txt', 'l. 34')],
    isDoOnly: false,
    decisionIds: [],
  },
  'transfer.t5-vigil-on-sunday': {
    summary: 'Vigile un dimanche : omise ({key}).',
    citations: cr('33'),
    doSource: [transferTables('f.txt', 'l. 11'), transferTables('b.txt', 'l. 27')],
    isDoOnly: false,
    decisionIds: ['vigilsOmitted'],
  },
  'transfer.t6-lawrence-on-sunday': {
    summary: 'S. Laurent un dimanche : la vigile du 9 août est omise (08-09cc).',
    citations: cr('16', '33'),
    doSource: [transferTables('e.txt', 'l. 21')],
    isDoOnly: false,
    decisionIds: [],
  },
  'transfer.t7-lords-feast-on-sunday': {
    summary: 'Fête du Seigneur de IIe classe un dimanche : sa commémoraison de IIIe classe tombe ({key}).',
    citations: cr('16a', '111b'),
    doSource: [transferTables('a.txt', 'l. 20'), transferTables('e.txt', 'l. 42')],
    isDoOnly: false,
    decisionIds: ['lordsFeastOnSundayCommemoration'],
  },
  'transfer.t8-carmel-on-saturday': {
    summary: '16 juillet un samedi : office de la Vierge le samedi avec la mémoire du jour (07-16sab).',
    citations: [],
    doSource: [transferTables('b.txt', 'l. 19')],
    isDoOnly: true,
    decisionIds: ['carmelOnSaturday'],
  },
  'transfer.t9-all-souls-on-sunday': {
    summary: 'Défunts un dimanche : le dimanche est gardé, les Défunts le lundi 3 novembre ({key}={value}).',
    citations: cr('16b', '91', '96b'),
    doSource: [transferTables('e.txt', 'l. 34, 38')],
    isDoOnly: false,
    decisionIds: ['allSoulsOnSunday'],
  },
  'transfer.t9-octave-day-placeholder': {
    summary:
      'DO place au 2 novembre le fichier 11-02oct, que l’occurrence ôte : le moteur ôte l’office du jour.',
    citations: [],
    doSource: [transferTables('e.txt', 'l. 34'), ...hc('l. 376')],
    isDoOnly: true,
    decisionIds: [],
  },
  'transfer.t10-purification-on-pre-lent-sunday': {
    summary: 'Purification un dimanche de la Septuagésime à la Quinquagésime : fête gardée (02-02-quadp).',
    citations: cr('16a'),
    doSource: [transferTables('323.txt', 'l. 10')],
    isDoOnly: false,
    decisionIds: ['purificationOnPreLentSunday'],
  },
  'transfer.t11-annunciation-impeded': {
    // Sans le jour de la semaine : le jour libre suivant avant Pâques (n. 96), le mardi sous l'option
    // joseph-first (relecture de P09).
    summary: 'Annonciation empêchée : transférée au {key}.',
    citations: cr('96', '96a'),
    doSource: [transferTables('322.txt à 331.txt, 401, 408, 415, 422', '03-25')],
    isDoOnly: false,
    decisionIds: ['annunciationAndJosephAfterEaster'],
  },
  'transfer.t12-joseph-impeded': {
    summary: 'S. Joseph empêché : transféré au {key}.',
    citations: cr('96', '97', '98'),
    doSource: [transferTables('322.txt à 326.txt, 402, 409, 416, 423', '03-19')],
    isDoOnly: false,
    decisionIds: ['annunciationAndJosephAfterEaster'],
  },
  'transfer.t13-joseph-worker-impeded': {
    summary: 'S. Joseph artisan empêché : transféré au {key} (05-01r).',
    citations: cr('96'),
    doSource: [transferTables('323.txt, 424.txt, 425.txt', '05-01r')],
    isDoOnly: false,
    decisionIds: [],
  },
  'transfer.t14-john-baptist-impeded': {
    summary: 'Nativité de S. Jean-Baptiste empêchée : transférée au {key}, vigile omise.',
    citations: cr('33', '96', '97'),
    doSource: [transferTables('417.txt, 425.txt', 'l. 16-18, 27-30')],
    isDoOnly: false,
    decisionIds: [],
  },
  'transfer.t15-peter-paul-impeded': {
    summary: 'Ss. Pierre et Paul empêchés : transférés au {key}, vigile omise.',
    citations: cr('33', '96', '97'),
    doSource: [transferTables('422.txt', 'l. 28-30')],
    isDoOnly: false,
    decisionIds: [],
  },
  'transfer.t16-precious-blood-impeded': {
    summary: 'Précieux Sang empêché : transféré au {key}.',
    citations: cr('96'),
    doSource: [transferTables('424.txt', 'l. 31')],
    isDoOnly: false,
    decisionIds: [],
  },
  // Ligne X/X de T14 et T15, au jour de la vigile (23 ou 28 juin) : règle à part, car {key} n'y est
  // pas le jour d'arrivée de la fête (relecture de P09).
  'transfer.transferred-feast-vigil-omitted': {
    summary: 'Vigile omise ({key}) : la fête qu’elle précède est empêchée et transférée.',
    citations: cr('33'),
    doSource: [
      transferTables('417.txt', 'l. 16'),
      transferTables('425.txt', 'l. 27'),
      transferTables('422.txt', 'l. 28'),
    ],
    isDoOnly: false,
    decisionIds: [],
  },
  'transfer.t17-mission-sunday': {
    summary:
      'Dimanche des Missions un 20 octobre : Commune/Propaganda à la place du sanctoral, dit en mémoire.',
    citations: [],
    doSource: [transferTables('f.txt', 'l. 22')],
    isDoOnly: true,
    decisionIds: ['missionSundayCollect'],
  },
  'transfer.arrival-day-commemorations': {
    summary: 'Fête transférée : elle efface le calendrier du jour d’arrivée ({files}).',
    citations: cr('108', '111a'),
    doSource: hc('l. 222-225'),
    isDoOnly: false,
    decisionIds: ['transferArrivalDayCommemorations'],
  },
  'transfer.transferred-away': {
    summary: 'Fête transférée ailleurs : {file} est dite le {destination}.',
    citations: cr('95', '96'),
    doSource: [...hc('l. 228-231'), { file: 'Dir', lines: 'l. 233-290' }],
    isDoOnly: false,
    decisionIds: ['annunciationAndJosephAfterEaster'],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;

/**
 * Commémoraisons de Laudes et de la messe (lot P11 ; `docs/calendrier.md`, « Commémoraisons (lot
 * P11) »). Paramètres : `list` (identifiants dits, dans l'ordre), `season`, `mass`, `file`.
 */
const COMMEMORATION_RULES = {
  'commemorations.epiphany-at-lauds': {
    summary: 'Laudes : mémoire de l’Épiphanie ({file}) en tête.',
    citations: [],
    doSource: hc('l. 534-537, 772-778'),
    isDoOnly: true,
    decisionIds: [],
  },
  'commemorations.season': {
    summary: 'Mémoires « du temps » : {season}.',
    citations: cr('81', '112c', '113'),
    doSource: hc('l. 516-548'),
    isDoOnly: false,
    decisionIds: ['seasonCommemoration'],
  },
  'commemorations.order': {
    summary: 'Ordre des mémoires : {list}.',
    citations: cr('113', '114'),
    doSource: [
      { file: 'or', lines: 'l. 483-501, 591-614' },
      { file: 'pr', lines: 'l. 379-443' },
    ],
    isDoOnly: false,
    decisionIds: ['commemorationOrder'],
  },
  'commemorations.second-class-limit': {
    summary: 'Jour de IIe classe ou plus : une seule mémoire ({list}).',
    citations: cr('111a', '111b', '111c'),
    doSource: [
      { file: 'or', lines: 'l. 591-601' },
      { file: 'pr', lines: 'l. 391-399' },
    ],
    isDoOnly: false,
    decisionIds: ['massCommemorationLimitChoice'],
  },
  'commemorations.christmas-octave-mass': {
    summary: 'Du 25 au 31 décembre, à la messe : DO ne limite pas les mémoires à une ({list}).',
    citations: [],
    doSource: [{ file: 'pr', lines: 'l. 391-400' }, ...hc('l. 2295-2297')],
    isDoOnly: true,
    decisionIds: ['massCommemorationLimitChoice'],
  },
  'commemorations.lower-class-count': {
    summary: 'Jour de IIIe ou IVe classe : mémoires gardées ({list}).',
    citations: cr('111d', '114'),
    doSource: [{ file: 'pr', lines: 'l. 400' }],
    isDoOnly: false,
    decisionIds: ['commemorationCountLowerClasses'],
  },
  'commemorations.greater-litanies': {
    summary: 'Grandes litanies, à la messe : {list}.',
    citations: cr('80', '81', '108f'),
    doSource: [
      { file: 'pr', lines: 'l. 323' },
      { file: 'web/www/missa/Latin/Sancti/04-25.txt', lines: 'l. 28, 56, 68' },
    ],
    isDoOnly: false,
    decisionIds: ['rogationsGreaterLitanies'],
  },
  'commemorations.lauds-list': {
    summary: 'Mémoires de Laudes : {list}.',
    citations: cr('108', '111', '113'),
    doSource: [{ file: 'or', lines: 'l. 248-626' }],
    isDoOnly: false,
    decisionIds: [],
  },
  'commemorations.mass-list': {
    summary: 'Mémoires de la messe {mass} : {list}.',
    citations: cr('108', '111', '113', '453'),
    doSource: [{ file: 'pr', lines: 'l. 249-344, 379-509' }],
    isDoOnly: false,
    decisionIds: [],
  },
  'commemorations.mass-oration-list': {
    summary: 'Messe {mass}, {oration} : mémoires {list}.',
    citations: cr('480', '505'),
    doSource: [{ file: 'pr', lines: 'l. 286-344, 379-410, 511-565' }],
    isDoOnly: false,
    decisionIds: ['secretPostcommunionCommemorations'],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;

/**
 * Temps liturgique (phase 4 ; `docs/calendrier.md`, « Temps liturgiques : bornes ») : une étape par jour,
 * celle de la partie du temps où tombent ses Laudes. DO ne nomme que des semaines, par `getweek` : ces
 * lignes sont citées comme ce que la règle remplace.
 */
const seasonRule = (summary: string, ...numbers: readonly string[]): RuleCatalogueEntry => ({
  summary: `Temps liturgique : ${summary}.`,
  citations: cr(...numbers),
  doSource: [{ file: 'Date', lines: 'l. 18-78' }],
  isDoOnly: false,
  decisionIds: [],
});

const SEASON_RULES = {
  'season.advent': seasonRule('Avent, du Ier dimanche de l’Avent à la vigile de Noël', '71'),
  'season.christmas': seasonRule('temps de Noël proprement dit, de Noël au 5 janvier', '72', '72a'),
  'season.epiphany': seasonRule(
    'temps de l’Épiphanie, du 6 au 13 janvier, dans le temps de Noël',
    '72',
    '72b',
  ),
  'season.after-epiphany': seasonRule(
    'temps « per annum », du 14 janvier au samedi avant la Septuagésime',
    '77',
  ),
  'season.septuagesima': seasonRule(
    'Septuagésime, du dimanche de la Septuagésime au mardi de la Quinquagésime',
    '73',
  ),
  'season.lent': seasonRule(
    'Carême proprement dit, du mercredi des Cendres au samedi avant le Ier dimanche de la Passion',
    '74',
    '74a',
  ),
  'season.passion': seasonRule(
    'première semaine du temps de la Passion, du Ier dimanche de la Passion au samedi avant les Rameaux, dans le Carême',
    '74',
    '74b',
  ),
  'season.holy-week': seasonRule(
    'Semaine sainte, des Rameaux au Samedi saint, dans le temps de la Passion',
    '74b',
    '75',
  ),
  'season.easter': seasonRule(
    'temps de Pâques, de Pâques à la vigile de l’Ascension, dans le temps pascal',
    '76',
    '76a',
  ),
  'season.ascension': seasonRule(
    'temps de l’Ascension, de l’Ascension à la vigile de la Pentecôte, dans le temps pascal',
    '76',
    '76b',
  ),
  'season.pentecost-octave': seasonRule(
    'octave de la Pentecôte, de la Pentecôte au samedi suivant, dans le temps pascal',
    '76',
    '76c',
  ),
  'season.after-pentecost': seasonRule(
    'temps « per annum », de la Trinité au samedi avant le Ier dimanche de l’Avent',
    '77',
  ),
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;

/** Temporal, sanctoral et `officestring` (lot P09 ; `docs/calendrier.md`, « Temporal » et « Sanctoral »). */
const CALENDAR_RULES = {
  'calendar.leap-year-sanctoral-key': {
    summary: 'Année bissextile : le 24 février est doublé, S. Matthias le 25 (clé {key}).',
    citations: [
      { source: 'CAL', place: 'février' },
      { source: 'TAB', place: 'bissextile' },
    ],
    doSource: [{ file: 'Date', lines: 'l. 252-271' }],
    isDoOnly: false,
    decisionIds: ['leapYearFeasts'],
  },
  'temporal.twenty-three-sundays-after-pentecost': {
    summary: 'Année à 23 dimanches après la Pentecôte : le XXIIIe est omis, le XXIVe est dit ({week}).',
    citations: cr('18'),
    doSource: [{ file: 'Date', lines: 'l. 69-71' }],
    isDoOnly: false,
    decisionIds: ['twentyThreeSundaysAfterPentecost'],
  },
  'temporal.substitution': {
    summary: 'Fichier du temporal de 1960 : {from} est remplacé par {to}.',
    citations: [],
    doSource: [...hc('l. 146-156'), { file: 'Tabulae/Tempora/Generale.txt', lines: '' }],
    isDoOnly: true,
    decisionIds: [],
  },
  'officestring.advent-feria': {
    summary: 'Férie de l’Avent du 17 au 23 décembre : IIe classe, rang 2.1 porté à 4.9.',
    citations: cr('24a'),
    doSource: [{ file: 'SS', lines: 'l. 877-879' }],
    isDoOnly: false,
    decisionIds: [],
  },
  // Même test de DO le 24 décembre en semaine (jour du mois > 16) ; n. 24a s'arrête au 23, le 24 est la
  // vigile de Noël (relecture de P09). Règle propre à DO, sans numéro du Code.
  'officestring.advent-feria-christmas-eve': {
    summary:
      'Férie de l’Avent le 24 décembre : rang 2.1 porté à 4.9, comme du 17 au 23 (règle de DO ; ce jour est la vigile de Noël).',
    citations: [],
    doSource: [{ file: 'SS', lines: 'l. 877-879' }],
    isDoOnly: true,
    decisionIds: [],
  },
  'officestring.month-week': {
    summary: 'Férie ou dimanche d’août à novembre : semaine {monthWeek} du mois au titre, et ses sections.',
    citations: cr('19'),
    doSource: [{ file: 'SS', lines: 'l. 885-915' }],
    isDoOnly: false,
    decisionIds: ['septemberEmberDays'],
  },
  'sanctoral.leap-year-matthias-guard': {
    summary: 'Année bissextile, 22 et 23 février : la vigile de S. Matthias n’est pas dite deux fois.',
    citations: [],
    doSource: hc('l. 233-237'),
    isDoOnly: true,
    decisionIds: [],
  },
  'sanctoral.lent-octave-removed': {
    summary: 'Jour d’octave en Carême : il est ôté, la commémoraison suivante prend sa place ({file}).',
    citations: [],
    doSource: hc('l. 253-267'),
    isDoOnly: true,
    decisionIds: [],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;

/**
 * Plan de la messe (lot P12 ; `docs/messe.md`). Paramètre `mass` : numéro de la messe. Sigles `pr`,
 * `Mi` (`missa/missa.pl`), `ordo` (`missa/ordo.pl`), `Dir` : ADR 0008, section « Sigles ».
 */
const pr = (lines: string): DoSourceCitation => ({ file: 'pr', lines });

const MASS_RULES = {
  'mass.choices': {
    summary: 'Jour à {count} messes ; messe montrée : {shown}.',
    citations: [],
    doSource: [{ file: 'Mi', lines: 'l. 474-499' }, ...hc('l. 1757-1760')],
    isDoOnly: true,
    decisionIds: ['massNumbersShown'],
  },
  'mass.full-text': {
    summary:
      'Messe {mass} : règle « Full text », seule la section [Prelude] de {file} est rendue, à la place de l’Ordo.',
    citations: [],
    doSource: [{ file: 'ordo', lines: 'l. 35-53' }],
    isDoOnly: true,
    decisionIds: [],
  },
  'mass.prelude': {
    summary: 'Messe {mass} : règle « Prelude », section [Prelude] de {file} rendue avant l’Ordo.',
    citations: [],
    doSource: [{ file: 'ordo', lines: 'l. 41-53' }],
    isDoOnly: true,
    decisionIds: [],
  },
  'mass.post-missam': {
    summary: 'Messe {mass} : règle « Post Missam », section [Post Missam] de {file} rendue après l’Ordo.',
    citations: [],
    doSource: [{ file: 'ordo', lines: 'l. 55-66' }],
    isDoOnly: true,
    decisionIds: [],
  },
  'mass.gloria': {
    summary: 'Messe {mass} : Gloria {outcome}.',
    citations: cr('431', '432'),
    doSource: [pr('l. 922-940')],
    isDoOnly: false,
    decisionIds: [],
  },
  'mass.credo': {
    summary: 'Messe {mass} : Credo {outcome}.',
    citations: cr('475', '476'),
    doSource: [pr('l. 983-1021')],
    isDoOnly: false,
    decisionIds: ['credoSecondClassFeasts', 'credoThirdClassMarianFeasts'],
  },
  'mass.preface': {
    summary: 'Messe {mass} : préface {name}.',
    citations: cr('482', '483', '484', '485', '494', '495', '498'),
    doSource: [pr('l. 1088-1135')],
    isDoOnly: false,
    decisionIds: [
      'prefaceFromCommemoration',
      'dataPrefaces',
      'adventPreface',
      'firstClassFeastOnSundayPreface',
      'saturdayOfOurLadyChristmastidePreface',
    ],
  },
  'mass.communicantes': {
    summary: 'Messe {mass} : Communicantes {key}.',
    citations: cr('501'),
    doSource: [pr('l. 43-48, 1161-1184')],
    isDoOnly: false,
    decisionIds: [],
  },
  'mass.hanc-igitur': {
    summary: 'Messe {mass} : Hanc igitur {key}.',
    citations: cr('501'),
    doSource: [pr('l. 1186-1192')],
    isDoOnly: false,
    decisionIds: ['pentecostVigilHancIgitur'],
  },
  'mass.dismissal': {
    summary: 'Messe {mass} : renvoi {dismissal}.',
    citations: cr('507'),
    doSource: [pr('l. 1244-1261')],
    isDoOnly: false,
    decisionIds: [],
  },
  'mass.last-gospel': {
    summary: 'Messe {mass} : dernier Évangile {gospel}.',
    citations: cr('509', '510'),
    doSource: [pr('l. 1212-1215, 1275-1311')],
    isDoOnly: false,
    decisionIds: ['palmSundayLastGospel'],
  },
  'mass.coronation': {
    summary: 'Messe {mass} : oraison du couronnement {coronation}.',
    citations: cr('91', '363', '364', '449', '450'),
    doSource: [{ file: 'Dir', lines: 'l. 295-299' }, pr('l. 249-255, 814-831')],
    isDoOnly: false,
    decisionIds: ['papalCoronationAnniversary'],
  },
  'mass.coronation-mission-sunday': {
    summary: 'Messe {mass} : oraison du couronnement un dimanche des Missions, {propagation}.',
    citations: cr('444', '445', '449', '453'),
    doSource: [pr('l. 236-255, 311-324')],
    isDoOnly: false,
    decisionIds: ['coronationOnMissionSunday'],
  },
  // Ordinaire au fil (phase 3 ; `docs/messe.md`, « Ordinaire de la messe »).
  'mass.ordinary-foot-of-the-altar': {
    summary: "Messe {mass} : prières au bas de l'autel omises ({reason}).",
    citations: cr('424'),
    doSource: [pr('l. 89-94')],
    isDoOnly: false,
    decisionIds: [],
  },
  'mass.ordinary-incensation': {
    summary: "Messe {mass} : prières au bas de l'autel omises ; {outcome} avant l'introït.",
    citations: cr('426'),
    doSource: [pr('l. 89-94')],
    isDoOnly: false,
    decisionIds: ['lowMassIncensation'],
  },
  'mass.ordinary-psalm-42': {
    summary: 'Messe {mass} : psaume Iudica me omis ({reason}).',
    citations: cr('425'),
    doSource: [pr('l. 917-920, 1336-1346')],
    isDoOnly: false,
    decisionIds: [],
  },
  'mass.ordinary-introit-gloria-patri': {
    summary: "Messe {mass} : Gloria Patri de l'introït omis ({reason}).",
    citations: cr('428'),
    doSource: [pr('l. 836-855, 1336-1346')],
    isDoOnly: false,
    decisionIds: [],
  },
  'mass.ordinary-gloria-patri': {
    summary: 'Messe {mass} : Gloria Patri du psaume du Lavabo omis ({reason}).',
    citations: [],
    doSource: [pr('l. 64-83, 836-855')],
    isDoOnly: true,
    decisionIds: [],
  },
  'mass.ordinary-dominus-vobiscum': {
    summary: 'Messe {mass} : Dominus vobiscum d’avant la collecte omis ({reason}).',
    citations: [],
    doSource: [pr('l. 1229-1235')],
    isDoOnly: true,
    decisionIds: [],
  },
  'mass.ordinary-gospel-dialogue': {
    summary: "Messe {mass} : Dominus vobiscum, Sequentia et Gloria tibi d'avant l'Évangile omis ({reason}).",
    citations: cr('472'),
    doSource: [pr('l. 95-101')],
    isDoOnly: false,
    decisionIds: [],
  },
  'mass.ordinary-prayer-for-peace': {
    summary: 'Messe {mass} : prière pour la paix, avant la communion, omise ({reason}).',
    citations: [{ source: 'OM', place: 'préparation à la communion, messes des défunts' }],
    doSource: [pr('l. 64-83, 1207'), { file: 'web/www/missa/Latin/Ordo/Ordo.txt', lines: 'l. 319-320' }],
    isDoOnly: false,
    decisionIds: [],
  },
  'mass.ordinary-prayer-for-peace-by-rule': {
    summary: 'Messe {mass} : prière pour la paix, avant la communion, omise ({reason}).',
    citations: [],
    doSource: [pr('l. 64-83, 1207')],
    isDoOnly: true,
    decisionIds: [],
  },
  'mass.ordinary-blessing': {
    summary: 'Messe {mass} : bénédiction de la fin omise ({reason}).',
    citations: cr('508'),
    doSource: [pr('l. 1207-1209')],
    isDoOnly: false,
    decisionIds: [],
  },
  'mass.ordinary-solemn-form': {
    summary: 'Messe {mass} : Jeudi saint, forme de la messe solennelle, comme chez Divinum Officium.',
    citations: [],
    doSource: [{ file: 'ordo', lines: 'l. 18-19' }],
    isDoOnly: true,
    decisionIds: [],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;

/** Lecture des textes (lot P13 ; `docs/messe.md`, « Composition des propres »). */
const TEXT_RULES = {
  'texts.non-rubrica-1960': {
    summary: 'Variante « {condition} » : condition {truth} sous les rubriques de 1960.',
    citations: [],
    doSource: [{ file: 'SS', lines: 'l. 255-303' }],
    isDoOnly: true,
    decisionIds: ['nonRubrica1960Condition'],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;

/**
 * Couleur liturgique (lot P14 ; `docs/calendrier.md`, « Couleur liturgique ») : une étape par office et
 * par messe. Paramètres : `target` (« l’office », « la messe 1 »), `color` (couleur en français, avec la
 * couleur permise et les parties). DO tire sa couleur du titre (`Main` l. 26-58) : les règles écrites
 * citent ces lignes comme ce qu'elles remplacent.
 */
const MAIN_COLOR: DoSourceCitation[] = [{ file: 'Main', lines: 'l. 26-58' }];

/** Règle de la couleur écrite d'après le Code. */
const colorRule = (
  summary: string,
  numbers: readonly string[],
  decisionIds: readonly RubricDecisionId[] = [],
): RuleCatalogueEntry => ({
  summary: `Couleur de {target} : {color} (${summary}).`,
  citations: cr(...numbers),
  doSource: MAIN_COLOR,
  isDoOnly: false,
  decisionIds,
});

const COLOR_RULES = {
  'color.christmas-season': colorRule('temps de Noël, jusqu’au 13 janvier', ['119a']),
  'color.paschaltide': colorRule(
    'temps pascal, jusqu’à la messe de la vigile de la Pentecôte exclue',
    ['119b'],
    ['dayColorSource'],
  ),
  'color.easter-vigil': colorRule(
    'vigile pascale : messe, Exsultet et promesses du baptême en blanc, autres rites en violet',
    ['119b', '122', '128b'],
    ['easterVigilMassColor'],
  ),
  'color.holy-thursday': colorRule('messes du Jeudi saint', ['122']),
  'color.pentecost': colorRule('de la messe de la vigile de la Pentecôte à None du samedi suivant', ['123']),
  'color.pentecost-vigil-office': colorRule(
    'vigile de la Pentecôte : blanc avant la messe, rouge depuis la messe',
    ['119b', '123'],
    ['pentecostVigilOfficeColor'],
  ),
  'color.palm-sunday': colorRule(
    'Rameaux : bénédiction et procession en rouge, messe en violet',
    ['126', '128b'],
    ['dayColorSource'],
  ),
  'color.good-friday': colorRule(
    'Vendredi saint : action liturgique en noir, communion en violet',
    ['132a', '130c'],
    ['dayColorSource'],
  ),
  'color.rogation-mass': colorRule('messe des Rogations', ['88', '130a']),
  'color.time-after-epiphany': colorRule('temps après l’Épiphanie, à partir du 14 janvier', ['127a']),
  'color.time-after-pentecost': colorRule('temps après la Pentecôte', ['127b']),
  'color.advent': colorRule('Avent, jusqu’à la vigile de Noël incluse', ['128a']),
  'color.septuagesima-and-lent': colorRule(
    'de la Septuagésime à la vigile pascale',
    ['128b'],
    ['triduumOfficeColor'],
  ),
  'color.september-ember-days': colorRule('Quatre-Temps de septembre', ['128c']),
  'color.vigil': colorRule('vigile de IIe ou IIIe classe hors du temps pascal', ['128d']),
  'color.rose-sundays': colorRule('dimanche Gaudete ou Lætare', ['131'], ['roseVestments']),
  'color.lords-feast': colorRule(
    'fête du Seigneur',
    ['120a'],
    ['sacredHeartColor', 'dedicationFeasts', 'trinityAndCorpusChristiColor'],
  ),
  'color.blessed-virgin': colorRule('fête de la Vierge Marie', ['120b']),
  'color.angels': colorRule('fête des anges', ['120c']),
  'color.all-saints': colorRule('Toussaint', ['120d']),
  'color.saints-not-martyrs': colorRule('saint ou sainte non martyr', ['120e']),
  'color.named-white-feasts': colorRule(
    'S. Jean, Chaire de S. Pierre, Conversion de S. Paul, Nativité de S. Jean-Baptiste',
    ['120f'],
  ),
  'color.passion-feast': colorRule('mystère ou instrument de la Passion', ['124a']),
  'color.apostles': colorRule('Apôtre ou Évangéliste', ['124b', '124c']),
  'color.martyrs': colorRule('martyr', ['124e']),
  'color.dead': colorRule('défunts', ['132b']),
  'color.divinum-officium-title': {
    summary: 'Couleur de {target} : {color} ; couleur principale tirée du titre du gagnant, comme DO.',
    citations: [],
    doSource: [...MAIN_COLOR, { file: 'web/cgi-bin/horas/kalendar/ordo.pl', lines: 'l. 22-31' }],
    isDoOnly: true,
    decisionIds: [
      'dayColorSource',
      'triduumOfficeColor',
      'easterVigilMassColor',
      'pentecostVigilOfficeColor',
      'sacredHeartColor',
      'dedicationFeasts',
      'trinityAndCorpusChristiColor',
    ],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;

/** Les règles, par `RuleId`. */
export const RULE_CATALOGUE = {
  'occurrence.c1-sanctoral-under-major-temporal': {
    summary: 'Temporal de rang 6 ou plus, saint en dessous : le saint est ôté.',
    citations: cr('15', '23', '30', '95', '108', '111a'),
    doSource: hc('l. 365'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.c2-pre-1960-octaves': {
    summary: 'Règle des octaves d’avant 1960 (couverte par c1 en 1960).',
    citations: [],
    doSource: hc('l. 366-371'),
    isDoOnly: true,
    decisionIds: [],
  },
  'occurrence.c3-vigil-on-sunday': {
    summary: 'Vigile un dimanche (hors décembre) : la vigile est ôtée.',
    citations: cr('33'),
    doSource: hc('l. 373-375'),
    isDoOnly: false,
    decisionIds: ['vigilsOmitted'],
  },
  'occurrence.c4-octave-day-outside-christmas': {
    summary: 'Jour « infra octavam » hors de l’octave de Noël : il est ôté.',
    citations: cr('64'),
    doSource: hc('l. 376'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.c5-sanctoral-on-sunday': {
    summary: 'Dimanche : le saint est ôté selon les rangs.',
    citations: cr('15', '16', '33', '111b'),
    doSource: hc('l. 379-381'),
    isDoOnly: false,
    decisionIds: ['holyNameSundayJanuary5Commemoration'],
  },
  'occurrence.c5-holy-name-saint-kept': {
    summary:
      'Dimanche du Saint Nom (Nat2-0) : le saint ({file}) n’est pas ôté, il reste pour une mémoire (décision).',
    citations: cr('17', '111b', '111c'),
    // Branche c5 de DO (l. 379-381), qui ôte le saint (option do) ; l'option commemorate le garde.
    doSource: hc('l. 379-381'),
    isDoOnly: false,
    decisionIds: ['holyNameSundayJanuary5Commemoration'],
  },
  'occurrence.b1-temporal-under-major-feast': {
    summary:
      'Saint de rang 6 ou plus, temporal de rang inférieur à 6 (sauf rangs 2.1, 3.9, 4.9 et dimanche) : le temporal est ôté.',
    citations: cr('26', '108', '111a'),
    doSource: hc('l. 391-395'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.b2-sunday-under-lords-feast': {
    summary: 'Dimanche de rang 5 ou moins sous une fête du Seigneur de rang 5 ou plus : le dimanche est ôté.',
    citations: [...cr('16a', '17', '112b'), { source: 'TAB', place: 'note 1' }],
    doSource: hc('l. 396-400'),
    isDoOnly: false,
    decisionIds: ['lordsFeastsList'],
  },
  'occurrence.b2-sunday-kept': {
    summary:
      'Dimanche de rang 5 ou moins sous une fête de rang 5 ou plus ({sanctoral}) qui n’est pas fête du Seigneur dans la liste retenue : le dimanche ({file}) n’est pas ôté.',
    citations: [...cr('16a', '17', '112b'), { source: 'TAB', place: 'note 1' }],
    // Branche b2 de DO (l. 396-400), non prise : la marque lue vaut faux (décision lordsFeastsList).
    doSource: hc('l. 396-400'),
    isDoOnly: false,
    decisionIds: ['lordsFeastsList'],
  },
  'occurrence.saturday-of-our-lady': {
    summary: 'Samedi où tout est sous le rang 1.4 : office de la Vierge le samedi (C10x), rang 1.3.',
    citations: cr('78'),
    doSource: hc('l. 423-443'),
    isDoOnly: false,
    decisionIds: ['saturdayOfOurLadyInChristmastide'],
  },
  'occurrence.saturday-of-our-lady-january-12': {
    summary:
      'Samedi 12 janvier : office de la Vierge le samedi ({file}), rang 1.3, bien que le sanctoral ({sanctoral}) soit de rang 1.4 ou plus (décision).',
    citations: cr('78'),
    // Branche de DO qui pose l'office (l. 423-443) ; DO ne la prend pas ce jour-là (option do :
    // occurrence.saturday-of-our-lady-impeded).
    doSource: hc('l. 423-443'),
    isDoOnly: false,
    decisionIds: ['saturdayJanuary12Office'],
  },
  'occurrence.saturday-of-our-lady-impeded': {
    summary: 'Samedi : le sanctoral ({file}), de rang 1.4 ou plus, empêche l’office de la Vierge.',
    citations: cr('78'),
    doSource: hc('l. 423-428'),
    isDoOnly: false,
    decisionIds: ['saturdayJanuary12Office'],
  },
  'occurrence.christmas-octave-sunday': {
    summary:
      'Temporal Nat1 (dimanche dans l’octave de Noël) après le 28 décembre : le sanctoral devient {file}, que DO lit vide.',
    citations: cr('69', '108c', '111b', '112c'),
    doSource: hc('l. 457-463'),
    isDoOnly: false,
    decisionIds: ['christmasOctaveSundayCommemoration'],
  },
  'occurrence.advent-lent-lowering': {
    summary:
      'Saint de rang supérieur à 6 en Avent ou de la Septuagésime à Pâques (semaines Adv, Quadp, Quad), sauf la vigile de Noël (12-24) et les fêtes de patron (Patronus) : rang ramené à 6.01.',
    citations: cr('15'),
    doSource: hc('l. 464-468'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.epiphany-octave-day-lowered': {
    summary:
      'Jour dans l’octave de l’Épiphanie (5.6) sous le temporal Epi1-0 : nombre ramené à 2.9 ({file}).',
    citations: [],
    doSource: hc('l. 470-473'),
    isDoOnly: true,
    decisionIds: [],
  },
  'occurrence.temporal-by-default': {
    summary:
      'Pas de saint, saint de rang 1.1 ou moins, ou office de la Vierge le samedi déjà retenu au temporal : le temporal gagne.',
    citations: [...cr('78'), { source: 'VAR', number: '4-5' }],
    doSource: hc('l. 478-483'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.saint-above-temporal': {
    summary: 'Saint de rang supérieur au temporal : le saint gagne.',
    citations: cr('91'),
    doSource: hc('l. 484-485'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.sunday-yields-to-feast': {
    summary:
      'Dimanche de rang 5 ou moins ; saint de rang 6 ou plus, ou fête du Seigneur de rang 5 ou plus : la fête gagne.',
    citations: cr('16a', '17', '91'),
    doSource: hc('l. 486-493'),
    isDoOnly: false,
    decisionIds: ['lordsFeastsList'],
  },
  'occurrence.immaculate-on-advent-sunday': {
    summary: 'Immaculée Conception un dimanche de l’Avent : la fête gagne.',
    citations: cr('15'),
    doSource: hc('l. 494-496'),
    isDoOnly: false,
    decisionIds: ['immaculateOnAdventSunday'],
  },
  'occurrence.temporal-not-outranked': {
    summary:
      'Saint de rang inférieur ou égal à celui du temporal, hors des cas précédents : le temporal gagne.',
    citations: cr('91'),
    // Les deux « sinon » qui donnent le temporal : dimanche (l. 497-498), dernier cas (l. 512-514).
    // La comparaison de la l. 484 est stricte : rang égal ou inférieur (seconde relecture de P08).
    doSource: hc('l. 497-498, 512-514'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.advent-vigil-mass': {
    summary: 'Messe : vigile (rang « Vigilia ») en Avent, hors Quatre-Temps : la vigile gagne.',
    citations: [],
    doSource: hc('l. 508-511'),
    isDoOnly: true,
    decisionIds: [],
  },
  'occurrence.ascension-vigil-mass-tie': {
    summary: 'Messe : vigile de l’Ascension (rang 5) à égalité avec une fête de IIe classe ({sanctoral}).',
    citations: cr('91'),
    doSource: hc('l. 484, 512-514'),
    isDoOnly: false,
    decisionIds: ['ascensionVigilMassRank'],
  },
  'occurrence.office-ranks-for-mass': {
    summary:
      'Messe : le côté gagnant de l’office, selon ses rangs, l’emporte aussi (temporal {temporal}, sanctoral {sanctoral}).',
    citations: cr('91'),
    doSource: hc('l. 476-514'),
    isDoOnly: false,
    decisionIds: ['massPrecedenceRanks'],
  },
  'occurrence.temporal-commemoration': {
    summary: 'Mémoire du temporal ({file}) sous un saint.',
    citations: cr('26', '111', '112a'),
    doSource: hc('l. 516-548'),
    isDoOnly: false,
    decisionIds: [],
  },
  'commemorations.climit1960': {
    summary: 'Mémoire de {file} omise sous le temporal (filtre de 1960).',
    citations: cr('108b', '111a', '111b', '112d'),
    doSource: hc('l. 670, 684-688, 723-752, 1993-2018'),
    isDoOnly: false,
    decisionIds: [],
  },
  ...COMMEMORATION_RULES,
  'precedence.tempora-none': {
    summary: 'Vigile de Noël (12-24, 12-24s) : aucune mémoire.',
    citations: cr('30a'),
    doSource: hc('l. 1790-1793'),
    isDoOnly: false,
    decisionIds: [],
  },
  'precedence.no-sunday-commemoratio': {
    summary: 'Règle « No Sunday commemoratio » : aucune mémoire.',
    citations: [...cr('17b'), { source: 'VAR', number: '24' }],
    doSource: hc('l. 1799-1802'),
    isDoOnly: false,
    decisionIds: ['holyFamilyJanuary13Sunday'],
  },
  'precedence.lords-feast-pair': {
    summary: 'Fête du Seigneur contre fête du Seigneur.',
    citations: cr('112a'),
    doSource: hc('l. 1808-1813'),
    isDoOnly: false,
    decisionIds: [],
  },
  'precedence.june-28-on-sunday': {
    summary: 'Mémoire du 28 juin un dimanche.',
    citations: cr('33'),
    doSource: hc('l. 1815-1820'),
    isDoOnly: false,
    decisionIds: [],
  },
  'precedence.table-number': {
    summary:
      'Tableau des préséances (n. 91) : n° {number}, {label} (rattachement supposé, étiquette seulement).',
    citations: cr('91'),
    doSource: hc('l. 476-514'),
    isDoOnly: false,
    decisionIds: [],
  },
  'class.label': {
    summary: 'Classe du jour : {label}.',
    citations: cr('91'),
    doSource: hc('l. 2039-2142'),
    isDoOnly: false,
    decisionIds: ['saturdayOfficeClass'],
  },
  'precedence.mass-variants': {
    summary: 'Messe {mass} : formulaire {file} (suffixe m1 à m3).',
    citations: [],
    doSource: hc('l. 1757-1760'),
    isDoOnly: true,
    decisionIds: [],
  },
  'precedence.epiphany-week-commune': {
    summary:
      'Messe des féries qui suivent le Ier dimanche après l’Épiphanie, avant le 13 janvier : commun Epi1-0a.',
    citations: [{ source: 'VAR', number: '23' }],
    doSource: hc('l. 1766-1777'),
    isDoOnly: false,
    decisionIds: [],
  },
  ...TRANSFER_RULES,
  ...SEASON_RULES,
  ...CALENDAR_RULES,
  ...MASS_RULES,
  ...TEXT_RULES,
  ...COLOR_RULES,
  ...CONCURRENCE_RULES,
  ...HOUR_STRUCTURE_RULES,
  ...PSALMODY_RULES,
  ...MINOR_HOUR_RULES,
  ...PRIME_RULES,
  ...LAUDS_AND_VESPERS_RULES,
  ...OFFICE_ORATION_RULES,
  ...MATINS_RULES,
  ...SPECIAL_DAY_RULES,
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;

/** Identifiant d'une règle du catalogue. */
export type RuleId = keyof typeof RULE_CATALOGUE;

/** Identifiants des règles, dans l'ordre du catalogue. */
export const RULE_IDS = Object.keys(RULE_CATALOGUE) as RuleId[];

/**
 * Vrai si la chaîne est une règle du catalogue.
 * @param value Chaîne à tester.
 */
export function isRuleId(value: string): value is RuleId {
  return Object.hasOwn(RULE_CATALOGUE, value);
}

/**
 * Entrée du catalogue.
 * @param ruleId Règle.
 */
export function getRuleCatalogueEntry(ruleId: RuleId): RuleCatalogueEntry {
  return RULE_CATALOGUE[ruleId];
}
