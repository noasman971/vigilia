// Candidat du sanctoral, d'après horascommon.pl de Divinum Officium (`occurrence`, l. 201-267) (licence
// MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Candidat du sanctoral d'un jour (ADR 0008, section 5.3 ; `docs/calendrier.md`, « Sanctoral »). Lignes
 * relues le 10 décembre 2026 : entrées du calendrier (l. 205-220), ligne de transfert (l. 222-227),
 * office transféré ailleurs (l. 228-231), garde de S. Matthias en année bissextile (l. 233-237),
 * lecture (l. 239-251), octaves ôtées en Carême (l. 253-267).
 *
 * Non porté : transferts permanents (`$permTransfer`) ; fête mobile du propre placée par le temporal
 * (l. 269-291 : aucune cible de `Generale.txt` n'est du sanctoral en 1960). Les restrictions du soir
 * (l. 294-362) sont au lot L6 (`precedence/evening-restrictions.ts`), les retraits de l'occurrence
 * (l. 364-405) au lot P10.
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import { isLeapYear, type CivilDate } from '../dates/civil-date.ts';
import { computeSanctoralKey } from '../dates/sanctoral-day.ts';
import { isLatinFile } from '../data/domain-fallback.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import { confirmWithTrace } from './calendar-decisions.ts';
import { findDayTransferDestination, type DayTransfer, type TransferDestination } from './day-transfers.ts';
import { REMOVAL_TRANSFER_VALUES } from './special-files.ts';
import {
  readCivilDate,
  readOfficeHeaders,
  type OfficeHeaders,
  type OfficeStringInput,
} from './office-string.ts';
import type { TemporalCandidate } from './temporal.ts';

/** Candidat du sanctoral. */
export type SanctoralCandidate = {
  /** Clé du sanctoral (`get_sday`). */
  readonly sanctoralKey: string;
  /** Trace de `leapYearFeasts` du 24 au 29 février d'une année bissextile, sinon `null`. */
  readonly keyDecision: AppliedDecision | null;
  /** Fichiers du calendrier du jour, dans l'ordre (`Kalendaria`). */
  readonly calendarFiles: readonly FileId[];
  /** Fichier retenu (`$sfile`), ou `null`. */
  readonly file: FileId | null;
  /** Commémoraisons qui suivent (`@commemoentries`). */
  readonly commemorations: readonly FileId[];
  /** Vrai si `file` et `commemorations` viennent de la ligne de transfert du jour. */
  readonly isFromTransfer: boolean;
  /** Trace de `transferArrivalDayCommemorations` si une fête transférée efface le calendrier du jour. */
  readonly arrivalDecision: AppliedDecision | null;
  /**
   * Fichier du calendrier transféré ailleurs (`$transfered`), sa clé d'arrivée et la trace
   * d'`annunciationAndJosephAfterEaster` si elle l'a choisie ; ou `null`.
   */
  readonly transferredAway: ({ readonly file: FileId } & TransferDestination) | null;
  /** Vrai si la garde de S. Matthias (année bissextile, 22 et 23 février) a changé le fichier. */
  readonly isLeapYearGuardApplied: boolean;
  /** Fichier d'une octave ôtée en Carême (l. 253-267), ou `null`. */
  readonly lentOctaveRemoved: FileId | null;
  /** En-têtes (`setupstring`) ; `null` si aucun fichier latin n'est retenu (`$srank` vide). */
  readonly office: OfficeHeaders | null;
};

/** Règles de transfert dont la valeur est une fête transférée qui arrive ce jour-là (T11 à T16). */
const TRANSFERRED_FEAST_RULES: ReadonlySet<string> = new Set([
  'transfer.t11-annunciation-impeded',
  'transfer.t12-joseph-impeded',
  'transfer.t13-joseph-worker-impeded',
  'transfer.t14-john-baptist-impeded',
  'transfer.t15-peter-paul-impeded',
  'transfer.t16-precious-blood-impeded',
]);

function listCalendarFiles(data: CalendarData, key: string): FileId[] {
  const entries = [...(data.fixedEntries.get(key) ?? [])].sort(
    (left, right) => left.position - right.position,
  );
  return entries.map((entry) => entry.file);
}

/** Clé du sanctoral, et `leapYearFeasts` quand elle n'est pas la date (24 au 29 février bissextiles). */
function computeKey(date: CivilDate, input: OfficeStringInput) {
  const key = computeSanctoralKey(date);
  const civil = `${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
  if (key === civil) return { key, decision: null };
  const describe = (value: string) => `clé ${value} (S. Matthias le 25 février)`;
  const decided = confirmWithTrace('leapYearFeasts', key, input.decisions, describe);
  return { key: decided.value, decision: decided.decision };
}

type SanctoralChoice = Pick<
  SanctoralCandidate,
  'file' | 'commemorations' | 'isFromTransfer' | 'arrivalDecision' | 'transferredAway'
>;

/**
 * Ligne de transfert ou calendrier (l. 220-231). Une fête transférée qui arrive efface le calendrier
 * du jour : `transferArrivalDayCommemorations` (CR n. 108, 111a).
 */
function chooseSanctoral(
  calendar: readonly FileId[],
  transfer: DayTransfer,
  input: OfficeStringInput,
): SanctoralChoice {
  const none = { isFromTransfer: false, arrivalDecision: null, transferredAway: null };
  if (transfer.sanctoralFile !== null) {
    const entry = transfer.entry;
    const isFeast = entry !== null && TRANSFERRED_FEAST_RULES.has(entry.ruleId);
    const isArrival =
      calendar.length > 0 && isFeast && !(REMOVAL_TRANSFER_VALUES as readonly string[]).includes(entry.value);
    const describe = (files: readonly FileId[]) => `effacées : ${files.join(', ')}`;
    const arrival = isArrival
      ? confirmWithTrace('transferArrivalDayCommemorations', calendar, input.decisions, describe).decision
      : null;
    const chosen = { file: transfer.sanctoralFile, commemorations: transfer.commemorations };
    return { ...none, ...chosen, isFromTransfer: true, arrivalDecision: arrival };
  }
  const [first = null, ...rest] = calendar;
  const away = first === null ? null : findDayTransferDestination(first, transfer, input.decisions);
  if (first !== null && away !== null) {
    return { ...none, file: null, commemorations: rest, transferredAway: { file: first, ...away } };
  }
  return { ...none, file: first, commemorations: rest };
}

/**
 * Garde de S. Matthias (l. 233-237) : les 22 et 23 février bissextiles, `02-23o` ôté, `02-23` → `02-23r`. DO
 * regarde le jour où l'on est : vu de la veille, le lendemain des 22 et 23 février.
 */
function applyLeapYearGuard(choice: SanctoralChoice, date: CivilDate) {
  if (date.month !== 2 || (date.day !== 22 && date.day !== 23) || !isLeapYear(date.year)) {
    return { file: choice.file, commemorations: choice.commemorations, isApplied: false };
  }
  const { file } = choice;
  const guarded = file === null || /02-23o/.test(file) ? null : /02-23/.test(file) ? 'Sancti/02-23r' : file;
  const commemorations = choice.commemorations.filter((item) => !/02-23o/.test(item));
  const isApplied = guarded !== file || commemorations.length !== choice.commemorations.length;
  return { file: guarded, commemorations, isApplied };
}

/** Lecture (l. 239-251) : le fichier s'il existe en latin. */
function readSaint(file: FileId | null, input: OfficeStringInput): OfficeHeaders | null {
  if (file === null || !isLatinFile(input.data, input.domain, file)) return null;
  return readOfficeHeaders(input.data, input.domain, file, input.conditions);
}

/** Octaves ôtées en Carême (l. 253-267) : titre « in … octava » et temporal de Carême (n. 74). */
function removeLentOctave(
  read: {
    readonly file: FileId | null;
    readonly commemorations: readonly FileId[];
    readonly office: OfficeHeaders | null;
  },
  temporal: TemporalCandidate,
  input: OfficeStringInput,
) {
  const isLent = temporal.office !== null && /Quad\d|Quadp3-[3-6]/.test(temporal.office.file);
  if (!isLent || !/in.*octava/i.test(read.office?.rank?.title ?? '')) return { ...read, removed: null };
  const [next = null, ...rest] = read.commemorations;
  return { file: next, commemorations: rest, office: readSaint(next, input), removed: read.file };
}

/**
 * Candidat du sanctoral d'un jour, dans un domaine.
 * @param transfer Transferts du jour.
 * @param temporal Candidat du temporal (pour la règle du Carême).
 * @param input Instantané, domaine, jour, conditions, décisions.
 */
export function computeSanctoralCandidate(
  transfer: DayTransfer,
  temporal: TemporalCandidate,
  input: OfficeStringInput,
): SanctoralCandidate {
  const { key, decision } = computeKey(input.date, input);
  const calendarFiles = listCalendarFiles(input.data, key);
  const choice = chooseSanctoral(calendarFiles, transfer, input);
  const guarded = applyLeapYearGuard(choice, readCivilDate(input));
  const office = readSaint(guarded.file, input);
  const lent = removeLentOctave({ ...guarded, office }, temporal, input);
  return {
    sanctoralKey: key,
    keyDecision: decision,
    calendarFiles,
    ...choice,
    file: lent.file,
    commemorations: lent.commemorations,
    isLeapYearGuardApplied: guarded.isApplied,
    lentOctaveRemoved: lent.removed,
    office: lent.office,
  };
}
