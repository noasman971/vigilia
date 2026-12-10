// Candidats du calendrier d'un jour sur un instantané de test, avec les traces et les étapes notées
// (tests des points de décision, ADR 0008, section 7.4).
import type { TextDomain } from '@vigilia/content-schema';
import {
  computeCalendarCandidates,
  type CalendarCandidates,
} from '../../src/calendar/calendar-candidates.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import {
  listAppliedDecisions,
  listRecordedSteps,
  type ExplanationStep,
} from '../../src/explanation/explanation-step.ts';
import type { AppliedDecision } from '../../src/rubric-decisions/decision-types.ts';
import type { EngineSettings, RubricPolicyId } from '../../src/settings.ts';
import { createDecisionContext, createTestCalendarData, type TestCalendarInput } from './calendar-data.ts';

/** Candidats, décisions consultées et étapes d'un jour. */
export type CalendarDay = {
  readonly candidates: CalendarCandidates;
  readonly decisions: readonly AppliedDecision[];
  readonly steps: readonly ExplanationStep[];
};

/** Réglages d'un calcul de test. */
export type CalendarDaySettings = {
  readonly domain?: TextDomain;
  readonly policy?: RubricPolicyId;
  readonly overrides?: EngineSettings['overrides'];
};

/**
 * Candidats du calendrier d'un jour.
 * @param date Date « AAAA-MM-JJ ».
 * @param input Instantané de test.
 * @param settings Domaine (office par défaut), politique (`divinum-officium` par défaut), options imposées.
 */
export function computeCalendarDay(
  date: string,
  input: TestCalendarInput = {},
  settings: CalendarDaySettings = {},
): CalendarDay {
  const context = createDecisionContext(settings.policy ?? 'divinum-officium', settings.overrides ?? {});
  const data = createTestCalendarData(input);
  const candidates = computeCalendarCandidates(
    parseCivilDate(date),
    settings.domain ?? 'horas',
    data,
    context,
  );
  return {
    candidates,
    decisions: listAppliedDecisions(context.recorder),
    steps: listRecordedSteps(context.recorder),
  };
}

/**
 * Traces d'une décision, sous une forme courte : option, issues, désaccord.
 * @param day Jour calculé.
 * @param decisionId Décision.
 */
export function describeDecision(day: CalendarDay, decisionId: string) {
  return day.decisions
    .filter((decision) => decision.decisionId === decisionId)
    .map((decision) => ({
      option: decision.option,
      outcomes: decision.outcomes,
      optionsDisagree: decision.optionsDisagree,
    }));
}
