/**
 * Transferts de l'année de 1960, calculés par règles (ADR 0008, section 5.2, option A ;
 * `docs/calendrier.md`, « Transferts T1 à T17 »). Les 70 tables de Divinum Officium
 * (`Tabulae/Transfer`) ne sont pas lues : elles servent d'oracle (`tools/reference`,
 * `check-transfer-tables.ts`, 70 sur 70 sous la politique `divinum-officium`).
 *
 * Code écrit pour Vigilia (il ne porte aucune ligne de DO) : chaque règle cite le Code et la table de DO
 * qu'elle reproduit. Le résultat a la forme des tables de DO, pour être lu comme elles
 * (`get_from_directorium('transfer', …)`, `hc` l. 101-134) : clé du sanctoral (`get_sday`) du jour
 * d'arrivée → valeur (`03-25`, `Tempora/Nat2-0`, `X-X`…).
 *
 * Une table ne dépend que de la date de Pâques et de la longueur de l'année (`TransferYear`) : Pâques
 * est un dimanche, donc le jour de la semaine de chaque date s'en déduit. C'est aussi ce qui distingue
 * les tables de DO (un fichier par date de Pâques, un par lettre dominicale).
 *
 * Deux décisions changent la table : `annunciationAndJosephAfterEaster` (ordre de l'Annonciation et de
 * S. Joseph reportés après Pâques) et `missionSundayCollect` (T17). La table se calcule pour une option
 * de chacune ; le jour, `applyDecision` choisit (`day-transfers.ts`).
 */
import type { RubricDecisionId } from '../rubric-decisions/decision-register.ts';
import type { RuleId } from '../explanation/rule-catalogue.ts';
import { computeDayOfYear, convertDayOfYearToDate, isLeapYear } from '../dates/civil-date.ts';
import { computeEasterDate } from '../dates/computus.ts';
import { computeSanctoralKey } from '../dates/sanctoral-day.ts';

/** Ce dont dépend une table : longueur de l'année et jour de l'année de Pâques. */
export type TransferYear = { readonly isLeapYear: boolean; readonly easter: number };

/** Décisions à une seule option (`do`) qu'une ligne de la table fait consulter le jour d'arrivée. */
export type TransferConfirmationId = Extract<
  RubricDecisionId,
  | 'holyNamePlacement'
  | 'vigilsOmitted'
  | 'lordsFeastOnSundayCommemoration'
  | 'carmelOnSaturday'
  | 'allSoulsOnSunday'
  | 'purificationOnPreLentSunday'
>;

/** Décisions qu'une ligne de la table fait consulter le jour d'arrivée. */
export type TransferDecisionId =
  | TransferConfirmationId
  | Extract<RubricDecisionId, 'annunciationAndJosephAfterEaster' | 'missionSundayCollect'>;

/** Une ligne de la table de l'année. */
export type TransferEntry = {
  /** Clé du sanctoral du jour d'arrivée (`get_sday`, « MM-JJ »). */
  readonly key: string;
  /** Valeur au format des tables de DO (« ~ » sépare l'office et ses commémoraisons). */
  readonly value: string;
  /** Règle qui l'a produite. */
  readonly ruleId: RuleId;
  /** Décision que le jour d'arrivée consulte, ou `null`. */
  readonly decisionId: TransferDecisionId | null;
};

/** Option prise pour chacune des deux décisions qui changent la table. */
export type TransferChoices = {
  readonly annunciationAndJosephAfterEaster: 'do' | 'joseph-first';
  readonly missionSundayCollect: 'do' | 'sub-unica';
};

/** Options de DO : la table que la comparaison confronte aux 70 tables. */
export const DIVINUM_OFFICIUM_TRANSFER_CHOICES: TransferChoices = Object.freeze({
  annunciationAndJosephAfterEaster: 'do',
  missionSundayCollect: 'do',
});

/** Table de l'année : clé du sanctoral → ligne. */
export type TransferTable = ReadonlyMap<string, TransferEntry>;

type TableBuilder = { readonly year: TransferYear; readonly entries: Map<string, TransferEntry> };

