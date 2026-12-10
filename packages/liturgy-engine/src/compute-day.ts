/**
 * Jour liturgique (lot P10 ; ADR 0008, sections 3.4 et 3.5) : candidats du calendrier (lot P09),
 * occurrence, préséance, classe, numéro du tableau n. 91, explication. Commémoraisons (lot P11), messes
 * (lot P12), couleur (lot P14) : lots suivants.
 */
import type { CalendarData, TextDomain } from '@vigilia/content-schema';
import { computeCalendarCandidates, type CalendarCandidates } from './calendar/calendar-candidates.ts';
import { computeDayOfWeek, type CivilDate, type DayOfWeek } from './dates/civil-date.ts';
import { computeTemporalKey } from './dates/liturgical-week.ts';
import { createHeaderConditionContext } from './data/office-header.ts';
import {
  createExplanationRecorder,
  listAppliedDecisions,
  listRecordedSteps,
  recordStep,
  type ExplanationStep,
} from './explanation/explanation-step.ts';
import { computeLiturgicalClass, type LiturgicalClass } from './precedence/liturgical-class.ts';
import { computeOccurrence, type OccurrenceResult } from './precedence/occurrence.ts';
import type { OccurrenceInput } from './precedence/occurrence-state.ts';
import { computePrecedence, type PrecedenceResult } from './precedence/precedence.ts';
import {
  classifyOccurrenceSide,
  getPrecedenceTableEntry,
  type PrecedenceSlot,
  type PrecedenceTableEntry,
} from './precedence/precedence-table.ts';
import type { DecisionContext } from './rubric-decisions/apply-decision.ts';
import type { AppliedDecision } from './rubric-decisions/decision-types.ts';
import type { EngineSettings, RubricPolicyId } from './settings.ts';

/** Calcul d'un jour dans un domaine : office (Laudes) ou messe (rangs de `missa`). */
export type DayInDomain = {
  readonly domain: TextDomain;
  readonly candidates: CalendarCandidates;
  readonly occurrence: OccurrenceResult;
  readonly precedence: PrecedenceResult;
  readonly liturgicalClass: LiturgicalClass;
  /** Numéro du gagnant au tableau n. 91 (supposé), `commemoration`, ou `null` (aucun gagnant). */
  readonly precedenceSlot: PrecedenceSlot | null;
};

/**
 * Occurrence, préséance et classe d'un jour, dans un domaine. Chaque règle et chaque décision sont
 * notées au carnet des réglages.
 * @param date Date acceptée (1583 à 4099).
 * @param domain `horas` (office, Laudes) ou `missa` (messe 1).
 * @param data Instantané du calendrier.
 * @param decisions Réglages et carnet.
 * @throws RangeError si la date n'est pas acceptée.
 */
export function computeDayInDomain(
  date: CivilDate,
  domain: TextDomain,
  data: CalendarData,
  decisions: DecisionContext,
): DayInDomain {
  const candidates = computeCalendarCandidates(date, domain, data, decisions);
  const input: OccurrenceInput = {
    data,
    domain,
    date,
    conditions: createHeaderConditionContext(date, domain),
    decisions,
    week: candidates.temporal.week,
    dayOfWeek: computeDayOfWeek(date),
  };
  const occurrence = computeOccurrence(candidates, input);
  const precedence = computePrecedence(occurrence, input);
  const liturgicalClass = computeLiturgicalClass(precedence, input);
  const precedenceSlot = classifyOccurrenceSide(occurrence.winning, occurrence.winner.origin, date);
  recordPrecedenceSlot(decisions, precedenceSlot);
  return { domain, candidates, occurrence, precedence, liturgicalClass, precedenceSlot };
}

/** Étape du tableau n. 91 : numéro et libellé du gagnant (étiquette seulement). */
function recordPrecedenceSlot(decisions: DecisionContext, slot: PrecedenceSlot | null): void {
  if (typeof slot !== 'number') return;
  const entry = getPrecedenceTableEntry(slot);
  recordStep(decisions.recorder, 'precedence.table-number', { number: entry.number, label: entry.label });
}

/** Jour liturgique : l'office du jour, avec son explication. */
export type LiturgicalDay = {
  readonly date: CivilDate;
  readonly dayOfWeek: DayOfWeek;
  /** Clé du temporal (`Pent19-3`, `Nat2`). */
  readonly temporalKey: string;
  /** Politique employée. */
  readonly policy: RubricPolicyId;
  /** Calcul de l'office (Laudes). */
  readonly office: DayInDomain;
  /** Ligne du tableau n. 91 du gagnant, ou `null`. */
  readonly precedenceEntry: PrecedenceTableEntry | null;
  readonly explanation: {
    readonly steps: readonly ExplanationStep[];
    readonly decisions: readonly AppliedDecision[];
  };
};

/**
 * Jour liturgique (office, Laudes) sous des réglages.
 * @param date Date acceptée (1583 à 4099).
 * @param data Instantané du calendrier.
 * @param settings Politique et options imposées.
 * @throws RangeError si la date n'est pas acceptée.
 */
export function computeLiturgicalDay(
  date: CivilDate,
  data: CalendarData,
  settings: EngineSettings,
): LiturgicalDay {
  const recorder = createExplanationRecorder();
  const office = computeDayInDomain(date, 'horas', data, { settings, recorder });
  const slot = office.precedenceSlot;
  return {
    date,
    dayOfWeek: computeDayOfWeek(date),
    temporalKey: computeTemporalKey(date, 'horas'),
    policy: settings.policy,
    office,
    precedenceEntry: typeof slot === 'number' ? getPrecedenceTableEntry(slot) : null,
    explanation: { steps: listRecordedSteps(recorder), decisions: listAppliedDecisions(recorder) },
  };
}
