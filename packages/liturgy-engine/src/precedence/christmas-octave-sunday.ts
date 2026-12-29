// Dimanche dans l'octave de Noël, d'après horascommon.pl de Divinum Officium (`occurrence`,
// l. 457-463) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Dimanche dans l'octave de Noël (lot P10 ; `docs/calendrier.md`, « Occurrence »). Quand le fichier du
 * temporal contient `Nat1` et que le jour passe le 28, DO remplace le sanctoral par `Tempora/Nat<jour>`
 * sans « .txt » : `setupstring` ne trouve aucun fichier, le sanctoral est vide (aucune mémoire). Le
 * dimanche, la décision `christmasOctaveSundayCommemoration` est consultée ; son option `octave-day`
 * lit les en-têtes du jour dans l'octave (mémoire au lot P11). Règles : CR n. 69, 108c, 111b, 112c (à
 * vérifier).
 *
 * En 1960, la branche ne joue que le dimanche : T3 ne place `Tempora/Nat1-0` (`Nat1-0a` le 29) qu'un
 * dimanche du 26 au 31 décembre. Lignes de 1960 : `Transfer/c.txt`, `d.txt`,
 * `e.txt`, `f.txt`, `g.txt` et `a.txt` (26, 27, 28, 29, 30 et 31 décembre) ; les lignes
 * `12-30=Tempora/Nat1-0` de `b.txt` à `e.txt` ne valent pas pour 1960 ; `b.txt` (Noël un dimanche)
 * n'en a aucune pour 1960. La branche exige un jour après le 28 : elle ne joue donc que les dimanches
 * 29, 30 et 31 décembre. Mesuré du 29 au 31 décembre de 1583 à 4099, office et messe, le 10 décembre
 * 2026 : aucun cas en semaine. La voie de semaine suit DO (la l. 457 n'exige pas le dimanche) ; gardée
 * par prudence, sans cas connu, elle ne consulte pas la décision.
 */
import { readCivilDate, readOfficeHeaders } from '../calendar/office-string.ts';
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
 * Vrai si la branche s'applique (l. 457) : fichier du temporal avec `Nat1`, jour après le 28 (CR n. 69, à
 * vérifier). DO regarde le jour où l'on est : le 28 au soir, elle ne joue pas pour le dimanche 29.
 * @param state État de l'occurrence.
 * @param input Contexte de l'occurrence.
 */
export function isChristmasOctaveSundayBranch(state: OccurrenceState, input: OccurrenceInput): boolean {
  return /Nat1/i.test(state.temporal.file ?? '') && readCivilDate(input).day > 28;
}

/** Sanctoral de chaque option : fichier vide (DO), ou jour dans l'octave lu. */
function readOctaveDay(input: OccurrenceInput, file: string): OccurrenceSide {
  return createOccurrenceSide(file, readOfficeHeaders(input.data, input.domain, file, input.conditions));
}

/**
 * Remplacement du sanctoral (l. 457-463). Les commémoraisons restent. Vu de la veille, DO nomme le fichier
 * d'après la veille (`Nat30` pour le 31) ; sans effet, ce fichier n'étant jamais trouvé : le moteur garde le
 * jour de l'office, que l'option `octave-day` lit. Règles : CR n. 69, 108c, 111b, 112c
 * (à vérifier).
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
