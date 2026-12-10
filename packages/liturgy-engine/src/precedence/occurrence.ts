// Occurrence d'un jour, d'après horascommon.pl de Divinum Officium (`occurrence`, l. 239 et 364-514)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Occurrence d'un jour, dans un domaine (lot P10 ; ADR 0008, sections 3.4 et 5.4 ; `docs/calendrier.md`,
 * « Occurrence »). Part des candidats du calendrier (lot P09) ; ordre de DO : retraits du sanctoral, sinon
 * du temporal ; office de la Vierge le samedi ; dimanche dans l'octave de Noël ou abaissement en Avent et
 * en Carême ; jour dans l'octave de l'Épiphanie ; gagnant. Chaque domaine garde ses rangs (décision
 * `massPrecedenceRanks`, lot P12).
 */
import type { CalendarCandidates } from '../calendar/calendar-candidates.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import { lowerAdventLentFeast, lowerEpiphanyOctaveDay } from './advent-lent-lowering.ts';
import { isChristmasOctaveSundayBranch, replaceChristmasOctaveSanctoral } from './christmas-octave-sunday.ts';
import { createLordsFeastReader } from './lords-feast.ts';
import {
  createOccurrenceSide,
  describeSide,
  EMPTY_SIDE,
  type OccurrenceInput,
  type OccurrenceSide,
  type OccurrenceState,
} from './occurrence-state.ts';
import { applySaturdayOfOurLady } from './saturday-of-our-lady.ts';
import { removeSanctoral } from './sanctoral-removal.ts';
import { removeTemporal } from './temporal-removal.ts';
import { selectOccurrenceWinner, type OccurrenceWinner } from './winner.ts';

/** Résultat de l'occurrence. */
export type OccurrenceResult = {
  /** État avant le gagnant (après retraits, samedi, Noël, abaissements). */
  readonly state: OccurrenceState;
  readonly winner: OccurrenceWinner;
  /** Candidat gagnant (`$winner`, `$rank`). */
  readonly winning: OccurrenceSide;
  /** Candidat perdant, ou vide. */
  readonly losing: OccurrenceSide;
};

/** État de départ : candidats du calendrier (`$tname`, `$sname`, `@commemoentries`). */
function createInitialState(candidates: CalendarCandidates): OccurrenceState {
  const { temporal, sanctoral } = candidates;
  return {
    temporal: createOccurrenceSide(temporal.file, temporal.office),
    sanctoral: createOccurrenceSide(sanctoral.file, sanctoral.office),
    commemorations: sanctoral.commemorations,
  };
}

/**
 * Garde des retraits (l. 239) : ils ne sont examinés que si le sanctoral a un fichier latin, ou si
 * aucune ligne de transfert ne place un fichier du temporal ce jour-là. Sinon, le sanctoral est vide et
 * les commémoraisons restent.
 */
function applyRemovals(
  state: OccurrenceState,
  candidates: CalendarCandidates,
  input: OccurrenceInput,
  readLordsFeast: ReturnType<typeof createLordsFeastReader>,
): OccurrenceState {
  const isBlockEntered = candidates.sanctoral.office !== null || candidates.transfer.temporalFile === null;
  if (!isBlockEntered) return { ...state, sanctoral: EMPTY_SIDE };
  const removal = removeSanctoral(state, input);
  if (removal.ruleId !== null) return removal.state;
  return removeTemporal(state, input, readLordsFeast);
}

/** Dimanche dans l'octave de Noël, sinon abaissement en Avent et en Carême (`elsif`, l. 457-468). */
function applyAdjustments(state: OccurrenceState, input: OccurrenceInput): OccurrenceState {
  const adjusted = isChristmasOctaveSundayBranch(state, input)
    ? replaceChristmasOctaveSanctoral(state, input)
    : lowerAdventLentFeast(state, input);
  return lowerEpiphanyOctaveDay(adjusted, input);
}

/**
 * Occurrence d'un jour, dans un domaine (jour même : Laudes pour l'office, messe).
 * @param candidates Candidats du calendrier (`computeCalendarCandidates`).
 * @param input Contexte de l'occurrence (domaine des candidats).
 */
export function computeOccurrence(candidates: CalendarCandidates, input: OccurrenceInput): OccurrenceResult {
  const readLordsFeast = createLordsFeastReader(input);
  const removed = applyRemovals(createInitialState(candidates), candidates, input, readLordsFeast);
  const state = applyAdjustments(applySaturdayOfOurLady(removed, input), input);
  const winner = selectOccurrenceWinner(state, input, readLordsFeast);
  const parameters = { temporal: describeSide(state.temporal), sanctoral: describeSide(state.sanctoral) };
  recordStep(input.decisions.recorder, winner.ruleId, parameters, winner.decision);
  const isTemporal = winner.origin === 'temporal';
  return {
    state,
    winner,
    winning: isTemporal ? state.temporal : state.sanctoral,
    losing: isTemporal ? state.sanctoral : state.temporal,
  };
}
