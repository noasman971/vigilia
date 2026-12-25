/**
 * Candidats du calendrier d'un jour (lot P09 ; ADR 0008, sections 5.2 et 5.3) : transferts du jour,
 * candidat du temporal et candidat du sanctoral, avant l'occurrence (lot P10). Chaque règle qui joue
 * est notée au carnet (`recordStep`), avec la décision qu'elle a consultée.
 */
import type { CalendarData, TextDomain } from '@vigilia/content-schema';
import type { CivilDate } from '../dates/civil-date.ts';
import { createHeaderConditionContext } from '../data/office-header.ts';
import { recordStep, type ExplanationRecorder } from '../explanation/explanation-step.ts';
import type { RuleId } from '../explanation/rule-catalogue.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import { computeDayTransfer, type DayTransfer } from './day-transfers.ts';
import type { OfficeStringInput } from './office-string.ts';
import { computeSanctoralCandidate, type SanctoralCandidate } from './sanctoral.ts';
import { computeTemporalCandidate, type TemporalCandidate } from './temporal.ts';

/** Ce qu'une heure de l'office ajoute à la lecture d'un jour (phase 5) ; vide : Laudes de la phase 2, ou la messe. */
export type HourReading = Pick<OfficeStringInput, 'moment' | 'monthWeekReading'>;

/** Candidats du calendrier d'un jour, dans un domaine. */
export type CalendarCandidates = HourReading & {
  readonly date: CivilDate;
  readonly domain: TextDomain;
  readonly transfer: DayTransfer;
  readonly temporal: TemporalCandidate;
  readonly sanctoral: SanctoralCandidate;
};

function recordTransferSteps(recorder: ExplanationRecorder, transfer: DayTransfer): void {
  const { entry } = transfer;
  if (entry === null) return;
  const decision =
    entry.ruleId === 'transfer.t17-mission-sunday' ? transfer.missionSundayDecision : transfer.decision;
  recordStep(recorder, entry.ruleId, { key: entry.key, value: entry.value }, decision);
  if (entry.ruleId === 'transfer.t9-all-souls-on-sunday' && entry.value === 'X-X') {
    recordStep(recorder, 'transfer.t9-octave-day-placeholder', { key: entry.key });
  }
}

/**
 * Règle d'une férie de l'Avent portée à 4.9 : du 17 au 23 décembre (CR n. 24a), ou le 24, où DO
 * applique le même test (`SS` l. 877-879) alors que ce jour est la vigile de Noël.
 */
function adventFeriaRuleOf(date: CivilDate): RuleId {
  return date.month === 12 && date.day === 24
    ? 'officestring.advent-feria-christmas-eve'
    : 'officestring.advent-feria';
}

function recordTemporalSteps(
  recorder: ExplanationRecorder,
  temporal: TemporalCandidate,
  date: CivilDate,
): void {
  if (temporal.weekDecision !== null) {
    recordStep(
      recorder,
      'temporal.twenty-three-sundays-after-pentecost',
      { week: temporal.week },
      temporal.weekDecision,
    );
  }
  if (temporal.substitution !== null && !temporal.isTransferredIn) {
    recordStep(recorder, 'temporal.substitution', { from: temporal.dayFile, to: temporal.substitution });
  }
  const office = temporal.office;
  if (office?.isAdventFeriaRaised === true)
    recordStep(recorder, adventFeriaRuleOf(date), { file: office.file });
  if (office?.monthWeek != null) {
    recordStep(
      recorder,
      'officestring.month-week',
      { file: office.file, monthWeek: office.monthWeek },
      office.monthWeekDecision,
    );
  }
}

function recordSanctoralSteps(recorder: ExplanationRecorder, sanctoral: SanctoralCandidate): void {
  if (sanctoral.keyDecision !== null) {
    recordStep(
      recorder,
      'calendar.leap-year-sanctoral-key',
      { key: sanctoral.sanctoralKey },
      sanctoral.keyDecision,
    );
  }
  if (sanctoral.arrivalDecision !== null) {
    const files = sanctoral.calendarFiles.join(', ');
    recordStep(recorder, 'transfer.arrival-day-commemorations', { files }, sanctoral.arrivalDecision);
  }
  const away = sanctoral.transferredAway;
  if (away !== null) {
    const parameters = { file: away.file, destination: away.destination };
    recordStep(recorder, 'transfer.transferred-away', parameters, away.decision);
  }
  if (sanctoral.isLeapYearGuardApplied) recordStep(recorder, 'sanctoral.leap-year-matthias-guard', {});
  if (sanctoral.lentOctaveRemoved !== null) {
    recordStep(recorder, 'sanctoral.lent-octave-removed', { file: sanctoral.lentOctaveRemoved });
  }
}

/**
 * Candidats du calendrier d'un jour, dans un domaine (`occurrence`, `hc` l. 101-266).
 * @param date Date acceptée (1583 à 4099).
 * @param domain `horas` (office, Laudes) ou `missa` (messe 1).
 * @param data Instantané du calendrier.
 * @param decisions Réglages et carnet du calcul.
 * @param reading Moment d'où ce jour est vu, et lecture des semaines du mois (heures de l'office, lots L6 et L7).
 * @throws RangeError si la date n'est pas acceptée.
 */
export function computeCalendarCandidates(
  date: CivilDate,
  domain: TextDomain,
  data: CalendarData,
  decisions: DecisionContext,
  reading: HourReading = {},
): CalendarCandidates {
  const input: OfficeStringInput = {
    data,
    domain,
    date,
    conditions: createHeaderConditionContext(date, domain),
    decisions,
    ...reading,
  };
  const transfer = computeDayTransfer(date, decisions);
  const temporal = computeTemporalCandidate(transfer, input);
  const sanctoral = computeSanctoralCandidate(transfer, temporal, input);
  recordTransferSteps(decisions.recorder, transfer);
  recordTemporalSteps(decisions.recorder, temporal, date);
  recordSanctoralSteps(decisions.recorder, sanctoral);
  return { ...reading, date, domain, transfer, temporal, sanctoral };
}
