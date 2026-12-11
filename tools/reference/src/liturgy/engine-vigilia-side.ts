/**
 * Côté Vigilia branché sur le moteur (`@vigilia/liturgy-engine`), pour la comparaison liturgique
 * (ADR 0008, section 8.3).
 *
 * Lot P07 : la clé `temporal` (office et messe). Lot P09 : les candidats du calendrier (transferts,
 * temporal, sanctoral) sont calculés chaque jour, pour l'office (Laudes) et pour la messe, sous les
 * réglages de la passe : leurs décisions passent dans les traces (jours de désaccord, attribution).
 * Lot P10 : occurrence, préséance et classe de l'office (clés `winner`, `classNumber`, `classLabel`) ;
 * l'occurrence de la messe est calculée aussi (rangs de `missa`), pour ses traces. Lot P11 : mémoires
 * de Laudes (clé `laudesCommemorations`) et de chaque messe (clé `commemorations`). Lot P12 : plan de
 * la messe (`planMass`) ; le moteur calcule lui-même les messes du jour et leurs clés (formulaire,
 * Gloria, Credo, préface, canon, renvoi, dernier Évangile, couronnement, mémoires). Les traces du jour
 * (occurrence de la messe, `massPrecedenceRanks`, `massNumbersShown`) vont à la première messe.
 * Lot P14 : couleur de l'office (clé `color`) et de chaque messe (clé `color`), sous la forme de
 * `formatVestmentColor` (`violet-or-rose` quand le rose est permis) ; leurs décisions vont dans les
 * traces de l'office ou de la messe.
 */
import type { CalendarData, TextDomain } from '@vigilia/content-schema';
import {
  computeDayInDomain,
  computeLaudesCommemorations,
  computeOfficeColor,
  computeTemporalKey,
  createExplanationRecorder,
  formatVestmentColor,
  listAppliedDecisions,
  parseCivilDate,
  parseEngineSettings,
  planMass,
  type AppliedDecision,
  type ExplanationRecorder,
  type PlannedMass,
} from '@vigilia/liturgy-engine';
import type { ComparableValue, MassKey, OfficeKey } from './comparable-day.ts';
import type { AppliedDecisionTrace, VigiliaMass, VigiliaSettings, VigiliaSide } from './vigilia-side.ts';

type EngineDay = ReturnType<typeof computeDayInDomain>;
type DecisionContext = Parameters<typeof computeDayInDomain>[3];

/** Jour calculé dans un domaine, sous les réglages de la passe, et son contexte. */
type TracedDay = { readonly day: EngineDay; readonly context: DecisionContext };

/** Décisions consultées, dans la forme du comparateur. */
function listTraces(recorder: ExplanationRecorder): AppliedDecisionTrace[] {
  return toTraces(listAppliedDecisions(recorder));
}

function toTraces(decisions: readonly AppliedDecision[]): AppliedDecisionTrace[] {
  return decisions.map((decision) => ({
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

/**
 * Clés de l'office calculées : temporal (P07), gagnant et classe (P10), mémoires de Laudes (P11),
 * couleur (P14).
 */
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
    color: formatVestmentColor(computeOfficeColor(day, context)),
  };
}

/** Clés d'une messe du plan (lots P07, P11, P12, P14). */
function describeMassKeys(temporal: string, mass: PlannedMass): Partial<Record<MassKey, ComparableValue>> {
  return {
    temporal,
    winner: mass.file,
    gloria: mass.gloria,
    credo: mass.credo,
    isFullText: mass.isFullText,
    preface: mass.preface,
    communicantes: mass.communicantes,
    hancIgitur: mass.hancIgitur,
    dismissal: mass.dismissal,
    lastGospel: mass.lastGospel,
    coronatio: mass.coronation !== null,
    commemorations: mass.commemorations.map((item) => item.id),
    color: formatVestmentColor(mass.color),
  };
}

/** Messes du plan du moteur. Chaque messe a ses traces ; celles du jour vont à la première. */
function planEngineMasses(data: CalendarData, date: string, settings: VigiliaSettings): VigiliaMass[] {
  const plan = planMass(parseCivilDate(date), data, parseEngineSettings(settings));
  const dayTraces = toTraces(plan.explanation.decisions);
  return plan.masses.map((mass, index) => {
    const own = toTraces(mass.explanation.decisions);
    return {
      massNumber: mass.massNumber,
      keys: describeMassKeys(plan.temporalKey, mass),
      appliedDecisions: index === 0 ? [...dayTraces, ...own] : own,
    };
  });
}

/**
 * Côté Vigilia du moteur : clés de l'office (temporal, gagnant, classe, mémoires de Laudes, couleur) et
 * plan de chaque messe (`planMass`, couleur comprise), avec les traces des décisions.
 * @param data Instantané du calendrier (base de contenu au schéma 2).
 */
export function createEngineVigiliaSide(data: CalendarData): VigiliaSide {
  return {
    description:
      "moteur (clé temporal, lot P07 ; candidats du calendrier, lot P09 ; gagnant et classe de l'office, lot P10 ; mémoires de Laudes et de la messe, lot P11 ; plan de la messe, lot P12 ; couleur, lot P14)",
    computeDay: (date, settings) => {
      const office = computeTracedDay(data, date, 'horas', settings);
      const keys = describeOfficeKeys(date, office, data);
      return { keys, appliedDecisions: listTraces(office.context.recorder) };
    },
    planMass: (date, settings) => planEngineMasses(data, date, settings),
    composeMass: () => ({}),
  };
}
