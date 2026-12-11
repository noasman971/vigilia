/**
 * Contrôles de la comparaison qui lisent le registre des décisions (ADR 0008, sections 7.5 et 8.7 ;
 * lot P08) :
 * - catégorie d'un écart attribué : `owner-decision` tant qu'une de ses décisions n'est pas prise
 *   (`provisional`), `documented-choice` quand toutes le sont (`decided`) ;
 * - `decisionDisagreements` : seulement les décisions à `disagreesOn` non nul dont le point de décision
 *   est écrit ; les autres sont « non mesurées », sans échec ;
 * - traces : décision ou option inconnue, issues qui ne sont pas une par option du registre ou
 *   `optionsDisagree` qui ne les suit pas, décision sans point de décision écrit, option autre que
 *   celle de la politique de la passe (`do` pour la fidélité, réglage courant pour `current`) ;
 * - jours de désaccord, sur la passe de fidélité (le registre a été mesuré sur le comportement de DO) :
 *   liste exacte pour `dates` (dans l'intervalle comparé, hors des jours ôtés), jamais de désaccord
 *   pour `null` (dans aucune passe). Pour `measured`, le nombre est contrôlé par les nombres attendus ;
 *   un écart avec le nombre écrit au registre n'est qu'un avertissement (le registre est à relire). Des
 *   jours différents sous `current` (chemin changé par d'autres réglages) : avertissement ;
 * - `liturgy-classifications.json` : `decisionId` inconnu, `owner-decision` sur une décision prise.
 */
import {
  DIVINUM_OFFICIUM_OPTION,
  countDecisionDisagreements,
  type AttributedDifference,
  type DecisionDisagreementCounts,
} from './decision-disagreements.ts';
import type { DecisionRegisterView, DecisionView } from './decision-register-view.ts';
import type { LiturgyClassifications } from './liturgy-classifications.ts';
import type { AppliedDecisionTrace } from './vigilia-side.ts';

/** Traces d'une passe, par date. */
type TracesByDate = ReadonlyMap<string, readonly AppliedDecisionTrace[]>;

/** Catégorie d'un écart attribué à des décisions. */
export type AttributionCategory = 'owner-decision' | 'documented-choice';

/** Un écart de la passe des réglages, ses décisions et sa catégorie (`null` : sans décision). */
export type CategorizedDifference = AttributedDifference & { category: AttributionCategory | null };

/** Mesure par décision, et décisions non mesurées (point de décision pas encore écrit). */
export type DecisionMeasurement = {
  counts: Record<string, DecisionDisagreementCounts>;
  unmeasured: string[];
};

/** Intervalle comparé et jours ôtés, pour contrôler les jours de désaccord. */
export type DecisionDayScope = { first: string; last: string; excludedDates: ReadonlySet<string> };

/** Intervalle du registre : `disagreesOn` y compte ses jours. */
const REGISTER_RANGE = { first: '2020-01-01', last: '2050-12-31' } as const;

function sortById(view: DecisionRegisterView): DecisionView[] {
  return [...view.values()].sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
}

/**
 * Catégorie d'un écart attribué.
 * @param view Registre.
 * @param decisionIds Décisions de l'écart.
 */
export function categorizeAttribution(
  view: DecisionRegisterView,
  decisionIds: readonly string[],
): AttributionCategory | null {
  if (decisionIds.length === 0) return null;
  const isDecided = (id: string) => view.get(id)?.state === 'decided';
  return decisionIds.every(isDecided) ? 'documented-choice' : 'owner-decision';
}

/**
 * Catégorie de chaque écart attribué.
 * @param view Registre.
 * @param attributed Écarts de la passe des réglages, avec leurs décisions.
 */
export function categorizeDifferences(
  view: DecisionRegisterView,
  attributed: readonly AttributedDifference[],
): CategorizedDifference[] {
  return attributed.map((item) => ({ ...item, category: categorizeAttribution(view, item.decisionIds) }));
}