/**
 * Année témoin de même longueur, pour les conversions jour de l'année ↔ date (elles ne dépendent que
 * de la longueur de l'année) ; jamais pour un jour de la semaine.
 */
function witnessYear(year: Pick<TransferYear, 'isLeapYear'>): number {
  return year.isLeapYear ? 2000 : 2001;
}

function dayOf(year: Pick<TransferYear, 'isLeapYear'>, month: number, day: number): number {
  return computeDayOfYear({ year: witnessYear(year), month, day });
}

/** Jour de la semaine (0 = dimanche), compté depuis Pâques, qui est un dimanche. */
function weekDayOf(year: TransferYear, dayOfYear: number): number {
  return (((dayOfYear - year.easter) % 7) + 7) % 7;
}

function keyOf(year: TransferYear, dayOfYear: number): string {
  return computeSanctoralKey(convertDayOfYearToDate(witnessYear(year), dayOfYear));
}

function setEntry(builder: TableBuilder, dayOfYear: number, entry: Omit<TransferEntry, 'key'>): void {
  const key = keyOf(builder.year, dayOfYear);
  builder.entries.set(key, { key, ...entry });
}

/**
 * Ce dont dépend la table d'une année civile.
 * @param year Année acceptée (1583 à 4099).
 * @throws RangeError si l'année n'est pas acceptée.
 */
export function describeTransferYear(year: number): TransferYear {
  return { isLeapYear: isLeapYear(year), easter: computeDayOfYear(computeEasterDate(year)) };
}

/**
 * Ce dont dépend une table, depuis sa date de Pâques (ce qui distingue les tables de DO, dont certaines
 * ne servent qu'après 4099).
 * @param easter Mois et jour de Pâques.
 * @param isLeap Année bissextile.
 * @throws RangeError si la date n'existe pas.
 */
export function describeTransferYearFromEaster(
  easter: { readonly month: number; readonly day: number },
  isLeap: boolean,
): TransferYear {
  return { isLeapYear: isLeap, easter: dayOf({ isLeapYear: isLeap }, easter.month, easter.day) };
}

/** T1 : Saint Nom, dimanche du 2 au 5 janvier, sinon le 2 (CR n. 17a ; `Transfer/a.txt` à `g.txt` l. 2). */
function addHolyName(builder: TableBuilder): void {
  let target = dayOf(builder.year, 1, 2);
  for (let day = 2; day <= 5; day += 1) {
    if (weekDayOf(builder.year, dayOf(builder.year, 1, day)) === 0) target = dayOf(builder.year, 1, day);
  }
  setEntry(builder, target, {
    value: 'Tempora/Nat2-0',
    ruleId: 'transfer.t1-holy-name',
    decisionId: 'holyNamePlacement',
  });
}

/** T2 : Christ-Roi, dernier dimanche d'octobre (CR n. 17d ; `Transfer/a.txt` à `g.txt`, `10-DUr`). */
function addChristTheKing(builder: TableBuilder): void {
  let target = dayOf(builder.year, 10, 31);
  while (weekDayOf(builder.year, target) !== 0) target -= 1;
  setEntry(builder, target, { value: '10-DUr', ruleId: 'transfer.t2-christ-the-king', decisionId: null });
}

/** T3 : dimanche du 26 au 31 décembre ; `Nat1-0a` un 29 (CR n. 69 ; `Transfer/a.txt`, `c.txt` à `g.txt`). */
function addChristmasOctaveSunday(builder: TableBuilder): void {
  for (let day = 26; day <= 31; day += 1) {
    const target = dayOf(builder.year, 12, day);
    if (weekDayOf(builder.year, target) !== 0) continue;
    const value = day === 29 ? 'Tempora/Nat1-0a' : 'Tempora/Nat1-0';
    setEntry(builder, target, { value, ruleId: 'transfer.t3-christmas-octave-sunday', decisionId: null });
  }
}

