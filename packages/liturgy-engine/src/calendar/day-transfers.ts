// Lecture d'une table de transfert, d'après Directorium.pm (`transfered`) et horascommon.pl
// (`occurrence`, l. 101-134) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium).
// Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Transferts d'un jour (ADR 0008, section 5.2 ; `docs/calendrier.md`, « Transferts d'un jour »). La
 * table de l'année vient des règles (`transfer-rules.ts`) ; ce fichier en lit la ligne du jour, comme
 * `occurrence` lit celle de `get_from_directorium('transfer', …)` (`hc` l. 101-134, relu le
 * 10 décembre 2026), et applique les décisions qui la changent ou la confirment.
 *
 * Non porté (mort dans le calendrier général de 1960, aucune valeur concernée dans les 70 tables) :
 * transferts permanents et propres diocésains (`$permTransfer`, `;;diocèse`) ; vigile transférée
 * sans fichier (`v` final, l. 125-131).
 */
import type { FileId } from '@vigilia/content-schema';
import { computeDayOfWeek, type CivilDate } from '../dates/civil-date.ts';
import { computeSanctoralKey } from '../dates/sanctoral-day.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import { confirmWithTrace, decideWithTrace } from './calendar-decisions.ts';
import {
  computeTransferTable,
  describeTransferYear,
  DIVINUM_OFFICIUM_TRANSFER_CHOICES,
  type TransferConfirmationId,
  type TransferEntry,
  type TransferTable,
} from './transfer-rules.ts';

/** Forme de l'oraison pour la Propagation de la foi le dimanche des Missions (lot P11). */
export type MissionSundayCollect = 'commemoration' | 'sub-unica';

/** Issue de `missionSundayCollect` un dimanche des Missions. */
export type MissionSundayOutcome = {
  /** Ligne T17 qui remplace le sanctoral (20 octobre un dimanche, option `do`), ou `null`. */
  readonly replacement: TransferEntry | null;
  /** `commemoration` : mémoire à part (`Tempora/10-DUP`, DO) ; `sub-unica` : jointe (CR n. 453). */
  readonly collect: MissionSundayCollect;
};

/** Transferts d'un jour. */
export type DayTransfer = {
  /** Clé du sanctoral du jour (`get_sday`). */
  readonly sanctoralKey: string;
  /** Ligne de la table qui touche ce jour, après les décisions, ou `null`. */
  readonly entry: TransferEntry | null;
  /** Trace de la décision de la ligne, ou `null`. */
  readonly decision: AppliedDecision | null;
  /** Fichier du temporal nommé par la ligne (`Tempora/Nat2-0`), ou `null`. */
  readonly temporalFile: FileId | null;
  /** Fichier du sanctoral nommé par la ligne, tel que DO le compose (`Sancti/03-25`, `Sancti/X-X`). */
  readonly sanctoralFile: FileId | null;
  /** Commémoraisons nommées par la ligne (après « ~ »). */
  readonly commemorations: readonly FileId[];
  /** Tables de l'année, pour `findDayTransferDestination`. */
  readonly yearTables: DestinationTables;
  /** Dimanche des Missions : issue de `missionSundayCollect` ; sinon `null`. */
  readonly missionSunday: MissionSundayOutcome | null;
  /** Trace de `missionSundayCollect`, ou `null`. */
  readonly missionSundayDecision: AppliedDecision | null;
};

/**
 * Tables de l'année sous chaque option d'`annunciationAndJosephAfterEaster`, la seule décision qui change
 * une destination : la ligne T17 (option `do` de `missionSundayCollect`) a pour valeur
 * `../Commune/Propaganda`, qu'aucun fichier du calendrier ni du temporal ne nomme (vérifié sur
 * 2020-2050 à la relecture de P09).
 */
export type DestinationTables = { readonly do: TransferTable; readonly josephFirst: TransferTable };

/** Jour où est dit un office transféré ailleurs, et la trace de la décision qui l'a choisi. */
export type TransferDestination = {
  /** Clé du sanctoral du jour d'arrivée. */
  readonly destination: string;
  /** Trace d'`annunciationAndJosephAfterEaster` si ses options donnent deux jours, sinon `null`. */
  readonly decision: AppliedDecision | null;
};

/** Ligne et trace, après les décisions. */
type ResolvedEntry = { readonly entry: TransferEntry | null; readonly decision: AppliedDecision | null };

function describeEntry(entry: TransferEntry | null): string {
  return entry === null ? 'aucun transfert' : `${entry.key}=${entry.value}`;
}

/**
 * Dimanche des Missions : avant-dernier dimanche d'octobre, du 18 au 24 (CR n. 453 ; `pr` l. 466-478,
 * `world_mission_sunday`).
 * @param date Date.
 */