/**
 * Nombres de `decisionDisagreements` : une entrée par décision à `disagreesOn` non nul dont le point de
 * décision est écrit (0 si elle n'a pas divergé) ; les autres sont rendues non mesurées.
 * @param view Registre.
 * @param tracesByDate Traces de la passe de fidélité : jours de désaccord comptés sur le chemin de DO,
 *   comme le registre (`checkDisagreementDays`).
 * @param attributed Écarts attribués (passe des réglages).
 */
export function measureDecisionDisagreements(
  view: DecisionRegisterView,
  tracesByDate: TracesByDate,
  attributed: readonly AttributedDifference[],
): DecisionMeasurement {
  const all = countDecisionDisagreements(tracesByDate, attributed);
  const measurement: DecisionMeasurement = { counts: {}, unmeasured: [] };
  for (const decision of sortById(view)) {
    if (decision.disagreesOn === null) continue;
    if (!decision.hasDecisionPoint) measurement.unmeasured.push(decision.id);
    else
      measurement.counts[decision.id] = all[decision.id] ?? {
        optionsDisagreeDays: 0,
        attributedDifferences: 0,
      };
  }
  return measurement;
}

/**
 * Jours où les options de chaque décision divergent, triés.
 * @param tracesByDate Traces d'une passe.
 */
export function listDisagreeingDates(tracesByDate: TracesByDate): Map<string, string[]> {
  const days = new Map<string, string[]>();
  for (const date of [...tracesByDate.keys()].sort()) {
    const traces = tracesByDate.get(date) ?? [];
    const ids = new Set(traces.filter((trace) => trace.optionsDisagree).map((trace) => trace.decisionId));
    for (const id of ids) days.set(id, [...(days.get(id) ?? []), date]);
  }
  return days;
}

/**
 * Problème des issues d'une trace : une issue par option du registre (l'attribution compare l'issue
 * prise à celle de `do`), et `optionsDisagree` vrai si et seulement si deux issues diffèrent.
 */
function describeTraceOutcomeProblem(
  decision: DecisionView,
  trace: AppliedDecisionTrace,
  pass: string,
): string | null {
  const received = Object.keys(trace.outcomes).sort().join(', ') || 'aucune';
  const expected = [...decision.options].sort().join(', ');
  if (received !== expected) {
    return `issues de la trace (${pass}) : ${trace.decisionId} donne ${received}, attendu ${expected}`;
  }
  const outcomesDisagree = new Set(Object.values(trace.outcomes)).size > 1;
  if (outcomesDisagree === trace.optionsDisagree) return null;
  return `optionsDisagree ne suit pas les issues de la trace (${pass}) : ${trace.decisionId}`;
}

function describeTraceProblem(
  view: DecisionRegisterView,
  role: 'fidelity' | 'settings',
  trace: AppliedDecisionTrace,
): string | null {
  const decision = view.get(trace.decisionId);
  const pass = `passe ${role === 'fidelity' ? 'de fidélité' : 'des réglages'}`;
  if (decision === undefined) return `décision inconnue dans les traces (${pass}) : ${trace.decisionId}`;
  if (!decision.options.includes(trace.option)) {
    return `option inconnue dans les traces (${pass}) : ${trace.decisionId}=${trace.option}`;
  }
  const outcomeProblem = describeTraceOutcomeProblem(decision, trace, pass);
  if (outcomeProblem !== null) return outcomeProblem;
  if (!decision.hasDecisionPoint) {
    return `décision consultée sans point de décision écrit (DECISION_POINTS_PENDING, ou hors de la phase 2) : ${trace.decisionId}`;
  }
  const expected = role === 'fidelity' ? DIVINUM_OFFICIUM_OPTION : decision.currentOption;
  if (trace.option === expected) return null;
  return `option ${trace.option} prise par ${trace.decisionId} (${pass}, attendu ${expected})`;
}