/** Règle d'un jour fixe : si le jour tombe le jour de la semaine voulu, une ligne. */
type FixedDayRule = {
  readonly month: number;
  readonly day: number;
  readonly weekDay: number;
  /** Décalage du jour d'arrivée (T6 : la veille de S. Laurent). */
  readonly offset: number;
  readonly value: string;
  readonly ruleId: RuleId;
  readonly decisionId: TransferConfirmationId | null;
};

const VIGIL_ON_SUNDAY = {
  weekDay: 0,
  offset: 0,
  value: 'X-X',
  ruleId: 'transfer.t5-vigil-on-sunday',
} as const;
const LORDS_FEAST_ON_SUNDAY = {
  weekDay: 0,
  offset: 0,
  ruleId: 'transfer.t7-lords-feast-on-sunday',
  decisionId: 'lordsFeastOnSundayCommemoration',
} as const;

/** T4 à T8 : règles d'un jour fixe, dans l'ordre des tables de la lettre dominicale. */
const FIXED_DAY_RULES: readonly FixedDayRule[] = [
  {
    month: 12,
    day: 24,
    weekDay: 0,
    offset: 0,
    value: '12-24s',
    ruleId: 'transfer.t4-christmas-eve-sunday',
    decisionId: null,
  },
  { month: 6, day: 23, ...VIGIL_ON_SUNDAY, decisionId: 'vigilsOmitted' },
  { month: 8, day: 14, ...VIGIL_ON_SUNDAY, decisionId: 'vigilsOmitted' },
  {
    month: 8,
    day: 10,
    weekDay: 0,
    offset: -1,
    value: '08-09cc',
    ruleId: 'transfer.t6-lawrence-on-sunday',
    decisionId: null,
  },
  { month: 8, day: 6, value: '08-06', ...LORDS_FEAST_ON_SUNDAY },
  { month: 11, day: 9, value: '11-09', ...LORDS_FEAST_ON_SUNDAY },
  {
    month: 7,
    day: 16,
    weekDay: 6,
    offset: 0,
    value: '07-16sab',
    ruleId: 'transfer.t8-carmel-on-saturday',
    decisionId: 'carmelOnSaturday',
  },
];

function addFixedDayRules(builder: TableBuilder): void {
  for (const rule of FIXED_DAY_RULES) {
    const day = dayOf(builder.year, rule.month, rule.day);
    if (weekDayOf(builder.year, day) !== rule.weekDay) continue;
    setEntry(builder, day + rule.offset, {
      value: rule.value,
      ruleId: rule.ruleId,
      decisionId: rule.decisionId,
    });
  }
}

/**
 * T9 : Défunts un dimanche, reportés au lundi 3 (CR n. 96b ; `Transfer/e.txt` l. 34, 38). DO met au 2
 * le fichier `11-02oct` (jour de l'octave de la Toussaint, que l'occurrence ôte : `hc` l. 376) ; le
 * moteur écrit l'effet, l'office du 2 ôté (`X-X`). Équivalence notée : règle
 * `transfer.t9-octave-day-placeholder` (`isDoOnly`), contrôle des tables.
 */
function addAllSoulsOnSunday(builder: TableBuilder): void {
  const allSouls = dayOf(builder.year, 11, 2);
  if (weekDayOf(builder.year, allSouls) !== 0) return;
  const ruleId = 'transfer.t9-all-souls-on-sunday';
  setEntry(builder, allSouls, { value: 'X-X', ruleId, decisionId: 'allSoulsOnSunday' });
  setEntry(builder, allSouls + 1, { value: '11-03sec', ruleId, decisionId: null });
}

/** T10 : Purification un dimanche, de la Septuagésime à la Quinquagésime (CR n. 16a ; `Transfer/323.txt` l. 10). */
function addPurification(builder: TableBuilder): void {
  const purification = dayOf(builder.year, 2, 2);
  if (weekDayOf(builder.year, purification) !== 0 || builder.year.easter - 63 > purification) return;
  setEntry(builder, purification, {
    value: '02-02-quadp',
    ruleId: 'transfer.t10-purification-on-pre-lent-sunday',
    decisionId: 'purificationOnPreLentSunday',
  });
}

