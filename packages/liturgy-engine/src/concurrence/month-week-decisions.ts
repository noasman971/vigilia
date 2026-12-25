/**
 * Points de décision de la semaine du mois (phase 5, lot L7 ; `docs/office.md`, sections 3.4 et 3.6 ; registre
 * `docs/decisions-rubriques.md`). Écrits pour Vigilia : aucun code de DO n'est porté ici.
 *
 * - `monthWeeksOctoberNovember` : quelles semaines de l'Écriture sont omises en octobre et en novembre. Consultée une
 *   fois par heure, les jours où les deux lectures donnent une autre semaine.
 * - `eveningMonthWeek` : le soir, la semaine de l'office dit, ou celle que laisse la dernière lecture de DO.
 */
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import { computeNextDay } from '../calendar/next-day-week.ts';
import { computeOfficeMonthWeek } from '../calendar/office-string.ts';
import type { CivilDate } from '../dates/civil-date.ts';
import type { MonthWeekReading } from '../dates/month-week.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import { findLastMonthWeekDay, type EveningReadings } from './evening-month-week.ts';

/** Semaines du mois qu'une heure lit : celle du jour, et le soir celle du lendemain. */
function describeMonthWeeks(date: CivilDate, isEvening: boolean, reading: MonthWeekReading): string {
  const dates = isEvening ? [date, computeNextDay(date)] : [date];
  return dates.map((day) => computeOfficeMonthWeek(day, reading) ?? 'aucune').join(', puis ');
}

/**
 * Lecture des semaines omises en octobre et en novembre. Règles : VAR n. 38 et 39 ; CR n. 19, 225 (à vérifier).
 * @param date Jour où l'on est.
 * @param isEvening Vrai à Vêpres et à Complies : la semaine du lendemain est lue aussi.
 * @param decisions Réglages et carnet de l'heure.
 */
export function decideMonthWeekReading(
  date: CivilDate,
  isEvening: boolean,
  decisions: DecisionContext,
): MonthWeekReading {
  const describe = (reading: MonthWeekReading) => describeMonthWeeks(date, isEvening, reading);
  if (describe('do') === describe('last-weeks-omitted')) return 'do';
  const { value, decision } = decideWithTrace<'monthWeeksOctoberNovember', MonthWeekReading>(
    'monthWeeksOctoberNovember',
    { do: () => 'do', 'last-weeks-omitted': () => 'last-weeks-omitted' },
    decisions,
    (reading) => `semaine ${describe(reading)}`,
  );
  const parameters = { week: describe(value) };
  recordStep(decisions.recorder, 'concurrence.omitted-month-week', parameters, decision);
  return value;
}

/** Ce que la semaine du soir demande : le jour où l'on est, la lecture d'octobre et de novembre, les offices lus. */
export type EveningMonthWeek = {
  readonly date: CivilDate;
  readonly reading: MonthWeekReading | undefined;
  readonly readings: EveningReadings;
};

/** Semaine du mois de l'office dit ; `null` si DO n'en a gardé aucune. */
function computeWeekOfOffice({ date, reading, readings }: EveningMonthWeek): string | null {
  return computeOfficeMonthWeek(readings.isNextDay ? computeNextDay(date) : date, reading);
}

/**
 * Semaine du mois, le soir. DO garde celle du dernier fichier lu (`$monthday`) ; l'autre option, celle de l'office dit.
 * Aucun fichier à semaine lu : aucune semaine, sous les deux options.
 * @param evening Jour, lecture, et offices que DO lit le soir.
 * @param decisions Réglages et carnet de l'heure.
 */
export function decideEveningMonthWeek(evening: EveningMonthWeek, decisions: DecisionContext): string | null {
  const { date, reading, readings } = evening;
  const day = findLastMonthWeekDay(readings);
  if (day === null) return null;
  const kept = computeOfficeMonthWeek(day === 'today' ? date : computeNextDay(date), reading);
  const own = computeWeekOfOffice(evening);
  if (kept === own) return kept;
  const { value, decision } = decideWithTrace<'eveningMonthWeek', string | null>(
    'eveningMonthWeek',
    { do: () => kept, 'office-week': () => own },
    decisions,
    (week) => `semaine ${week ?? 'aucune'}`,
  );
  const parameters = { week: value ?? 'aucune' };
  recordStep(decisions.recorder, 'concurrence.evening-month-week', parameters, decision);
  return value;
}