export function isMissionSunday(date: CivilDate): boolean {
  return date.month === 10 && date.day >= 18 && date.day <= 24 && computeDayOfWeek(date) === 0;
}

function describeMissionSunday(outcome: MissionSundayOutcome): string {
  const replacement = outcome.replacement === null ? 'sanctoral du jour' : outcome.replacement.value;
  return `${replacement} ; oraison de la Propagation : ${outcome.collect}`;
}

/**
 * `missionSundayCollect`, chaque dimanche des Missions. Option `do` : la ligne T17 (le 20 octobre un
 * dimanche) et la mémoire à part ; `sub-unica` : ni l'une ni l'autre, l'oraison jointe sous une seule
 * conclusion (n. 453 ; lot P11). Les options divergent donc chaque dimanche des Missions.
 */
function decideMissionSunday(
  key: string,
  tables: { readonly do: TransferTable; readonly subUnica: TransferTable },
  context: DecisionContext,
) {
  return decideWithTrace(
    'missionSundayCollect',
    {
      do: () => ({ replacement: tables.do.get(key) ?? null, collect: 'commemoration' as const }),
      'sub-unica': () => ({ replacement: tables.subUnica.get(key) ?? null, collect: 'sub-unica' as const }),
    },
    context,
    describeMissionSunday,
  );
}

/** Décisions de ligne qui ne se confirment pas ici : choix d'ordre (ci-dessous), dimanche des Missions. */
const UNCONFIRMED_ENTRY_DECISIONS: ReadonlySet<string | null> = new Set([
  null,
  'annunciationAndJosephAfterEaster',
  'missionSundayCollect',
]);

/**
 * Vrai si les deux options de `annunciationAndJosephAfterEaster` placent ici des lignes différentes :
 * années où l'Annonciation et S. Joseph sont tous deux reportés après Pâques (2035, 2046 en 2020-2050 ;
 * `appliesOn` du registre). Une seule fête reportée : même ligne sous les deux options, rien à décider.
 */
function isMarchFeastOrderInPlay(doEntry?: TransferEntry, josephEntry?: TransferEntry): boolean {
  const isMarchFeast = (entry?: TransferEntry) => entry?.decisionId === 'annunciationAndJosephAfterEaster';
  return (isMarchFeast(doEntry) || isMarchFeast(josephEntry)) && doEntry?.value !== josephEntry?.value;
}

/**
 * Ligne du jour, après les décisions : `annunciationAndJosephAfterEaster` si ses deux options y placent
 * des fêtes différentes ; sinon, la confirmation que la ligne déclare.
 */
function resolveEntry(
  key: string,
  tables: { readonly do: TransferTable; readonly josephFirst: TransferTable },
  context: DecisionContext,
): ResolvedEntry {
  const doEntry = tables.do.get(key);
  const josephEntry = tables.josephFirst.get(key);
  if (isMarchFeastOrderInPlay(doEntry, josephEntry)) {
    const outcomes = { do: () => doEntry ?? null, 'joseph-first': () => josephEntry ?? null };
    const decided = decideWithTrace('annunciationAndJosephAfterEaster', outcomes, context, describeEntry);
    return { entry: decided.value, decision: decided.decision };
  }
  if (doEntry === undefined) return { entry: null, decision: null };
  if (UNCONFIRMED_ENTRY_DECISIONS.has(doEntry.decisionId)) return { entry: doEntry, decision: null };
  const id: TransferConfirmationId = doEntry.decisionId as TransferConfirmationId;
  const confirmed = confirmWithTrace(id, doEntry, context, describeEntry);
  return { entry: confirmed.value, decision: confirmed.decision };
}

/**
 * Fichiers d'une valeur de transfert, comme `occurrence` les compose (`hc` l. 106-115) : « ~ » sépare
 * l'office et ses commémoraisons ; une valeur sans « Tempora » est dans `Sancti/`.
 * @param value Valeur de la table (`03-25`, `Tempora/Nat2-0`, `../Commune/Propaganda`).
 */
export function listTransferFiles(value: string): FileId[] {
  return value
    .split('~')
    .filter((part) => part !== '')
    .map((part) => (/tempora/i.test(part) ? `Tempora/${part.replace('Tempora/', '')}` : `Sancti/${part}`));
}

/** Ce que la ligne donne au temporal et au sanctoral (`hc` l. 157-165, 222-225). */
function splitTransferFiles(entry: TransferEntry | null) {
  const files = entry === null ? [] : listTransferFiles(entry.value);
  const temporalFile = files[0] !== undefined && /tempora/i.test(files[0]) ? files[0] : null;
  const rest = temporalFile === null ? files : files.slice(1);
  const sanctoralFile = rest[0] !== undefined && /Sancti/.test(rest[0]) ? rest[0] : null;
  return { temporalFile, sanctoralFile, commemorations: sanctoralFile === null ? [] : rest.slice(1) };
}

