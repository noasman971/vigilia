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
 * Côté de l'occurrence que le modèle de phrase d'une règle dit ôté (`isRemoved`) ou gardé. Les règles de
 * l'occurrence dont la phrase dit « est ôté » sont toutes ici (`rule-phrases.test.ts`). Même table dans
 * `liturgy-cli/test-content/decision-days.test.ts`.
 */
export const OCCURRENCE_REMOVAL_RULES: Readonly<
  Record<string, { readonly side: 'temporal' | 'sanctoral'; readonly isRemoved: boolean }>
> = {
  'occurrence.c1-sanctoral-under-major-temporal': { side: 'sanctoral', isRemoved: true },
  'occurrence.c3-vigil-on-sunday': { side: 'sanctoral', isRemoved: true },
  'occurrence.c4-octave-day-outside-christmas': { side: 'sanctoral', isRemoved: true },
  'occurrence.c5-sanctoral-on-sunday': { side: 'sanctoral', isRemoved: true },
  'occurrence.c5-holy-name-saint-kept': { side: 'sanctoral', isRemoved: false },
  'occurrence.b1-temporal-under-major-feast': { side: 'temporal', isRemoved: true },
  'occurrence.b2-sunday-under-lords-feast': { side: 'temporal', isRemoved: true },
  'occurrence.b2-sunday-kept': { side: 'temporal', isRemoved: false },
};

/** Office du samedi : vrai si le modèle de phrase dit le sanctoral sous le rang 1.4. */
const SATURDAY_RULES: Readonly<Record<string, boolean>> = {
  'occurrence.saturday-of-our-lady': true,
  'occurrence.saturday-of-our-lady-january-12': false,
};

/**
 * Étapes que l'état de l'occurrence contredit (modèle de phrase faux pour ce jour). Le sanctoral remplacé
 * par le dimanche dans l'octave de Noël, après les retraits, n'est pas jugé.
 * @param day Jour calculé.
 * @param steps Étapes notées.
 */
export function listPhraseContradictions(day: DayInDomain, steps: readonly ExplanationStep[]): string[] {
  const { state } = day.occurrence;
  const isReplaced = steps.some((step) => step.ruleId === 'occurrence.christmas-octave-sunday');
  const problems: string[] = [];
  for (const { ruleId } of steps) {
    const removal = OCCURRENCE_REMOVAL_RULES[ruleId];
    if (removal !== undefined && !(removal.side === 'sanctoral' && isReplaced)) {
      const isEmpty = state[removal.side].file === null;
      if (isEmpty !== removal.isRemoved)
        problems.push(`${ruleId} : ${removal.side} ${state[removal.side].file}`);
    }
    const isBelow = SATURDAY_RULES[ruleId];
    if (isBelow !== undefined && state.sanctoral.value < 1.4 !== isBelow) {
      problems.push(`${ruleId} : sanctoral ${state.sanctoral.value}`);
    }
  }
  return problems;
}

/**
 * Jour complet. Échoue si une étape notée contredit son modèle de phrase (`listPhraseContradictions`).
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
  const steps = listRecordedSteps(context.recorder);
  const problems = listPhraseContradictions(day, steps);
  if (problems.length > 0)
    throw new Error(`Étapes contraires à leur phrase (${date}) : ${problems.join(' ; ')}`);
  return { day, decisions: listAppliedDecisions(context.recorder), steps };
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
