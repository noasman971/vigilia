// Abaissements du rang du sanctoral, d'après horascommon.pl de Divinum Officium (`occurrence`,
// l. 464-473) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Abaissements du nombre du sanctoral (lot P10 ; `docs/calendrier.md`, « Occurrence »). DO change le
 * nombre comparé, pas la ligne de rang.
 */
import { matchesRule } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import { describeSide, type OccurrenceInput, type OccurrenceState } from './occurrence-state.ts';

/** Nombre d'une fête de Ire classe en Avent et de la Septuagésime à Pâques (l. 467). */
const LOWERED_FIRST_CLASS_RANK = 6.01;

/**
 * Fête de rang supérieur à 6 en Avent ou de la Septuagésime à Pâques (semaine avec `Adv` ou `Quad`),
 * sauf la vigile de Noël et les fêtes de patron : nombre ramené à 6.01 (l. 464-468). Règles : CR n. 15
 * (à vérifier).
 * @param state État de l'occurrence.
 * @param input Contexte de l'occurrence.
 */
export function lowerAdventLentFeast(state: OccurrenceState, input: OccurrenceInput): OccurrenceState {
  const { sanctoral } = state;
  const isLowered =
    /Adv|Quad/.test(input.week) &&
    sanctoral.value > 6 &&
    !/12-24/.test(sanctoral.file ?? '') &&
    !matchesRule(sanctoral.rule, /Patronus/);
  if (!isLowered) return state;
  const parameters = { file: describeSide(sanctoral), from: sanctoral.value, to: LOWERED_FIRST_CLASS_RANK };
  recordStep(input.decisions.recorder, 'occurrence.advent-lent-lowering', parameters);
  return { ...state, sanctoral: { ...sanctoral, value: LOWERED_FIRST_CLASS_RANK } };
}

/**
 * Jour dans l'octave de l'Épiphanie (5.6) sous un temporal `Epi1-0` : nombre ramené à 2.9 (l. 470-473).
 * Sans effet en 1960 : les jours du 7 au 12 janvier valent 1.2 et 1.8. Propre à DO : aucun numéro du Code.
 * @param state État de l'occurrence.
 * @param input Contexte de l'occurrence.
 */
export function lowerEpiphanyOctaveDay(state: OccurrenceState, input: OccurrenceInput): OccurrenceState {
  const { sanctoral } = state;
  if (!/Epi1-0/i.test(state.temporal.file ?? '') || sanctoral.value !== 5.6) return state;
  recordStep(input.decisions.recorder, 'occurrence.epiphany-octave-day-lowered', {
    file: describeSide(sanctoral),
  });
  return { ...state, sanctoral: { ...sanctoral, value: 2.9 } };
}
