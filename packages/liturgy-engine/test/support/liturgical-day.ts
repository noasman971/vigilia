// Jour complet (candidats, occurrence, préséance, classe) sur un instantané de test, avec les traces et
// les étapes notées (lot P10 ; tests des points de décision, ADR 0008, section 7.4).
import type { TextDomain } from '@vigilia/content-schema';
import { computeDayInDomain, type DayInDomain } from '../../src/compute-day.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import {
  listAppliedDecisions,
  listRecordedSteps,
  type ExplanationStep,
} from '../../src/explanation/explanation-step.ts';
import type { AppliedDecision } from '../../src/rubric-decisions/decision-types.ts';
import {
  createDecisionContext,
  createTestCalendarData,
  type TestCalendarInput,
  type TestHeader,
} from './calendar-data.ts';
import type { CalendarDaySettings } from './calendar-day.ts';

/** Jour calculé, décisions consultées, étapes. */
export type TestDay = {
  readonly day: DayInDomain;
  readonly decisions: readonly AppliedDecision[];
  readonly steps: readonly ExplanationStep[];
};

/** Sections `[Festa]`, `[Dies Octavæ]`, `[classis]`, `[Vigilia]` de remplissage (libellés de classe de 1960). */
export const CLASS_COMMENT: Readonly<Record<string, string>> = {
  Festa: [
    'Feria',
    'IV. classis',
    'III. classis',
    'III. classis',
    'III. classis',
    'II. classis',
    'I. classis',
    'I. classis',
  ].join('\n'),
  'Dies Octavæ': 'Dies Octavæ',
  classis: 'classis',
  Vigilia: 'Vigilia',
};

/**
 * Jour complet.
 * @param date Date « AAAA-MM-JJ ».
 * @param input Instantané de test (les sections de classe sont ajoutées).
 * @param settings Domaine (office par défaut), politique, options imposées.
 */
export function computeTestDay(
  date: string,
  input: TestCalendarInput = {},
  settings: CalendarDaySettings = {},
): TestDay {
  const context = createDecisionContext(settings.policy ?? 'divinum-officium', settings.overrides ?? {});
  const data = createTestCalendarData({ ...input, comment: { ...CLASS_COMMENT, ...input.comment } });
  const domain: TextDomain = settings.domain ?? 'horas';
  const day = computeDayInDomain(parseCivilDate(date), domain, data, context);
  return {
    day,
    decisions: listAppliedDecisions(context.recorder),
    steps: listRecordedSteps(context.recorder),
  };
}

/**
 * Traces d'une décision, sous une forme courte.
 * @param day Jour calculé.
 * @param decisionId Décision.
 */
export function describeDayDecision(day: TestDay, decisionId: string) {
  return day.decisions
    .filter((decision) => decision.decisionId === decisionId)
    .map((decision) => ({
      option: decision.option,
      outcomes: decision.outcomes,
      optionsDisagree: decision.optionsDisagree,
    }));
}

/**
 * Règles notées, dans l'ordre.
 * @param day Jour calculé.
 */
export function listRuleIds(day: TestDay): string[] {
  return day.steps.map((step) => step.ruleId);
}

/**
 * En-têtes d'un fichier dans les deux domaines : [Rank], et [Rule] si donnée.
 * @param file Fichier.
 * @param rank Ligne de [Rank].
 * @param rule Texte de [Rule].
 * @param domains Domaines (les deux par défaut).
 */
export function officeHeaders(
  file: string,
  rank: string,
  rule?: string,
  domains: readonly TextDomain[] = ['horas', 'missa'],
): TestHeader[] {
  return domains.flatMap((domain) => [
    { domain, file, section: 'Rank', text: rank },
    ...(rule === undefined ? [] : [{ domain, file, section: 'Rule', text: rule }]),
  ]);
}