/**
 * Transferts d'un jour : ligne de la table, décisions appliquées. La table pour chaque option est
 * recalculée (quelques dizaines d'opérations).
 * @param date Date acceptée.
 * @param context Réglages et carnet.
 * @throws RangeError si la date n'est pas acceptée.
 */
export function computeDayTransfer(date: CivilDate, context: DecisionContext): DayTransfer {
  const year = describeTransferYear(date.year);
  const key = computeSanctoralKey(date);
  const choices = DIVINUM_OFFICIUM_TRANSFER_CHOICES;
  const tables = {
    do: computeTransferTable(year, choices),
    josephFirst: computeTransferTable(year, { ...choices, annunciationAndJosephAfterEaster: 'joseph-first' }),
    subUnica: computeTransferTable(year, { ...choices, missionSundayCollect: 'sub-unica' }),
  };
  const mission = isMissionSunday(date) ? decideMissionSunday(key, tables, context) : null;
  const resolved: ResolvedEntry =
    mission === null
      ? resolveEntry(key, tables, context)
      : { entry: mission.value.replacement, decision: null };
  return {
    sanctoralKey: key,
    ...resolved,
    ...splitTransferFiles(resolved.entry),
    yearTables: { do: tables.do, josephFirst: tables.josephFirst },
    missionSunday: mission?.value ?? null,
    missionSundayDecision: mission?.decision ?? null,
  };
}

/**
 * Clé du jour où l'office de ce fichier est transféré dans une table, ou `null` (`transfered`, `Dir`
 * l. 233-290, relu le 10 décembre 2026 ; portées : l. 239-272). Les valeurs et le nom sont lus comme
 * motifs, sans casse, comme en Perl ; ils n'ont pas de caractère spécial autre que « . »
 * (`../Commune/Propaganda`). Valeurs ignorées : vides, du temporal (sauf `Epi1-0`), qui commencent par
 * leur clé (fichier du jour même), finies par « v ». Non portés : le parcours du temporal (l. 283-287),
 * qui ne rend jamais rien (`%transfer` du paquet vide ; ADR 0008, section 8.9), et le repli `tbase`
 * (l. 289), vide en 1960 (`Tabulae/data.txt` l. 8). Le jour, sous les réglages :
 * `findDayTransferDestination`.
 * @param file Fichier (`Sancti/03-19`).
 * @param table Table de l'année, pour une option.
 */
export function findTransferDestination(file: FileId, table: TransferTable): string | null {
  const name = file.replace(/Sancti(?:M|Cist|OP)?\//, '');
  if (name === '') return null;
  const folder = /^(.*?\/)/.exec(name)?.[1] ?? '';
  for (const [key, { value }] of table) {
    if (value === '' || /(dirge|Hy)/i.test(key)) continue;
    if (/Tempora/i.test(value) && !/Epi1-0/i.test(value)) continue;
    if (new RegExp(`^${key}`).test(value) || /v\s*$/i.test(value)) continue;
    const isNamed = new RegExp(value, 'i').test(name) && value.startsWith(folder);
    if (isNamed || new RegExp(name, 'i').test(value)) return key;
  }
  return null;
}

function describeDestination(file: FileId) {
  return (key: string | null) => (key === null ? `${file} : pas de transfert` : `${file} dit le ${key}`);
}

/**
 * Jour où est dit l'office de ce fichier, transféré ailleurs, sous les réglages ; ou `null`. Les deux
 * options d'`annunciationAndJosephAfterEaster` déplacent les mêmes fêtes, mais pas au même jour quand
 * l'Annonciation et S. Joseph sont tous deux reportés après Pâques (2035, 2046 : S. Joseph le 3 ou le
 * 2 avril). La décision est consultée là où les deux tables donnent deux jours : les 19 et 25 mars de
 * ces années (`docs/calendrier.md`, « Transferts d'un jour »).
 * @param file Fichier (`Sancti/03-19`).
 * @param transfer Transferts du jour.
 * @param context Réglages et carnet.
 */
export function findDayTransferDestination(
  file: FileId,
  transfer: Pick<DayTransfer, 'yearTables'>,
  context: DecisionContext,
): TransferDestination | null {
  const doKey = findTransferDestination(file, transfer.yearTables.do);
  const josephKey = findTransferDestination(file, transfer.yearTables.josephFirst);
  if (doKey === josephKey) return doKey === null ? null : { destination: doKey, decision: null };
  const outcomes = { do: () => doKey, 'joseph-first': () => josephKey };
  const decided = decideWithTrace(
    'annunciationAndJosephAfterEaster',
    outcomes,
    context,
    describeDestination(file),
  );
  return decided.value === null ? null : { destination: decided.value, decision: decided.decision };
}
