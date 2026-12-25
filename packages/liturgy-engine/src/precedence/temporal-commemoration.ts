// Liste des mémoires après l'occurrence, d'après horascommon.pl de Divinum Officium (`occurrence`,
// l. 534-550 et 670-778 : `@commemoentries`, `$commemoratio`) (licence MIT, Copyright (c) 2026 Divinum
// Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Mémoires du jour après l'occurrence (lot P11 ; `docs/calendrier.md`, « Commémoraisons (lot P11) ») :
 * le perdant passe en tête de `@commemoentries` selon les seuils de DO, et `$commemoratio` nomme la
 * mémoire retenue. Laudes à l'office, messe sinon ; aux autres heures (lot L6), une mémoire « à Laudes
 * seulement » n'entre pas dans la liste, et DO ne pose alors ni `$commemoratio` ni `$comrank` : ils gardent
 * leur valeur d'avant (`isRetainedSet`). Règles : CR n. 26, 108, 111, 112 (à vérifier).
 */
import type { FileId } from '@vigilia/content-schema';
import { matchesRule } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import { computeCommemorationLimit, isLaudsOrMassMoment, readSetupRank } from './commemoration-limit.ts';
import type { OccurrenceResult } from './occurrence.ts';
import { readSideTitle, type OccurrenceInput, type OccurrenceSide } from './occurrence-state.ts';

/** Mémoires après l'occurrence. */
export type CommemorationEntries = {
  /** `@commemoentries`, dans l'ordre. */
  readonly entries: readonly FileId[];
  /** Mémoire retenue (`$commemoratio`), ou `null`. */
  readonly retained: FileId | null;
  /** Temporal mis en tête sous un saint (mémoire « du temps » de DO), ou `null`. */
  readonly temporal: FileId | null;
  /** Rang de la mémoire retenue (`$comrank`) ; 0 sans mémoire. */
  readonly retainedRank: number;
  /**
   * Faux si DO ne pose pas la mémoire retenue : mémoire « à Laudes seulement », à une autre heure (l. 690-695).
   * Elle garde alors sa valeur d'avant : aucune du matin à None ; à Vêpres, celle qu'a donnée l'office du
   * lendemain, calculé le premier. `retained` vaut alors `null`.
   */
  readonly isRetainedSet: boolean;
};

/** Mémoires sans office retenu. */
const NONE_RETAINED = { retained: null, temporal: null, retainedRank: 0, isRetainedSet: true } as const;

/** Rang de l'Épiphanie commémorée (l. 536, 777). */
const EPIPHANY_RANK = 5.6;

/** Épiphanie commémorée à Laudes (`hc` l. 534-537 et 772-778). */
const EPIPHANY_FILE = 'Sancti/01-06';

/**
 * Vrai si la règle du temporal gagnant admet une mémoire : ni « omit … commemoratio », ni « No commemoratio »
 * (l. 686-687, 724-725).
 * @param temporal Temporal gagnant.
 */
export function isCommemorationAllowedBy(temporal: OccurrenceSide): boolean {
  return (
    !matchesRule(temporal.rule, /omit.*? commemoratio/i) && !matchesRule(temporal.rule, /No commemoratio/i)
  );
}

/**
 * Vrai si le temporal est commémoré sous le saint gagnant (l. 537-540).
 * @param saint Saint gagnant.
 * @param temporal Temporal perdant.
 */
export function isTemporalCommemorated(saint: OccurrenceSide, temporal: OccurrenceSide): boolean {
  const threshold = saint.value >= 5 ? 2.1 : 1.5;
  return (
    saint.value < 7 &&
    !/01-01/.test(saint.file ?? '') &&
    temporal.value >= threshold &&
    !(/Sangu/i.test(readSideTitle(saint)) && /Cor[dp]/i.test(readSideTitle(temporal)))
  );
}

/**
 * Le saint gagne (l. 534-550) : Épiphanie à Laudes le 12 janvier, sinon le temporal en tête, sinon la
 * première mémoire du calendrier retenue.
 */
function listUnderSanctoralWinner(result: OccurrenceResult, input: OccurrenceInput): CommemorationEntries {
  const { sanctoral, temporal, commemorations } = result.state;
  const { recorder } = input.decisions;
  const isLauds = input.domain === 'horas' && isLaudsOrMassMoment(input);
  if (/01-12t/.test(sanctoral.file ?? '') && isLauds) {
    recordStep(recorder, 'commemorations.epiphany-at-lauds', { file: EPIPHANY_FILE });
    const entries = [EPIPHANY_FILE, ...commemorations];
    return { ...NONE_RETAINED, entries, retained: EPIPHANY_FILE, retainedRank: EPIPHANY_RANK };
  }
  const { file } = temporal;
  if (file !== null && isTemporalCommemorated(sanctoral, temporal)) {
    recordStep(recorder, 'occurrence.temporal-commemoration', { file });
    const entries = [file, ...commemorations];
    return { entries, retained: file, temporal: file, retainedRank: temporal.value, isRetainedSet: true };
  }
  return retainFirst(commemorations, input);
}

