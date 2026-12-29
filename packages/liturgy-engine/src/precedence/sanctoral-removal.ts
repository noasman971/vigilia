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
import { readCivilDate } from '../calendar/office-string.ts';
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

/** Hors du 25 au 31 décembre (`nooctnat`, `hc` l. 2295), d'après le jour où l'on est. */
function isOutsideChristmasOctave(date: CivilDate): boolean {
  return date.month < 12 || date.day < 25;
}

/**
 * Branche qui ôte le saint (l. 364-381), ou `null`. Règles (à vérifier) : c1, CR n. 15, 23, 30, 95, 108,
 * 111a ; c3, CR n. 33 ; c4, CR n. 64 ; c5, CR n. 15, 16, 33, 111b. Vu de la veille, DO garde le mois et le
 * jour de la veille (c3, c4), avec la férie du lendemain (c3, c5).
 */
function findSanctoralRemoval(state: OccurrenceState, input: OccurrenceInput): SanctoralRemovalRule | null {
  const temporal = state.temporal.value;
  const sanctoral = state.sanctoral.value;
  const line = readSideLine(state.sanctoral);
  const isSunday = input.dayOfWeek === 0;
  const today = readCivilDate(input);
  if (temporal >= 6 && sanctoral < 6) return 'occurrence.c1-sanctoral-under-major-temporal';
  if (/vigil/i.test(line) && isSunday && today.month < 12) return 'occurrence.c3-vigil-on-sunday';
  if (/(infra octavam|in octava)/i.test(line) && isOutsideChristmasOctave(today)) {
    return 'occurrence.c4-octave-day-outside-christmas';
  }
  if (isSunday && ((temporal >= 6 && sanctoral < 6) || (temporal >= 5 && sanctoral < 5))) {
    return 'occurrence.c5-sanctoral-on-sunday';
  }
  return null;
}

/**
 * Issue d'un retrait : règle notée, saint ôté ou non, décision consultée. Un saint gardé par une décision
 * est noté sous une règle à part, dont la phrase le dit (le modèle de c5 dit « ôté »).
 */
type RemovalOutcome = {
  readonly ruleId: SanctoralRemovalRule | 'occurrence.c5-holy-name-saint-kept';
  readonly isRemoved: boolean;
  readonly decision: AppliedDecision | null;
};

/**
 * c5 le dimanche du Saint Nom (`Tempora/Nat2-0`) : `holyNameSundayJanuary5Commemoration` (CR n. 17, 111b,
 * 111c, à vérifier). Option `do` : le saint est ôté ; `commemorate` : il reste, pour une mémoire au lot P11.
 */
function decideHolyNameSunday(state: OccurrenceState, input: OccurrenceInput): RemovalOutcome {
  const file = describeSide(state.sanctoral);
  const describe = (isRemoved: boolean) => (isRemoved ? `${file} ôté` : `${file} gardé pour une mémoire`);
  const outcomes = { do: () => true, commemorate: () => false };
  const decided = decideWithTrace('holyNameSundayJanuary5Commemoration', outcomes, input.decisions, describe);
  return {
    ruleId: decided.value ? 'occurrence.c5-sanctoral-on-sunday' : 'occurrence.c5-holy-name-saint-kept',
    isRemoved: decided.value,
    decision: decided.decision,
  };
}

/**
 * Décisions des branches : `vigilsOmitted` pour c3 (confirmation ; CR n. 33, à vérifier) ; pour c5, le
 * dimanche du Saint Nom (`decideHolyNameSunday`).
 */
function decideRemoval(
  ruleId: SanctoralRemovalRule,
  state: OccurrenceState,
  input: OccurrenceInput,
): RemovalOutcome {
  if (ruleId === 'occurrence.c3-vigil-on-sunday') {
    const describe = (value: string) => `${value} ôtée`;
    const file = describeSide(state.sanctoral);
    const confirmed = confirmWithTrace('vigilsOmitted', file, input.decisions, describe);
    return { ruleId, isRemoved: true, decision: confirmed.decision };
  }
  const isHolyName = state.temporal.file === SPECIAL_FILES.holyName.file && state.sanctoral.rank !== null;
  if (ruleId === 'occurrence.c5-sanctoral-on-sunday' && isHolyName) return decideHolyNameSunday(state, input);
  return { ruleId, isRemoved: true, decision: null };
}

/** Résultat des retraits du sanctoral : nouvel état, et branche qui a joué (`null` : aucune). */
export type SanctoralRemoval = { readonly state: OccurrenceState; readonly ruleId: RuleId | null };

/**
 * Retraits du sanctoral (l. 364-387). Le saint ôté laisse un sanctoral vide et aucune commémoraison.
 * Sans saint ni commémoraison, la branche de DO ne change rien : rien n'est noté, et les retraits du
 * temporal, qui exigent un saint de rang 5 ou plus, ne s'appliqueraient pas non plus. Règles : celles
 * de `findSanctoralRemoval`.
 * @param state État de l'occurrence.
 * @param input Contexte de l'occurrence.
 */
export function removeSanctoral(state: OccurrenceState, input: OccurrenceInput): SanctoralRemoval {
  const branch = findSanctoralRemoval(state, input);
  const isNoOp = state.sanctoral.file === null && state.commemorations.length === 0;
  if (branch === null || isNoOp) return { state, ruleId: null };
  const { ruleId, isRemoved, decision } = decideRemoval(branch, state, input);
  recordStep(input.decisions.recorder, ruleId, { file: describeSide(state.sanctoral) }, decision);
  if (!isRemoved) return { state, ruleId };
  return { state: { ...state, sanctoral: EMPTY_SIDE, commemorations: [] }, ruleId };
}