/** T17 : 20 octobre un dimanche, `Commune/Propaganda` à la place du sanctoral (`Transfer/f.txt` l. 22). */
function addMissionSunday(builder: TableBuilder, choices: TransferChoices): void {
  const day = dayOf(builder.year, 10, 20);
  if (choices.missionSundayCollect !== 'do' || weekDayOf(builder.year, day) !== 0) return;
  setEntry(builder, day, {
    value: '../Commune/Propaganda',
    ruleId: 'transfer.t17-mission-sunday',
    decisionId: 'missionSundayCollect',
  });
}

/** Une fête de Ire classe qui peut être empêchée (T11 à T16). */
type FirstClassFeast = {
  readonly month: number;
  readonly day: number;
  readonly value: string;
  readonly vigilDay: number | null;
  readonly ruleId: RuleId;
  readonly decisionId: TransferDecisionId | null;
};

const ANNUNCIATION: FirstClassFeast = {
  month: 3,
  day: 25,
  value: '03-25',
  vigilDay: null,
  ruleId: 'transfer.t11-annunciation-impeded',
  decisionId: 'annunciationAndJosephAfterEaster',
};
const JOSEPH: FirstClassFeast = {
  month: 3,
  day: 19,
  value: '03-19',
  vigilDay: null,
  ruleId: 'transfer.t12-joseph-impeded',
  decisionId: 'annunciationAndJosephAfterEaster',
};
const LATER_FIRST_CLASS_FEASTS: readonly FirstClassFeast[] = [
  {
    month: 5,
    day: 1,
    value: '05-01r',
    vigilDay: null,
    ruleId: 'transfer.t13-joseph-worker-impeded',
    decisionId: null,
  },
  {
    month: 6,
    day: 24,
    value: '06-24',
    vigilDay: 23,
    ruleId: 'transfer.t14-john-baptist-impeded',
    decisionId: null,
  },
  {
    month: 6,
    day: 29,
    value: '06-29',
    vigilDay: 28,
    ruleId: 'transfer.t15-peter-paul-impeded',
    decisionId: null,
  },
  {
    month: 7,
    day: 1,
    value: '07-01',
    vigilDay: null,
    ruleId: 'transfer.t16-precious-blood-impeded',
    decisionId: null,
  },
];

/**
 * Jours du temporal de Ire classe qui empêchent une fête de Ire classe du sanctoral (CR n. 91, 95-96) :
 * Cendres, dimanches de Carême et de la Passion, Semaine sainte et octave de Pâques, Ascension, vigile
 * et octave de la Pentecôte, Trinité, Fête-Dieu, Sacré-Cœur. Un dimanche de IIe classe n'empêche pas
 * une fête de Ire classe (n. 91) ; les dimanches où tombent le 19 et le 25 mars sont tous dans cette
 * liste (Carême, Passion, Rameaux, Pâques).
 */
function listImpedingDays(easter: number): ReadonlySet<number> {
  const days = new Set<number>([easter - 46, easter + 39, easter + 60, easter + 68]);
  for (let week = 6; week >= 2; week -= 1) days.add(easter - 7 * week);
  for (let offset = -7; offset <= 7; offset += 1) days.add(easter + offset);
  for (let offset = 48; offset <= 56; offset += 1) days.add(easter + offset);
  return days;
}

/**
 * Fêtes fixes de IIe classe où une fête transférée peut tomber : elles ferment le jour (CR n. 96, « jour
 * qui n'est pas de Ire ni de IIe classe »). S. Marc (25 avril), Ss. Philippe et Jacques (11 mai),
 * Visitation (2 juillet). Liste bornée aux fenêtres d'arrivée des transferts T11 à T16, sur les 35
 * dates de Pâques (contrôle des 70 tables).
 */
const SECOND_CLASS_FIXED_DESTINATIONS: readonly string[] = ['04-25', '05-11', '07-02'];

type FirstClassContext = {
  readonly builder: TableBuilder;
  readonly impeding: ReadonlySet<number>;
  readonly taken: Set<number>;
};

