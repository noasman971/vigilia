// Dimanche dans l'octave de Noël, d'après horascommon.pl de Divinum Officium (`occurrence`,
// l. 457-463) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Dimanche dans l'octave de Noël (lot P10 ; `docs/calendrier.md`, « Occurrence »). Quand le fichier du
 * temporal contient `Nat1` et que le jour passe le 28, DO remplace le sanctoral par `Tempora/Nat<jour>`
 * sans « .txt » : `setupstring` ne trouve aucun fichier, le sanctoral est vide (aucune mémoire). Le
 * dimanche, la décision `christmasOctaveSundayCommemoration` est consultée ; son option `octave-day`
 * lit les en-têtes du jour dans l'octave (mémoire au lot P11). En semaine (dimanche dans l'octave placé
 * au 30 décembre par T3), la branche joue sans décision : la question du registre porte sur le dimanche.
 */
import { readOfficeHeaders } from '../calendar/office-string.ts';
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import {
  createOccurrenceSide,
  EMPTY_SIDE,
  type OccurrenceInput,
  type OccurrenceSide,
  type OccurrenceState,
} from './occurrence-state.ts';

/**
 * Vrai si la branche s'applique (l. 457) : fichier du temporal avec `Nat1`, jour après le 28.
 * @param state État de l'occurrence.
 * @param input Contexte de l'occurrence.
 */
export function isChristmasOctaveSundayBranch(state: OccurrenceState, input: OccurrenceInput): boolean {
  return /Nat1/i.test(state.temporal.file ?? '') && input.date.day > 28;
}

/** Sanctoral de chaque option : fichier vide (DO), ou jour dans l'octave lu. */
function readOctaveDay(input: OccurrenceInput, file: string): OccurrenceSide {
  return createOccurrenceSide(file, readOfficeHeaders(input.data, input.domain, file, input.conditions));
}

/**
 * Remplacement du sanctoral (l. 457-463). Les commémoraisons restent.
 * @param state État de l'occurrence (branche vérifiée par `isChristmasOctaveSundayBranch`).
 * @param input Contexte de l'occurrence.
 */
export function replaceChristmasOctaveSanctoral(
  state: OccurrenceState,
  input: OccurrenceInput,
): OccurrenceState {
  const file = `Tempora/Nat${input.date.day}`;
  const empty: OccurrenceSide = { ...EMPTY_SIDE, file };
  const parameters = { file, replaced: state.sanctoral.file ?? '—' };
  if (input.dayOfWeek !== 0) {
    recordStep(input.decisions.recorder, 'occurrence.christmas-octave-sunday', parameters);
    return { ...state, sanctoral: empty };
  }
  const describe = (side: OccurrenceSide) =>
    side.rank === null ? `${file} vide` : `${file} lu, rang ${side.rank.rank}`;
  const outcomes = { do: () => empty, 'octave-day': () => readOctaveDay(input, file) };
  const decided = decideWithTrace('christmasOctaveSundayCommemoration', outcomes, input.decisions, describe);
  recordStep(input.decisions.recorder, 'occurrence.christmas-octave-sunday', parameters, decided.decision);
  return { ...state, sanctoral: decided.value };
}
