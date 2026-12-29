/**
 * Lecteur des textes d'une messe du plan, commun à la composition des propres (`compose-mass.ts`) et à
 * celle de l'ordinaire (`ordinary/`) : contexte complet du jour (`createTextConditionContext`).
 */
import type { CalendarData, TextLookup } from '@vigilia/content-schema';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import { createTextConditionContext } from '../text/text-conditions.ts';
import type { TextReader } from '../text/text-resolution.ts';
import type { MassPlan, PlannedMass } from './mass-plan.ts';

/**
 * Messe d'un plan.
 * @param plan Plan de la messe du jour.
 * @param massNumber Numéro de la messe (1 à 3).
 * @throws RangeError si le plan n'a pas cette messe.
 */
export function findPlannedMass(plan: MassPlan, massNumber: number): PlannedMass {
  const mass = plan.masses.find((candidate) => candidate.massNumber === massNumber);
  if (mass === undefined) throw new RangeError(`Le plan du jour n'a pas de messe ${massNumber}.`);
  return mass;
}

/**
 * Lecteur des textes de la messe.
 * @param plan Plan de la messe du jour.
 * @param mass Messe du plan.
 * @param input Instantané, lecture des textes, réglages et carnet, semaine (`$dayname[0]`).
 */
export function createMassReader(
  plan: MassPlan,
  mass: PlannedMass,
  input: { data: CalendarData; texts: TextLookup; decisions: DecisionContext; week: string },
): TextReader {
  const conditions = createTextConditionContext({
    date: plan.date,
    dayOfWeek: plan.dayOfWeek,
    week: input.week,
    massNumber: mass.massNumber,
    winnerFile: mass.file,
    winnerTitle: mass.rankLine?.title ?? '',
    winnerRule: mass.rule.text,
    retainedCommemoration: plan.day.precedence.retainedCommemoration,
    commune: mass.commune,
  });
  const { data, texts, decisions } = input;
  return { data, texts, domain: 'missa', date: plan.date, conditions, decisions, sources: [] };
}
