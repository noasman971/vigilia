/**
 * Côté Vigilia branché sur le moteur (`@vigilia/liturgy-engine`), pour la comparaison liturgique
 * (ADR 0008, section 8.3).
 *
 * Lot P07 : la clé `temporal` (office et messe). Lot P09 : les candidats du calendrier (transferts,
 * temporal, sanctoral) sont calculés chaque jour, pour l'office (Laudes) et pour la messe, sous les
 * réglages de la passe : leurs décisions passent dans les traces (jours de désaccord, attribution).
 * Lot P10 : occurrence, préséance et classe de l'office (clés `winner`, `classNumber`, `classLabel`) ;
 * l'occurrence de la messe est calculée aussi (rangs de `missa`), pour ses traces. Lot P11 : mémoires
 * de Laudes (clé `laudesCommemorations`) et de chaque messe (clé `commemorations`). Le nombre de
 * messes d'un jour dépend du gagnant (lot P12) : d'ici là, ce côté reprend les numéros de messe de
 * l'oracle (`borrowsMassNumbers`), et seules les familles de `FAMILIES_WITH_BORROWED_MASS_NUMBERS`
 * (`vigilia-side.ts`) peuvent être actives à la messe.
 */
import type { CalendarData, TextDomain } from '@vigilia/content-schema';
import {
  computeDayInDomain,
  computeLaudesCommemorations,
  computeMassCommemorations,
  computeTemporalKey,
  createExplanationRecorder,
  listAppliedDecisions,
  parseCivilDate,
  parseEngineSettings,
  type ExplanationRecorder,
} from '@vigilia/liturgy-engine';
import type { ComparableValue, OfficeKey } from './comparable-day.ts';
import type { AppliedDecisionTrace, VigiliaSettings, VigiliaSide } from './vigilia-side.ts';

type EngineDay = ReturnType<typeof computeDayInDomain>;
type DecisionContext = Parameters<typeof computeDayInDomain>[3];

/** Jour calculé dans un domaine, sous les réglages de la passe, et son contexte. */
type TracedDay = { readonly day: EngineDay; readonly context: DecisionContext };

/** Décisions consultées, dans la forme du comparateur. */
function listTraces(recorder: ExplanationRecorder): AppliedDecisionTrace[] {
  return listAppliedDecisions(recorder).map((decision) => ({
    decisionId: decision.decisionId,
    option: decision.option,
    outcomes: decision.outcomes,
    optionsDisagree: decision.optionsDisagree,
  }));
}

/**
 * Occurrence, préséance et classe d'un jour, dans un domaine, sous les réglages de la passe.
 * @throws RangeError si la date n'est pas acceptée ; Error si les réglages sont inconnus.
 */
function computeTracedDay(
  data: CalendarData,
  date: string,
  domain: TextDomain,
  settings: VigiliaSettings,
): TracedDay {
  const context = { settings: parseEngineSettings(settings), recorder: createExplanationRecorder() };
  return { day: computeDayInDomain(parseCivilDate(date), domain, data, context), context };
}

/** Clés de l'office calculées : temporal (P07), gagnant et classe (P10), mémoires de Laudes (P11). */
function describeOfficeKeys(
  date: string,
  office: TracedDay,
  data: CalendarData,
): Partial<Record<OfficeKey, ComparableValue>> {
  const { day, context } = office;
  return {
    temporal: computeTemporalKey(parseCivilDate(date), 'horas'),
    winner: day.precedence.winnerFile,
    classNumber: day.liturgicalClass.classNumber,
    classLabel: day.liturgicalClass.label,
    laudesCommemorations: computeLaudesCommemorations(day, data, context).map((item) => item.id),
  };
}

/**
 * Mémoires d'une messe, avec leurs décisions. Chaque messe a son carnet : ses traces vont à elle
 * (l'occurrence, commune aux messes, va à la première).
 */
function computeMassKeys(
  mass: TracedDay,
  massNumber: number,
  data: CalendarData,
): { commemorations: string[]; traces: AppliedDecisionTrace[] } {
  const context = { settings: mass.context.settings, recorder: createExplanationRecorder() };
  const said = computeMassCommemorations(mass.day, massNumber, data, context);
  return { commemorations: said.map((item) => item.id), traces: listTraces(context.recorder) };
}

/**
 * Côté Vigilia du moteur : clés `temporal`, `winner`, `classNumber`, `classLabel` de l'office ;
 * occurrence de l'office et de la messe (traces des décisions) ; numéros de messe empruntés à l'oracle.
 * @param data Instantané du calendrier (base de contenu au schéma 2).
 * @throws Error (à l'appel de `planMass`) si les numéros de messe de l'oracle ne sont pas passés.
 */
export function createEngineVigiliaSide(data: CalendarData): VigiliaSide {
  return {
    description:
      "moteur (clé temporal, lot P07 ; candidats du calendrier, lot P09 ; gagnant et classe de l'office, lot P10 ; mémoires de Laudes et de la messe, lot P11 ; numéros de messe de l'oracle)",
    borrowsMassNumbers: true,
    computeDay: (date, settings) => {
      const office = computeTracedDay(data, date, 'horas', settings);
      const keys = describeOfficeKeys(date, office, data);
      return { keys, appliedDecisions: listTraces(office.context.recorder) };
    },
    planMass: (date, settings, referenceMassNumbers) => {
      if (referenceMassNumbers === undefined || referenceMassNumbers.length === 0) {
        throw new Error(`Côté Vigilia : numéros de messe de l'oracle absents le ${date}.`);
      }
      const temporal = computeTemporalKey(parseCivilDate(date), 'missa');
      const mass = computeTracedDay(data, date, 'missa', settings);
      // L'occurrence ne dépend pas du numéro de la messe : ses traces vont à la première.
      const traces = listTraces(mass.context.recorder);
      return referenceMassNumbers.map((massNumber, index) => {
        const { commemorations, traces: own } = computeMassKeys(mass, massNumber, data);
        return {
          massNumber,
          keys: { temporal, commemorations },
          appliedDecisions: index === 0 ? [...traces, ...own] : own,
        };
      });
    },
    composeMass: () => ({}),
  };
}