/**
 * Problèmes des traces des deux passes jugées, une phrase par problème (avec son nombre de jours).
 * @param view Registre.
 * @param passes Traces de la passe de fidélité et de la passe des réglages.
 */
export function listDecisionTraceProblems(
  view: DecisionRegisterView,
  passes: { fidelity: TracesByDate; settings: TracesByDate },
): string[] {
  // Un même problème peut venir des deux passes, le même jour : les jours sont comptés une fois.
  const datesByProblem = new Map<string, Set<string>>();
  for (const role of ['fidelity', 'settings'] as const) {
    for (const [date, traces] of passes[role]) {
      for (const trace of traces) {
        const problem = describeTraceProblem(view, role, trace);
        if (problem === null) continue;
        datesByProblem.set(problem, (datesByProblem.get(problem) ?? new Set()).add(date));
      }
    }
  }
  return [...datesByProblem].map(([problem, dates]) => {
    const sorted = [...dates].sort();
    return `${problem} (${sorted.length} jour(s), premier ${sorted[0]})`;
  });
}

function compareDayLists(id: string, expected: readonly string[], measured: readonly string[]): string[] {
  const expectedSet = new Set(expected);
  const measuredSet = new Set(measured);
  return [
    ...expected
      .filter((date) => !measuredSet.has(date))
      .map((date) => `jour de disagreesOn où les options de ${id} ne divergent pas : ${date}`),
    ...measured
      .filter((date) => !expectedSet.has(date))
      .map((date) => `jour où les options de ${id} divergent, absent de disagreesOn : ${date}`),
  ];
}

function isRegisterRange(scope: DecisionDayScope): boolean {
  return (
    scope.first === REGISTER_RANGE.first &&
    scope.last === REGISTER_RANGE.last &&
    scope.excludedDates.size === 0
  );
}

/** Jours de désaccord d'une décision dans chaque passe (dates triées). */
type DecisionDaysByPass = { fidelity: readonly string[]; settings: readonly string[] };

function describeDayCount(dates: readonly string[]): string {
  return dates.length === 0 ? 'aucun' : `${dates.length} jour(s), premier ${dates[0]}`;
}

/** Problème d'une décision à `disagreesOn: null` : « jamais de divergence » vaut pour les deux passes. */
function describeNullDisagreement(id: string, byPass: DecisionDaysByPass, scope: DecisionDayScope): string[] {
  const days = [...new Set([...byPass.fidelity, ...byPass.settings])]
    .filter((date) => !scope.excludedDates.has(date))
    .sort();
  if (days.length === 0) return [];
  return [`options de ${id} divergentes alors que disagreesOn est null : ${describeDayCount(days)}`];
}

/**
 * Avertissement si les jours de désaccord diffèrent d'une passe à l'autre. Le registre est mesuré sur
 * le chemin de DO (passe de fidélité) ; sous `current`, les réglages d'autres décisions peuvent changer
 * le chemin du calcul, donc les jours où celle-ci est consultée ou diverge.
 */
function describePassDayDifference(
  id: string,
  byPass: DecisionDaysByPass,
  scope: DecisionDayScope,
): string[] {
  const isKept = (date: string) => !scope.excludedDates.has(date);
  const fidelity = new Set(byPass.fidelity.filter(isKept));
  const settings = new Set(byPass.settings.filter(isKept));
  const settingsOnly = [...settings].filter((date) => !fidelity.has(date)).sort();
  const fidelityOnly = [...fidelity].filter((date) => !settings.has(date)).sort();
  if (settingsOnly.length === 0 && fidelityOnly.length === 0) return [];
  return [
    `${id} : jours de désaccord différents sous current (d'autres réglages changent le chemin) : ` +
      `current seulement ${describeDayCount(settingsOnly)} ; divinum-officium seulement ${describeDayCount(fidelityOnly)}`,
  ];
}