function isFreeDestination(context: FirstClassContext, day: number): boolean {
  const { year } = context.builder;
  return (
    weekDayOf(year, day) !== 0 &&
    !context.impeding.has(day) &&
    !SECOND_CLASS_FIXED_DESTINATIONS.includes(keyOf(year, day)) &&
    !context.taken.has(day)
  );
}

/**
 * Une fête de Ire classe empêchée va au jour suivant qui n'est pas de Ire ni de IIe classe (CR n. 96) ;
 * l'Annonciation reportée après Pâques a pour place le lundi après le dimanche in Albis (n. 96a).
 * Sa vigile, s'il y en a une, est ôtée (n. 33) : ligne `X/X` de sa propre règle, dont le jour est
 * celui de la vigile, pas celui où la fête arrive (relecture de P09).
 */
function transferFirstClassFeast(context: FirstClassContext, feast: FirstClassFeast): void {
  const { builder } = context;
  const { easter } = builder.year;
  const day = dayOf(builder.year, feast.month, feast.day);
  if (!context.impeding.has(day)) return;
  const isAnnunciationAfterEaster = feast === ANNUNCIATION && day >= easter - 7;
  let destination = isAnnunciationAfterEaster ? easter + 8 : day + 1;
  while (!isFreeDestination(context, destination)) destination += 1;
  context.taken.add(destination);
  setEntry(builder, destination, { value: feast.value, ruleId: feast.ruleId, decisionId: feast.decisionId });
  if (feast.vigilDay !== null) {
    const vigil = dayOf(builder.year, feast.month, feast.vigilDay);
    const ruleId = 'transfer.transferred-feast-vigil-omitted';
    setEntry(builder, vigil, { value: 'X/X', ruleId, decisionId: null });
  }
}

/**
 * T11 à T16 : fêtes de Ire classe empêchées (CR n. 95-98). Option `do` d'`annunciationAndJosephAfterEaster` :
 * l'Annonciation d'abord (n. 96a, comme `Transfer/325.txt` l. 7-9) ; `joseph-first` : S. Joseph
 * d'abord (n. 98 étendu). Les deux options ne diffèrent que lorsque les deux fêtes sont reportées après
 * Pâques ; elles déplacent toujours les mêmes fêtes.
 */
function addFirstClassFeasts(builder: TableBuilder, choices: TransferChoices): void {
  const context: FirstClassContext = {
    builder,
    impeding: listImpedingDays(builder.year.easter),
    taken: new Set(),
  };
  const march =
    choices.annunciationAndJosephAfterEaster === 'do' ? [ANNUNCIATION, JOSEPH] : [JOSEPH, ANNUNCIATION];
  for (const feast of [...march, ...LATER_FIRST_CLASS_FEASTS]) transferFirstClassFeast(context, feast);
}

/**
 * Table des transferts d'une année, pour une option donnée des deux décisions qui la changent. Ordre des
 * règles : celles des tables de la lettre dominicale, puis celles des tables de Pâques (une clé écrite
 * deux fois garderait la dernière, comme la fusion des deux fichiers par `load_transfers`). Aucune clé
 * n'est écrite deux fois : 35 dates de Pâques, année commune et bissextile, sous les quatre jeux
 * d'options (copie instrumentée, relecture de P09, 10 décembre 2026). Cette règle d'ordre n'est donc
 * exercée par aucune table.
 * @param year Longueur de l'année et jour de Pâques (`describeTransferYear`).
 * @param choices Option de chacune des deux décisions.
 */
export function computeTransferTable(year: TransferYear, choices: TransferChoices): TransferTable {
  const builder: TableBuilder = { year, entries: new Map() };
  addHolyName(builder);
  addChristTheKing(builder);
  addChristmasOctaveSunday(builder);
  addFixedDayRules(builder);
  addAllSoulsOnSunday(builder);
  addMissionSunday(builder, choices);
  addPurification(builder);
  addFirstClassFeasts(builder, choices);
  return builder.entries;
}
