// Retraits du sanctoral, d'après horascommon.pl de Divinum Officium (`occurrence`, l. 364-387)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Retraits du sanctoral (lot P10 ; `docs/calendrier.md`, « Occurrence »), rubriques de 1960 : le premier
 * cas vrai ôte le saint, son fichier et ses commémoraisons. c2 (règle d'avant 1960) n'est pas portée :
 * en 1960, sa seule moitié possible (T ≥ 6, S < 2.1) est couverte par c1.
 */
import { SPECIAL_FILES } from '../calendar/special-files.ts';
import { confirmWithTrace, decideWithTrace } from '../calendar/calendar-decisions.ts';
import type { CivilDate } from '../dates/civil-date.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { RuleId } from '../explanation/rule-catalogue.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import {
  describeSide,
  EMPTY_SIDE,
  readSideLine,
  type OccurrenceInput,
  type OccurrenceState,
} from './occurrence-state.ts';

/** Branches des retraits du sanctoral. */
type SanctoralRemovalRule =
  | 'occurrence.c1-sanctoral-under-major-temporal'
  | 'occurrence.c3-vigil-on-sunday'
  | 'occurrence.c4-octave-day-outside-christmas'
  | 'occurrence.c5-sanctoral-on-sunday';

/** Hors du 25 au 31 décembre (`nooctnat`, `hc` l. 2295). */
function isOutsideChristmasOctave(date: CivilDate): boolean {
  return date.month < 12 || date.day < 25;
}

/** Branche qui ôte le saint (l. 364-381), ou `null`. */
function findSanctoralRemoval(state: OccurrenceState, input: OccurrenceInput): SanctoralRemovalRule | null {
  const temporal = state.temporal.value;
  const sanctoral = state.sanctoral.value;
  const line = readSideLine(state.sanctoral);
  const isSunday = input.dayOfWeek === 0;
  if (temporal >= 6 && sanctoral < 6) return 'occurrence.c1-sanctoral-under-major-temporal';
  if (/vigil/i.test(line) && isSunday && input.date.month < 12) return 'occurrence.c3-vigil-on-sunday';
  if (/(infra octavam|in octava)/i.test(line) && isOutsideChristmasOctave(input.date)) {
    return 'occurrence.c4-octave-day-outside-christmas';
  }
  if (isSunday && ((temporal >= 6 && sanctoral < 6) || (temporal >= 5 && sanctoral < 5))) {
    return 'occurrence.c5-sanctoral-on-sunday';
  }
  return null;
}

/** Issue d'un retrait : le saint est-il ôté, et la décision consultée. */
type RemovalOutcome = { readonly isRemoved: boolean; readonly decision: AppliedDecision | null };

/**
 * Décisions des branches : `vigilsOmitted` pour c3 (confirmation) ; pour c5, le dimanche du Saint Nom
 * (`Tempora/Nat2-0`), `holyNameSundayJanuary5Commemoration` (option `commemorate` : le saint reste,
 * pour une mémoire au lot P11).
 */
function decideRemoval(
  ruleId: SanctoralRemovalRule,
  state: OccurrenceState,
  input: OccurrenceInput,
): RemovalOutcome {
  const file = describeSide(state.sanctoral);
  if (ruleId === 'occurrence.c3-vigil-on-sunday') {
    const describe = (value: string) => `${value} ôtée`;
    return {
      isRemoved: true,
      decision: confirmWithTrace('vigilsOmitted', file, input.decisions, describe).decision,
    };
  }
  const isHolyName = state.temporal.file === SPECIAL_FILES.holyName.file && state.sanctoral.rank !== null;
  if (ruleId !== 'occurrence.c5-sanctoral-on-sunday' || !isHolyName)
    return { isRemoved: true, decision: null };
  const describe = (isRemoved: boolean) => (isRemoved ? `${file} ôté` : `${file} gardé pour une mémoire`);
  const outcomes = { do: () => true, commemorate: () => false };
  const decided = decideWithTrace('holyNameSundayJanuary5Commemoration', outcomes, input.decisions, describe);
  return { isRemoved: decided.value, decision: decided.decision };
}

/** Résultat des retraits du sanctoral : nouvel état, et branche qui a joué (`null` : aucune). */
export type SanctoralRemoval = { readonly state: OccurrenceState; readonly ruleId: RuleId | null };

/**
 * Retraits du sanctoral (l. 364-387). Le saint ôté laisse un sanctoral vide et aucune commémoraison.
 * Sans saint ni commémoraison, la branche de DO ne change rien : rien n'est noté, et les retraits du
 * temporal, qui exigent un saint de rang 5 ou plus, ne s'appliqueraient pas non plus.
 * @param state État de l'occurrence.
 * @param input Contexte de l'occurrence.
 */
export function removeSanctoral(state: OccurrenceState, input: OccurrenceInput): SanctoralRemoval {
  const ruleId = findSanctoralRemoval(state, input);
  const isNoOp = state.sanctoral.file === null && state.commemorations.length === 0;
  if (ruleId === null || isNoOp) return { state, ruleId: null };
  const outcome = decideRemoval(ruleId, state, input);
  const parameters = { file: describeSide(state.sanctoral), isRemoved: outcome.isRemoved };
  recordStep(input.decisions.recorder, ruleId, parameters, outcome.decision);
  if (!outcome.isRemoved) return { state, ruleId };
  return { state: { ...state, sanctoral: EMPTY_SIDE, commemorations: [] }, ruleId };
}
