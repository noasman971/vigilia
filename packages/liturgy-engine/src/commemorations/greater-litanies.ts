/**
 * Grandes litanies à la messe (lot P11 ; `docs/calendrier.md`, « Commémoraisons (lot P11) ») : point de
 * décision `rogationsGreaterLitanies`. DO ne dit « Pro rogationibus » que dans la messe de S. Marc
 * (`missa/Latin/Sancti/04-25.txt`). Option `privileged` : mémoire privilégiée chaque jour des litanies,
 * le 25 avril, ou le mardi de Pâques si Pâques ou son lundi tombe ce jour-là (CR n. 80, 81, 108f) ; aux
 * jours de Ire et IIe classe elle est la seule (n. 111a-c), aux autres elle passe devant une mémoire
 * ordinaire (n. 111d, 113 ; ordre **supposé**). Règles : CR n. 80, 81, 108f, 111 (à vérifier).
 */
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import { computeDayOfYear, convertDayOfYearToDate, type CivilDate } from '../dates/civil-date.ts';
import { computeEasterDate } from '../dates/computus.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { OccurrenceInput } from '../precedence/occurrence-state.ts';
import { LITANIAE_MAJORES_ID, type Commemoration } from './commemoration.ts';

/** Mémoire des grandes litanies, quand DO ne l'insère pas. */
const GREATER_LITANIES: Commemoration = Object.freeze({
  id: LITANIAE_MAJORES_ID,
  file: 'Sancti/04-25',
  origin: 'greater-litanies',
  key: null,
});

/**
 * Jour des grandes litanies : le 25 avril, ou le mardi de Pâques si Pâques tombe le 24 ou le 25 avril
 * (CR n. 80).
 * @param year Année.
 */
export function findGreaterLitaniesDate(year: number): CivilDate {
  const easter = computeEasterDate(year);
  const isMoved = easter.month === 4 && (easter.day === 24 || easter.day === 25);
  return isMoved ? convertDayOfYearToDate(year, computeDayOfYear(easter) + 2) : { year, month: 4, day: 25 };
}

const describe = (said: readonly Commemoration[]) => said.map((item) => item.id).join(', ') || 'aucune';

/**
 * Mémoires d'une messe après `rogationsGreaterLitanies`, le jour des litanies ; inchangées ailleurs.
 * @param said Mémoires dites (option `do`).
 * @param isSecondClass Jour de IIe classe ou plus (limite de 1960).
 * @param input Jour, réglages et carnet.
 */
export function decideGreaterLitanies(
  said: readonly Commemoration[],
  isSecondClass: boolean,
  input: OccurrenceInput,
): readonly Commemoration[] {
  const day = findGreaterLitaniesDate(input.date.year);
  if (input.date.month !== day.month || input.date.day !== day.day) return [...said];
  const hasLitanies = said.some((item) => item.id === LITANIAE_MAJORES_ID);
  const privileged = hasLitanies ? [...said] : [GREATER_LITANIES, ...said].slice(0, isSecondClass ? 1 : 2);
  const outcomes = { do: () => [...said], privileged: () => privileged };
  const decided = decideWithTrace('rogationsGreaterLitanies', outcomes, input.decisions, describe);
  const parameters = { list: describe(decided.value) };
  recordStep(input.decisions.recorder, 'commemorations.greater-litanies', parameters, decided.decision);
  return decided.value;
}
