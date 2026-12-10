/**
 * Côté Vigilia branché sur le moteur (`@vigilia/liturgy-engine`), pour la comparaison liturgique
 * (ADR 0008, section 8.3).
 *
 * Lot P07 : la clé `temporal` (office et messe). Lot P09 : les candidats du calendrier (transferts,
 * temporal, sanctoral) sont calculés chaque jour, pour l'office (Laudes) et pour la messe, sous les
 * réglages de la passe : leurs décisions passent dans les traces (jours de désaccord, attribution).
 * Lot P10 : occurrence, préséance et classe de l'office (clés `winner`, `classNumber`, `classLabel`) ;
 * l'occurrence de la messe est calculée aussi (rangs de `missa`), pour ses traces seulement. Le nombre
 * de messes d'un jour dépend du gagnant (lot P12) : d'ici là, ce côté reprend les numéros de messe de
 * l'oracle (`borrowsMassNumbers`), et seules les familles de `FAMILIES_WITH_BORROWED_MASS_NUMBERS`
 * (`vigilia-side.ts`) peuvent être actives à la messe.
 */
import type { CalendarData, TextDomain } from '@vigilia/content-schema';
import {
  computeDayInDomain,
  computeTemporalKey,
  createExplanationRecorder,
  listAppliedDecisions,
  parseCivilDate,
  parseEngineSettings,
} from '@vigilia/liturgy-engine';
import type { ComparableValue, OfficeKey } from './comparable-day.ts';
import type { AppliedDecisionTrace, VigiliaSettings, VigiliaSide } from './vigilia-side.ts';

/** Jour calculé dans un domaine, et décisions consultées, sous les réglages de la passe. */
type TracedDay = {
  readonly day: ReturnType<typeof computeDayInDomain>;
  readonly traces: AppliedDecisionTrace[];
};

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
  const day = computeDayInDomain(parseCivilDate(date), domain, data, context);
  const traces = listAppliedDecisions(context.recorder).map((decision) => ({
    decisionId: decision.decisionId,
    option: decision.option,
    outcomes: decision.outcomes,
    optionsDisagree: decision.optionsDisagree,
  }));
  return { day, traces };
}

/** Clés de l'office calculées : temporal (P07), gagnant et classe (P10). */
function describeOfficeKeys(
  date: string,
  day: TracedDay['day'],
): Partial<Record<OfficeKey, ComparableValue>> {
  return {
    temporal: computeTemporalKey(parseCivilDate(date), 'horas'),
    winner: day.precedence.winnerFile,
    classNumber: day.liturgicalClass.classNumber,
    classLabel: day.liturgicalClass.label,
  };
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
      "moteur (clé temporal, lot P07 ; candidats du calendrier, lot P09 ; gagnant et classe de l'office, lot P10 ; numéros de messe de l'oracle)",
    borrowsMassNumbers: true,
    computeDay: (date, settings) => {
      const office = computeTracedDay(data, date, 'horas', settings);
      return { keys: describeOfficeKeys(date, office.day), appliedDecisions: office.traces };
    },
    planMass: (date, settings, referenceMassNumbers) => {
      if (referenceMassNumbers === undefined || referenceMassNumbers.length === 0) {
        throw new Error(`Côté Vigilia : numéros de messe de l'oracle absents le ${date}.`);
      }
      const temporal = computeTemporalKey(parseCivilDate(date), 'missa');
      // L'occurrence ne dépend pas du numéro de la messe : ses traces vont à la première.
      const traces = computeTracedDay(data, date, 'missa', settings).traces;
      return referenceMassNumbers.map((massNumber, index) => ({
        massNumber,
        keys: { temporal },
        appliedDecisions: index === 0 ? traces : [],
      }));
    },
    composeMass: () => ({}),
  };
}
