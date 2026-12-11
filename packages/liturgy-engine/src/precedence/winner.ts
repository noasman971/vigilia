// Gagnant de l'occurrence, d'après horascommon.pl de Divinum Officium (`occurrence`, l. 476-514)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Gagnant de l'occurrence (lot P10 ; `docs/calendrier.md`, « Occurrence ») : le premier cas vrai donne
 * le temporal ou le sanctoral. À égalité de nombres, le temporal gagne (comparaison stricte, l. 484).
 */
import { confirmWithTrace, decideWithTrace } from '../calendar/calendar-decisions.ts';
import type { RuleId } from '../explanation/rule-catalogue.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import type { LordsFeastMark } from './lords-feast.ts';
import { SATURDAY_OFFICE_TITLE } from './saturday-of-our-lady.ts';
import {
  describeSide,
  readSideTitle,
  type OccurrenceInput,
  type OccurrenceSide,
  type OccurrenceState,
} from './occurrence-state.ts';

/** Origine du gagnant. */
export type WinnerOrigin = 'temporal' | 'sanctoral';

/** Gagnant, règle qui l'a donné, décision consultée. */
export type OccurrenceWinner = {
  readonly origin: WinnerOrigin;
  readonly ruleId: RuleId;
  readonly decision: AppliedDecision | null;
};

type ReadLordsFeast = (side: OccurrenceSide) => LordsFeastMark;

const winnerOf = (origin: WinnerOrigin, ruleId: RuleId, decision: AppliedDecision | null = null) => ({
  origin,
  ruleId,
  decision,
});

/**
 * Dimanche (l. 486-498) : fête de Ire classe ou du Seigneur, Immaculée Conception, sinon le dimanche.
 * Règles : CR n. 15, 16a, 17, 91 (à vérifier).
 */
function selectSundayWinner(
  state: OccurrenceState,
  input: OccurrenceInput,
  readLordsFeast: ReadLordsFeast,
): OccurrenceWinner {
  const { temporal, sanctoral } = state;
  if (temporal.value <= 5 && sanctoral.value >= 6)
    return winnerOf('sanctoral', 'occurrence.sunday-yields-to-feast');
  if (temporal.value <= 5 && sanctoral.value >= 5) {
    const mark = readLordsFeast(sanctoral);
    if (mark.value) return winnerOf('sanctoral', 'occurrence.sunday-yields-to-feast', mark.decision);
  }
  if (/Conceptione Immaculata/.test(readSideTitle(sanctoral))) {
    const describe = (origin: WinnerOrigin) => `${describeSide(sanctoral)} (${origin})`;
    const decided = confirmWithTrace('immaculateOnAdventSunday', 'sanctoral', input.decisions, describe);
    return winnerOf(decided.value, 'occurrence.immaculate-on-advent-sunday', decided.decision);
  }
  return winnerOf('temporal', 'occurrence.temporal-not-outranked');
}

/**
 * Messe : vigile de l'Ascension (`Pasc5-3`, rang 5 dans `missa`) à égalité avec une fête de IIe classe
 * (inversion latente n° 7, `ascensionVigilMassRank`). Option `do` : le temporal ; `feast` : la fête.
 * Règles : CR n. 91 (à vérifier).
 */
function selectAscensionVigilTie(state: OccurrenceState, input: OccurrenceInput): OccurrenceWinner | null {
  const { temporal, sanctoral } = state;
  const isTie = sanctoral.value === temporal.value && sanctoral.value >= 5 && sanctoral.value < 6;
  if (input.domain !== 'missa' || !/Pasc5-3/.test(temporal.file ?? '') || !isTie) return null;
  const describe = (origin: WinnerOrigin) =>
    `${origin === 'temporal' ? describeSide(temporal) : describeSide(sanctoral)}`;
  const outcomes = { do: (): WinnerOrigin => 'temporal', feast: (): WinnerOrigin => 'sanctoral' };
  const decided = decideWithTrace('ascensionVigilMassRank', outcomes, input.decisions, describe);
  return winnerOf(decided.value, 'occurrence.ascension-vigil-mass-tie', decided.decision);
}

/**
 * Messe : vigile de S. André ou de S. Thomas en Avent, hors Quatre-Temps (l. 508-511). Propre à DO :
 * aucun numéro du Code.
 */
function isAdventVigilMass(state: OccurrenceState, input: OccurrenceInput): boolean {
  const title = readSideTitle(state.temporal);
  return (
    input.domain === 'missa' &&
    state.sanctoral.rank?.oldRank === 'Vigilia' &&
    /Advent/.test(title) &&
    !/Quatt?uor/.test(title)
  );
}

/**
 * Gagnant de l'occurrence (l. 476-514). Règles : CR n. 78, 91 ; VAR n. 4-5 (à vérifier).
 * @param state État de l'occurrence.
 * @param input Contexte de l'occurrence.
 * @param readLordsFeast Marque de fête du Seigneur (lue une fois par jour).
 */
export function selectOccurrenceWinner(
  state: OccurrenceState,
  input: OccurrenceInput,
  readLordsFeast: ReadLordsFeast,
): OccurrenceWinner {
  const { temporal, sanctoral } = state;
  const temporalTitle = readSideTitle(temporal);
  if (sanctoral.value <= 1.1 || new RegExp(SATURDAY_OFFICE_TITLE, 'i').test(temporalTitle)) {
    return winnerOf('temporal', 'occurrence.temporal-by-default');
  }
  if (sanctoral.value > temporal.value) return winnerOf('sanctoral', 'occurrence.saint-above-temporal');
  if (/Dominica/i.test(temporalTitle) && !/Nat1/i.test(input.week)) {
    return selectSundayWinner(state, input, readLordsFeast);
  }
  if (isAdventVigilMass(state, input)) return winnerOf('sanctoral', 'occurrence.advent-vigil-mass');
  return selectAscensionVigilTie(state, input) ?? winnerOf('temporal', 'occurrence.temporal-not-outranked');
}
