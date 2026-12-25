// Occurrence d'un jour, d'après horascommon.pl de Divinum Officium (`occurrence`, l. 239 et 364-514)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Occurrence d'un jour, dans un domaine (lot P10 ; ADR 0008, sections 3.4 et 5.4 ; `docs/calendrier.md`,
 * « Occurrence »). Part des candidats du calendrier (lot P09) ; ordre de DO : le soir, restrictions du
 * sanctoral (lot L6, `evening-restrictions.ts`) ; retraits du sanctoral, sinon du temporal ; office de la Vierge le samedi ; dimanche dans l'octave de Noël ou abaissement en Avent et
 * en Carême ; jour dans l'octave de l'Épiphanie ; gagnant. Chaque domaine garde ses rangs ; la messe peut
 * recevoir le côté gagnant de l'office (décision `massPrecedenceRanks`, lot P12 : `forcedWinner`).
 */
import type { CalendarCandidates } from '../calendar/calendar-candidates.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import { lowerAdventLentFeast, lowerEpiphanyOctaveDay } from './advent-lent-lowering.ts';
import { isChristmasOctaveSundayBranch, replaceChristmasOctaveSanctoral } from './christmas-octave-sunday.ts';
import { restrictEveningSanctoral } from './evening-restrictions.ts';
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
import { selectOccurrenceWinner, type OccurrenceWinner, type WinnerOrigin } from './winner.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';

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

/**
 * Côté gagnant imposé à la messe : celui de l'office, rangs de l'office (option `office-ranks` de
 * `massPrecedenceRanks`), avec la trace de la décision (`null` dans un calcul sans carnet).
 */
export type ForcedWinner = { readonly origin: WinnerOrigin; readonly decision: AppliedDecision | null };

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
 * Garde des retraits (l. 239, `$sfile && checklatinfile(\$sfile) || $tempTransfer !~ /Tempora/`) : ils
 * ne sont examinés que si le sanctoral a un fichier latin, ou si `$tempTransfer` ne nomme pas un fichier
 * du temporal. `$tempTransfer` (l. 146-148) est la ligne de transfert indexée par le jour du temporal
 * (`$tday`), à défaut son remplacement de `Generale.txt`. Aucune table de transfert du calendrier
 * général n'a de clé du temporal (seules des tables locales, `Transfer/Augustanae`) : c'est donc le
 * remplacement de 1960. Le fichier latin est celui d'avant l'octave ôtée en Carême (l. 253-267, dans le
 * bloc). Sinon, le sanctoral est vide et les commémoraisons restent. Règles : celles des retraits.
 */
function applyRemovals(
  state: OccurrenceState,
  candidates: CalendarCandidates,
  input: OccurrenceInput,
  readLordsFeast: ReturnType<typeof createLordsFeastReader>,
): OccurrenceState {
  const { sanctoral, temporal } = candidates;
  const hasLatinSanctoral = sanctoral.office !== null || sanctoral.lentOctaveRemoved !== null;
  const isBlockEntered = hasLatinSanctoral || temporal.substitution === null;
  if (!isBlockEntered) return { ...state, sanctoral: EMPTY_SIDE };
  const restricted = restrictEveningSanctoral(state, input);
  const removal = removeSanctoral(restricted, input);
  if (removal.ruleId !== null) return removal.state;
  return removeTemporal(restricted, input, readLordsFeast);
}

/**
 * Dimanche dans l'octave de Noël, sinon abaissement en Avent et en Carême (`elsif`, l. 457-468) ; puis
 * octave de l'Épiphanie (l. 470-473). Règles : CR n. 15, 69, 108c, 111b, 112c (à vérifier).
 */
function applyAdjustments(state: OccurrenceState, input: OccurrenceInput): OccurrenceState {
  const adjusted = isChristmasOctaveSundayBranch(state, input)
    ? replaceChristmasOctaveSanctoral(state, input)
    : lowerAdventLentFeast(state, input);
  return lowerEpiphanyOctaveDay(adjusted, input);
}

/**
 * Occurrence d'un jour, dans un domaine, au moment de ses candidats (Laudes ou messe s'ils n'en ont pas).
 * Règles de chaque étape : catalogue (`RULE_CATALOGUE`) ; tableau des préséances : CR n. 91 (à vérifier).
 * @param candidates Candidats du calendrier (`computeCalendarCandidates`).
 * @param input Contexte de l'occurrence (domaine des candidats).
 * @param forcedWinner Côté gagnant imposé (messe, `massPrecedenceRanks`), ou `null`.
 */
export function computeOccurrence(
  candidates: CalendarCandidates,
  input: OccurrenceInput,
  forcedWinner: ForcedWinner | null = null,
): OccurrenceResult {
  const readLordsFeast = createLordsFeastReader(input);
  const removed = applyRemovals(createInitialState(candidates), candidates, input, readLordsFeast);
  const state = applyAdjustments(applySaturdayOfOurLady(removed, input), input);
  const natural = selectOccurrenceWinner(state, input, readLordsFeast);
  const winner: OccurrenceWinner =
    forcedWinner === null || forcedWinner.origin === natural.origin
      ? natural
      : {
          origin: forcedWinner.origin,
          ruleId: 'occurrence.office-ranks-for-mass',
          decision: forcedWinner.decision,
        };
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