/** Première mémoire du calendrier retenue, s'il y en a une (l. 552-600, 722-752). */
function retainFirst(commemorations: readonly FileId[], input: OccurrenceInput): CommemorationEntries {
  const [first] = commemorations;
  if (first === undefined) return { ...NONE_RETAINED, entries: commemorations };
  const retainedRank = readSetupRank(first, input).rank;
  return { ...NONE_RETAINED, entries: commemorations, retained: first, retainedRank };
}

/**
 * Le temporal gagne (l. 670-770) : `climit1960` du saint (l. 670, 684-695), sinon de la première
 * mémoire du calendrier (l. 723-752 ; liste vidée si elle est omise). Aux premières Vêpres d'un office de Ire
 * classe, toute mémoire de ce jour tombe d'abord (l. 664-668).
 */
function listUnderTemporalWinner(result: OccurrenceResult, input: OccurrenceInput): CommemorationEntries {
  const { sanctoral, temporal, commemorations } = result.state;
  const { recorder } = input.decisions;
  if (input.moment?.kind === 'eve' && temporal.value >= 6) return { ...NONE_RETAINED, entries: [] };
  const isAllowed = isCommemorationAllowedBy(temporal);
  const saintLimit = computeCommemorationLimit(sanctoral.file, temporal.file, input);
  if (sanctoral.value !== 0 && saintLimit !== 0 && isAllowed && sanctoral.file !== null) {
    if (saintLimit === 2 && !isLaudsOrMassMoment(input)) {
      return { ...NONE_RETAINED, entries: commemorations, isRetainedSet: false };
    }
    const entries = [sanctoral.file, ...commemorations];
    return { ...NONE_RETAINED, entries, retained: sanctoral.file, retainedRank: sanctoral.value };
  }
  if (sanctoral.value !== 0 && sanctoral.file !== null && saintLimit === 0 && isAllowed) {
    recordStep(recorder, 'commemorations.climit1960', { file: sanctoral.file });
  }
  const first = commemorations[0];
  if (first === undefined || !isAllowed) return { ...NONE_RETAINED, entries: commemorations };
  if (computeCommemorationLimit(first, temporal.file, input) !== 0) return retainFirst(commemorations, input);
  recordStep(recorder, 'commemorations.climit1960', { file: first });
  return { ...NONE_RETAINED, entries: [] };
}

/**
 * Dimanche dans l'octave de l'Épiphanie (`Epi1-0a`) : Épiphanie à Laudes, et aux secondes Vêpres sauf le 12
 * janvier (l. 772-778).
 */
function hasEpiphanyMemory(result: OccurrenceResult, input: OccurrenceInput): boolean {
  if (!/Epi1-0a/.test(result.winning.file ?? '') || input.domain !== 'horas') return false;
  return isLaudsOrMassMoment(input) || (input.moment?.kind === 'second-vespers' && input.date.day !== 12);
}

/** Épiphanie en tête des mémoires (`hasEpiphanyMemory`). */
function addEpiphany(
  listed: CommemorationEntries,
  result: OccurrenceResult,
  input: OccurrenceInput,
): CommemorationEntries {
  if (!hasEpiphanyMemory(result, input)) return listed;
  const ruleId = isLaudsOrMassMoment(input)
    ? 'commemorations.epiphany-at-lauds'
    : 'concurrence.epiphany-at-second-vespers';
  recordStep(input.decisions.recorder, ruleId, { file: EPIPHANY_FILE });
  const retained = { retained: EPIPHANY_FILE, retainedRank: EPIPHANY_RANK, isRetainedSet: true };
  return { ...listed, entries: [EPIPHANY_FILE, ...listed.entries], ...retained };
}

/**
 * Mémoires du jour après l'occurrence, avant les retraits de la préséance.
 * @param result Occurrence.
 * @param input Contexte de l'occurrence.
 */
export function computeCommemorationEntries(
  result: OccurrenceResult,
  input: OccurrenceInput,
): CommemorationEntries {
  if (result.winner.origin === 'sanctoral') return listUnderSanctoralWinner(result, input);
  return addEpiphany(listUnderTemporalWinner(result, input), result, input);
}
