// Liste des mémoires après l'occurrence, d'après horascommon.pl de Divinum Officium (`occurrence`,
// l. 534-550 et 670-778 : `@commemoentries`, `$commemoratio`) (licence MIT, Copyright (c) 2026 Divinum
// Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Mémoires du jour après l'occurrence (lot P11 ; `docs/calendrier.md`, « Commémoraisons (lot P11) ») :
 * le perdant passe en tête de `@commemoentries` selon les seuils de DO, et `$commemoratio` nomme la
 * mémoire retenue. Jour même : Laudes à l'office, messe sinon. Règles : CR n. 26, 108, 111, 112 (à
 * vérifier).
 */
import type { FileId } from '@vigilia/content-schema';
import { matchesRule } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import { computeCommemorationLimit } from './commemoration-limit.ts';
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
};

/** Épiphanie commémorée à Laudes (`hc` l. 534-537 et 772-778). */
const EPIPHANY_FILE = 'Sancti/01-06';

/** Règle du temporal qui retient toute mémoire (l. 686-687, 724-725). */
function isCommemorationAllowedBy(temporal: OccurrenceSide): boolean {
  return (
    !matchesRule(temporal.rule, /omit.*? commemoratio/i) && !matchesRule(temporal.rule, /No commemoratio/i)
  );
}

/** Le temporal est-il commémoré sous le saint gagnant (l. 537-540) ? */
function isTemporalCommemorated(saint: OccurrenceSide, temporal: OccurrenceSide): boolean {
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
  if (/01-12t/.test(sanctoral.file ?? '') && input.domain === 'horas') {
    recordStep(recorder, 'commemorations.epiphany-at-lauds', { file: EPIPHANY_FILE });
    return { entries: [EPIPHANY_FILE, ...commemorations], retained: EPIPHANY_FILE, temporal: null };
  }
  if (temporal.file !== null && isTemporalCommemorated(sanctoral, temporal)) {
    recordStep(recorder, 'occurrence.temporal-commemoration', { file: temporal.file });
    return { entries: [temporal.file, ...commemorations], retained: temporal.file, temporal: temporal.file };
  }
  return { entries: commemorations, retained: commemorations[0] ?? null, temporal: null };
}

/**
 * Le temporal gagne (l. 670-770) : `climit1960` du saint (l. 670, 684-695), sinon de la première
 * mémoire du calendrier (l. 723-752 ; liste vidée si elle est omise).
 */
function listUnderTemporalWinner(result: OccurrenceResult, input: OccurrenceInput): CommemorationEntries {
  const { sanctoral, temporal, commemorations } = result.state;
  const { recorder } = input.decisions;
  const isAllowed = isCommemorationAllowedBy(temporal);
  const saintLimit = computeCommemorationLimit(sanctoral.file, temporal.file, input);
  if (sanctoral.value !== 0 && saintLimit !== 0 && isAllowed && sanctoral.file !== null) {
    return { entries: [sanctoral.file, ...commemorations], retained: sanctoral.file, temporal: null };
  }
  if (sanctoral.value !== 0 && sanctoral.file !== null && saintLimit === 0 && isAllowed) {
    recordStep(recorder, 'commemorations.climit1960', { file: sanctoral.file });
  }
  const first = commemorations[0];
  if (first === undefined || !isAllowed) return { entries: commemorations, retained: null, temporal: null };
  if (computeCommemorationLimit(first, temporal.file, input) !== 0) {
    return { entries: commemorations, retained: first, temporal: null };
  }
  recordStep(recorder, 'commemorations.climit1960', { file: first });
  return { entries: [], retained: null, temporal: null };
}

/** Dimanche dans l'octave de l'Épiphanie (`Epi1-0a`) : Épiphanie à Laudes (l. 772-778). */
function addEpiphanyAtLauds(
  listed: CommemorationEntries,
  result: OccurrenceResult,
  input: OccurrenceInput,
): CommemorationEntries {
  if (!/Epi1-0a/.test(result.winning.file ?? '') || input.domain !== 'horas') return listed;
  recordStep(input.decisions.recorder, 'commemorations.epiphany-at-lauds', { file: EPIPHANY_FILE });
  return { ...listed, entries: [EPIPHANY_FILE, ...listed.entries], retained: EPIPHANY_FILE };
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
  return addEpiphanyAtLauds(listUnderTemporalWinner(result, input), result, input);
}
