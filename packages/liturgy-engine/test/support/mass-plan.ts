// Plan de la messe sur un instantané de test (lot P12 ; tests des points de décision, ADR 0008, section
// 7.4) : sections de remplissage de `Ordo/Prefationes` (noms seulement, aucun texte liturgique), traces
// et étapes de tout le plan (jour, puis chaque messe).
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import type { ExplanationStep } from '../../src/explanation/explanation-step.ts';
import { planMass, type MassPlan, type PlannedMass } from '../../src/mass/mass-plan.ts';
import type { AppliedDecision } from '../../src/rubric-decisions/decision-types.ts';
import { parseEngineSettings, type EngineSettingsInput } from '../../src/settings.ts';
import { createTestCalendarData, type TestCalendarInput, type TestHeader } from './calendar-data.ts';
import { CLASS_COMMENT } from './liturgical-day.ts';

/** Sections de `Ordo/Prefationes` au commit épinglé (préfaces, Communicantes, Hanc igitur). */
export const PREFATIONES_SECTIONS: readonly string[] = [
  'Adv',
  'Nat',
  'Epi',
  'Quad',
  'Sacramento',
  'Quad5',
  'Pasch',
  'Asc',
  'Cord',
  'Regis',
  'Spiritu',
  'Trinitate',
  'Maria',
  'Joseph',
  'Apostolis',
  'Communis',
  'Defunctorum',
  'Sanctis',
  'Dedicatio',
  'Baptista',
  'Chrismatis',
  'C-common1962',
  'C-Nat1962',
  'C-Epi1962',
  'C-Pasc1962',
  'C-Asc1962',
  'C-Pent1962',
  'H-Pent',
];

/** En-têtes de remplissage de `Ordo/Prefationes` (messe). */
export const PREFATIONES_HEADERS: readonly TestHeader[] = PREFATIONES_SECTIONS.map((section) => ({
  domain: 'missa',
  file: 'Ordo/Prefationes',
  section,
  text: 'Textus',
}));

/** Plan, décisions consultées (jour, puis messes) et étapes. */
export type TestMassPlan = {
  readonly plan: MassPlan;
  readonly decisions: readonly AppliedDecision[];
  readonly steps: readonly ExplanationStep[];
};

/**
 * Plan de la messe d'un jour de test.
 * @param date Date « AAAA-MM-JJ ».
 * @param input Instantané (les sections de `Ordo/Prefationes` et de classe sont ajoutées).
 * @param settings Politique (`divinum-officium` par défaut), options imposées, couronnement.
 */
export function planTestMass(
  date: string,
  input: TestCalendarInput = {},
  settings: EngineSettingsInput = {},
): TestMassPlan {
  const data = createTestCalendarData({
    ...input,
    headers: [...PREFATIONES_HEADERS, ...(input.headers ?? [])],
    comment: { ...CLASS_COMMENT, ...input.comment },
  });
  const engineSettings = parseEngineSettings({ policy: 'divinum-officium', ...settings });
  const plan = planMass(parseCivilDate(date), data, engineSettings);
  const masses = plan.masses.map((mass) => mass.explanation);
  return {
    plan,
    decisions: [plan.explanation, ...masses].flatMap((explanation) => explanation.decisions),
    steps: [plan.explanation, ...masses].flatMap((explanation) => explanation.steps),
  };
}

/**
 * Première messe du plan.
 * @param planned Plan de test.
 */
export function readFirstMass(planned: TestMassPlan): PlannedMass {
  const mass = planned.plan.masses[0];
  if (mass === undefined) throw new Error('Plan sans messe.');
  return mass;
}

/**
 * Traces d'une décision, sous une forme courte.
 * @param planned Plan de test.
 * @param decisionId Décision.
 */
export function describeMassDecision(planned: TestMassPlan, decisionId: string) {
  return planned.decisions
    .filter((decision) => decision.decisionId === decisionId)
    .map((decision) => ({
      option: decision.option,
      outcomes: decision.outcomes,
      optionsDisagree: decision.optionsDisagree,
    }));
}
