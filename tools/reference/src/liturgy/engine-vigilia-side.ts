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
 * (occurrence de la messe, `massPrecedenceRanks`, `massNumbersShown`) vont à la première messe. Lot P13 :
 * propres de chaque messe (`composeMass`), lus dans la base comparée, et parties que la règle ajoute à
 * l'Ordo (sections `Prelude` et `PostMissam`) ; le plan du jour est gardé pour la composition de ses
 * messes (même date, mêmes réglages). Lot P14 : couleur de l'office (clé `color`)
 * et de chaque messe (clé `color`), sous la forme de `formatVestmentColor` (`violet-or-rose` quand le
 * rose est permis) ; leurs décisions vont dans les traces de l'office ou de la messe. Rang et titre
 * (clés `rank` et `title`) : lus dans l'occurrence, sans autre calcul. Phase 3 : ordinaire de chaque messe
 * (`composeOrdinary`, `engine-ordinary.ts`).
 */
import type { CalendarData, TextDomain, TextLookup } from '@vigilia/content-schema';
import {
  composeMass,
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
  type MassPlan,
  type PlannedMass,
} from '@vigilia/liturgy-engine';
import { describeEngineOrdinary } from './engine-ordinary.ts';
import { PROPER_SECTIONS, type ComparableValue, type MassKey, type OfficeKey } from './comparable-day.ts';
import type {
  AppliedDecisionTrace,
  VigiliaComposedMass,
  VigiliaMass,
  VigiliaOrdinary,
  VigiliaProperTexts,
  VigiliaSettings,
  VigiliaSide,
} from './vigilia-side.ts';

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

/** Rang et titre : `$main::rank` écrit par Perl, titre de [Rank] sans espaces de bord (`setheadline`). */
function describeHeadline(rank: number, rankLine: { readonly title: string } | null) {
  return { rank: String(rank), title: rankLine?.title.trim() ?? null };
}

/**
 * Clés de l'office calculées : temporal (P07), gagnant et classe (P10), mémoires de Laudes (P11),
 * couleur (P14), rang et titre.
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
    ...describeHeadline(day.precedence.rank, day.precedence.rankLine),
  };
}

/** Clés d'une messe du plan (lots P07, P11, P12, P14). Le rang est celui du jour, comme chez DO. */
function describeMassKeys(plan: MassPlan, mass: PlannedMass): Partial<Record<MassKey, ComparableValue>> {
  return {
    temporal: plan.temporalKey,
    winner: mass.file,
    massChoice: mass.choice,
    rankLine: mass.rankLine?.line ?? null,
    rule: mass.rule.lines,
    commune: mass.commune,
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
    ...describeHeadline(plan.day.precedence.rank, mass.rankLine),
  };
}

/** Dernier plan calculé (date et réglages), pour composer ses messes sans le recalculer. */
type PlanCache = { key: string; plan: MassPlan } | null;

/** Plan du jour, depuis le cache s'il a la même date et les mêmes réglages. */
function readPlan(cache: { last: PlanCache }, data: CalendarData, date: string, settings: VigiliaSettings) {
  const key = JSON.stringify([date, settings]);
  if (cache.last?.key === key) return cache.last.plan;
  const plan = planMass(parseCivilDate(date), data, parseEngineSettings(settings));
  cache.last = { key, plan };
  return plan;
}

/** Messes du plan du moteur. Chaque messe a ses traces ; celles du jour vont à la première. */
function describeEngineMasses(plan: MassPlan): VigiliaMass[] {
  const dayTraces = toTraces(plan.explanation.decisions);
  return plan.masses.map((mass, index) => {
    const own = toTraces(mass.explanation.decisions);
    return {
      massNumber: mass.massNumber,
      keys: describeMassKeys(plan, mass),
      appliedDecisions: index === 0 ? [...dayTraces, ...own] : own,
    };
  });
}

/**
 * Propres d'une messe du plan : chaque section de l'Ordo (`null` pour toutes si la messe est « Full
 * text »), et les deux parties que la règle ajoute, `null` quand elle ne les demande pas ; traces des
 * décisions de la composition (mémoires de la secrète et de la postcommunion).
 */
function composeEngineMass(
  plan: MassPlan,
  massNumber: number,
  input: { data: CalendarData; texts: TextLookup; settings: VigiliaSettings },
): VigiliaComposedMass {
  const composed = composeMass(
    plan,
    massNumber,
    input.data,
    input.texts,
    parseEngineSettings(input.settings),
  );
  const result: VigiliaProperTexts = {};
  for (const section of PROPER_SECTIONS) result[section] = null;
  for (const section of composed.sections) result[section.section] = section.text;
  result.Prelude = composed.prelude?.text ?? null;
  result.PostMissam = composed.postMissam?.text ?? null;
  return { texts: result, appliedDecisions: toTraces(composed.explanation.decisions) };
}

/** Ordinaire d'une messe du plan, et décisions de sa composition (celles de ses propres comprises). */
function composeEngineOrdinary(
  plan: MassPlan,
  massNumber: number,
  input: { data: CalendarData; texts: TextLookup; settings: VigiliaSettings },
): VigiliaOrdinary {
  const settings = parseEngineSettings(input.settings);
  const { texts, composed } = describeEngineOrdinary({ ...input, plan, massNumber, settings });
  return { texts, appliedDecisions: toTraces(composed.explanation.decisions) };
}

/**
 * Côté Vigilia du moteur : clés de l'office (temporal, gagnant, classe, mémoires de Laudes, couleur),
 * plan de chaque messe (`planMass`, couleur comprise), avec les traces des décisions, et ses propres
 * (`composeMass`) et son ordinaire (`composeOrdinary`).
 * @param data Instantané du calendrier (base de contenu au schéma 2).
 * @param texts Lecture des textes de la même base.
 */
export function createEngineVigiliaSide(data: CalendarData, texts: TextLookup): VigiliaSide {
  const cache: { last: PlanCache } = { last: null };
  return {
    description:
      "moteur (clé temporal, lot P07 ; candidats du calendrier, lot P09 ; gagnant et classe de l'office, lot P10 ; mémoires de Laudes et de la messe, lot P11 ; plan de la messe, lot P12 ; propres, lot P13 ; couleur, lot P14 ; parties ajoutées à l'Ordo, rang et titre ; ordinaire, phase 3)",
    computeDay: (date, settings) => {
      const office = computeTracedDay(data, date, 'horas', settings);
      const keys = describeOfficeKeys(date, office, data);
      return { keys, appliedDecisions: listTraces(office.context.recorder) };
    },
    planMass: (date, settings) => describeEngineMasses(readPlan(cache, data, date, settings)),
    composeMass: (date, massNumber, settings) =>
      composeEngineMass(readPlan(cache, data, date, settings), massNumber, { data, texts, settings }),
    composeOrdinary: (date, massNumber, settings) =>
      composeEngineOrdinary(readPlan(cache, data, date, settings), massNumber, { data, texts, settings }),
  };
}