/** Avertissement si le nombre mesuré (passe de fidélité, 2020-2050 entier) diffère du registre. */
function describeMeasuredCountDifference(
  decision: DecisionView,
  expectedCount: number | null,
  measured: readonly string[],
  scope: DecisionDayScope,
): string[] {
  if (expectedCount === null || !isRegisterRange(scope) || expectedCount === measured.length) return [];
  return [
    `${decision.id} : ${measured.length} jour(s) de désaccord mesuré(s), ${expectedCount} au registre (disagreesOn, measured) : relire l'entrée`,
  ];
}

/**
 * Problèmes et avertissements des jours de désaccord d'une décision dont le point est écrit. Le contrôle
 * se fait sur la passe de fidélité, comme le registre a été mesuré ; la passe des réglages n'ajoute que
 * des avertissements (sauf pour `disagreesOn: null`, jamais de divergence dans aucune passe).
 */
function checkDecisionDays(
  decision: DecisionView,
  byPass: DecisionDaysByPass,
  scope: DecisionDayScope,
): { problems: string[]; warnings: string[] } {
  const days = decision.disagreesOn;
  if (days === null) return { problems: describeNullDisagreement(decision.id, byPass, scope), warnings: [] };
  const kept = byPass.fidelity.filter((date) => !scope.excludedDates.has(date));
  const passWarnings = describePassDayDifference(decision.id, byPass, scope);
  if (days.kind === 'dates') {
    const inScope = (date: string) =>
      date >= scope.first && date <= scope.last && !scope.excludedDates.has(date);
    return {
      problems: compareDayLists(decision.id, days.dates.filter(inScope), kept),
      warnings: passWarnings,
    };
  }
  const countWarnings = describeMeasuredCountDifference(decision, days.expectedCount, kept, scope);
  return { problems: [], warnings: [...countWarnings, ...passWarnings] };
}

/**
 * Jours de désaccord de chaque décision dont le point est écrit, face à `disagreesOn`. Contrôlés sur la
 * passe de fidélité : `disagreesOn` a été établi sur le comportement de DO, et sous `current` les
 * réglages des autres décisions peuvent changer le chemin du calcul. Un écart entre les deux passes est
 * un avertissement.
 * @param view Registre.
 * @param passes Traces de la passe de fidélité et de la passe des réglages.
 * @param scope Intervalle comparé et jours ôtés.
 */
export function checkDisagreementDays(
  view: DecisionRegisterView,
  passes: { fidelity: TracesByDate; settings: TracesByDate },
  scope: DecisionDayScope,
): { problems: string[]; warnings: string[] } {
  const fidelity = listDisagreeingDates(passes.fidelity);
  const settings = listDisagreeingDates(passes.settings);
  const checks = sortById(view)
    .filter((decision) => decision.hasDecisionPoint)
    .map((decision) => {
      const byPass = { fidelity: fidelity.get(decision.id) ?? [], settings: settings.get(decision.id) ?? [] };
      return checkDecisionDays(decision, byPass, scope);
    });
  return {
    problems: checks.flatMap((check) => check.problems),
    warnings: checks.flatMap((check) => check.warnings),
  };
}

/**
 * Problèmes des décisions citées par `liturgy-classifications.json`.
 * @param view Registre.
 * @param classifications Classements.
 */
export function listClassificationDecisionProblems(
  view: DecisionRegisterView,
  classifications: LiturgyClassifications,
): string[] {
  return Object.entries(classifications).flatMap(([unit, classification]) => {
    const id = classification.decisionId;
    if (id === undefined) return [];
    const decision = view.get(id);
    if (decision === undefined)
      return [`décision inconnue dans liturgy-classifications.json : ${id} (${unit})`];
    if (classification.category !== 'owner-decision' || decision.state !== 'decided') return [];
    return [`owner-decision sur une décision déjà prise : ${id} (${unit})`];
  });
}
