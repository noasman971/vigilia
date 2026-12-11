// Couleur sur un instantané de test (lot P14) : jour liturgique de l'office et plan de la messe, sous des
// réglages, et traces des décisions de la couleur. En-têtes de remplissage, aucun texte liturgique.
import { computeLiturgicalDay, type LiturgicalDay } from '../../src/compute-day.ts';
import { formatVestmentColor } from '../../src/color/liturgical-color.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import type { AppliedDecision } from '../../src/rubric-decisions/decision-types.ts';
import { parseEngineSettings, type EngineSettingsInput } from '../../src/settings.ts';
import { createTestCalendarData, type TestCalendarInput } from './calendar-data.ts';
import { CLASS_COMMENT } from './liturgical-day.ts';
import { planTestMass, type TestMassPlan } from './mass-plan.ts';

/** Office et messes d'un jour de test. */
export type TestColorDay = { readonly office: LiturgicalDay; readonly mass: TestMassPlan };

/**
 * Office (jour liturgique) et plan de la messe d'un jour de test.
 * @param date Date « AAAA-MM-JJ ».
 * @param input Instantané (sections de classe ajoutées).
 * @param settings Politique (`divinum-officium` par défaut), options imposées.
 */
export function computeTestColorDay(
  date: string,
  input: TestCalendarInput = {},
  settings: EngineSettingsInput = {},
): TestColorDay {
  const data = createTestCalendarData({ ...input, comment: { ...CLASS_COMMENT, ...input.comment } });
  const engineSettings = parseEngineSettings({ policy: 'divinum-officium', ...settings });
  return {
    office: computeLiturgicalDay(parseCivilDate(date), data, engineSettings),
    mass: planTestMass(date, input, settings),
  };
}

/**
 * Couleurs comparables : office, puis chaque messe (`violet-or-rose` si le rose est permis).
 * @param day Jour de test.
 */
export function describeColors(day: TestColorDay): (string | null)[] {
  return [
    formatVestmentColor(day.office.color),
    ...day.mass.plan.masses.map((mass) => formatVestmentColor(mass.color)),
  ];
}

/** Trace courte d'une décision. */
function describeTrace(decision: AppliedDecision) {
  return { option: decision.option, outcomes: decision.outcomes, optionsDisagree: decision.optionsDisagree };
}

/**
 * Traces d'une décision : à l'office, puis aux messes.
 * @param day Jour de test.
 * @param decisionId Décision.
 */
export function describeColorDecision(day: TestColorDay, decisionId: string) {
  const isWanted = (decision: AppliedDecision) => decision.decisionId === decisionId;
  return {
    office: day.office.explanation.decisions.filter(isWanted).map(describeTrace),
    mass: day.mass.decisions.filter(isWanted).map(describeTrace),
  };
}
