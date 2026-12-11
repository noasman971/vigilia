// Retraits du temporal, d'après horascommon.pl de Divinum Officium (`occurrence`, l. 388-405)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Retraits du temporal (lot P10 ; `docs/calendrier.md`, « Occurrence »), rubriques de 1960. Ils ne sont
 * examinés que si aucun retrait du sanctoral n'a joué (`elsif` de DO). Le temporal ôté laisse un
 * temporal vide : il ne sera pas commémoré (lot P11).
 */
import { recordStep } from '../explanation/explanation-step.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import type { LordsFeastMark } from './lords-feast.ts';
import {
  describeSide,
  EMPTY_SIDE,
  readSideTitle,
  type OccurrenceInput,
  type OccurrenceSide,
  type OccurrenceState,
} from './occurrence-state.ts';

/** Rangs du temporal que b1 n'ôte pas : féries de l'Avent, du Carême, Quatre-Temps et 17-23 décembre. */
const B1_KEPT_TEMPORAL_RANKS: ReadonlySet<number> = new Set([2.1, 3.9, 4.9]);

/**
 * b1 (l. 391-395) : saint de rang 6 ou plus, temporal de rang inférieur, sauf féries gardées et dimanche.
 * Règles : CR n. 26, 108, 111a (à vérifier).
 */
function isTemporalUnderMajorFeast(state: OccurrenceState): boolean {
  const temporal = state.temporal.value;
  return (
    state.sanctoral.value >= 6 &&
    temporal < 6 &&
    !(B1_KEPT_TEMPORAL_RANKS.has(temporal) || /Dominica/i.test(readSideTitle(state.temporal)))
  );
}

/**
 * b2 (l. 396-400) : dimanche de rang 5 ou moins sous une fête du Seigneur de rang 5 ou plus. Règles :
 * CR n. 16a, 17, 112b ; TAB, note 1 (à vérifier).
 */
function decideSundayUnderLordsFeast(
  state: OccurrenceState,
  input: OccurrenceInput,
  readLordsFeast: (side: OccurrenceSide) => LordsFeastMark,
): LordsFeastMark {
  const isCandidate =
    /Dominica/i.test(readSideTitle(state.temporal)) &&
    !/Nat1/i.test(input.week) &&
    state.temporal.value <= 5 &&
    state.sanctoral.value >= 5;
  return isCandidate ? readLordsFeast(state.sanctoral) : { value: false, decision: null };
}

/**
 * Retraits du temporal (l. 388-405). Règles : celles de b1 et de b2.
 * @param state État de l'occurrence.
 * @param input Contexte de l'occurrence.
 * @param readLordsFeast Marque de fête du Seigneur (lue une fois par jour).
 */
export function removeTemporal(
  state: OccurrenceState,
  input: OccurrenceInput,
  readLordsFeast: (side: OccurrenceSide) => LordsFeastMark,
): OccurrenceState {
  const parameters = { file: describeSide(state.temporal), sanctoral: describeSide(state.sanctoral) };
  if (isTemporalUnderMajorFeast(state)) {
    recordStep(input.decisions.recorder, 'occurrence.b1-temporal-under-major-feast', parameters);
    return { ...state, temporal: EMPTY_SIDE };
  }
  const mark = decideSundayUnderLordsFeast(state, input, readLordsFeast);
  if (!mark.value) {
    recordConsultedMark(input, mark.decision, parameters);
    return state;
  }
  recordStep(input.decisions.recorder, 'occurrence.b2-sunday-under-lords-feast', parameters, mark.decision);
  return { ...state, temporal: EMPTY_SIDE };
}

/**
 * Marque consultée sans retrait (option qui dit « autre fête ») : le dimanche est gardé, noté sous une
 * règle à part (le modèle de b2 dit « ôté »). `lordsFeastsList` (CR n. 16a, 17, 112b, à vérifier).
 */
function recordConsultedMark(
  input: OccurrenceInput,
  decision: AppliedDecision | null,
  parameters: Readonly<Record<string, string>>,
): void {
  if (decision === null) return;
  recordStep(input.decisions.recorder, 'occurrence.b2-sunday-kept', parameters, decision);
}
