// Jours où le moteur consulte les points de décision du calendrier (candidats, lot P09 ; occurrence,
// préséance et classe, lot P10), sur la base publique, 2020-2050, office et messe : égaux à appliesOn du
// registre (« dates » : mêmes jours ; « examples » : ces jours en font partie ; « measured » :
// expectedCount, sous la politique de fidélité seulement, car une option peut changer le gagnant). Ce
// test garde la mention « vérifié » de l'ADR 0008 : la comparaison avec DO ne voit pas les
// confirmations, dont les options ne divergent jamais. Il contrôle aussi que chaque modèle de phrase des
// étapes notées reçoit ses paramètres, et qu'aucune étape ne contredit son modèle de phrase (côté dit ôté
// ou gardé, seuil du samedi ; relecture de P10). Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeDayInDomain,
  convertDayOfYearToDate,
  countDaysInYear,
  createExplanationRecorder,
  formatCivilDate,
  getRubricDecision,
  getRuleCatalogueEntry,
  hasDecisionPoint,
  listAppliedDecisions,
  listRecordedSteps,
  type DayInDomain,
  type EngineSettings,
  type ExplanationStep,
  type RubricDecisionId,
} from '@vigilia/liturgy-engine';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const data = readCalendarData(database.rows);

/**
 * Décisions que consulte `computeDayInDomain` (lots P09 et P10). Un lot qui en ajoute une au calendrier
 * d'un jour l'ajoute ici.
 */
const CALENDAR_DECISIONS: readonly RubricDecisionId[] = [
  'holyNamePlacement',
  'leapYearFeasts',
  'twentyThreeSundaysAfterPentecost',
  'septemberEmberDays',
  'annunciationAndJosephAfterEaster',
  'transferArrivalDayCommemorations',
  'lordsFeastOnSundayCommemoration',
  'carmelOnSaturday',
  'purificationOnPreLentSunday',
  'allSoulsOnSunday',
  'vigilsOmitted',
  'missionSundayCollect',
  // Lot P10.
  'holyNameSundayJanuary5Commemoration',
  'saturdayJanuary12Office',
  'saturdayOfOurLadyInChristmastide',
  'christmasOctaveSundayCommemoration',
  'holyFamilyJanuary13Sunday',
  'lordsFeastsList',
  'immaculateOnAdventSunday',
  'ascensionVigilMassRank',
  'saturdayOfficeClass',
];

/** Réglages des passes : fidélité, réglage courant, et l'autre option d'annunciationAndJosephAfterEaster. */
const SETTINGS: readonly (readonly [string, EngineSettings])[] = [
  ['divinum-officium', { policy: 'divinum-officium', overrides: {} }],
  ['current', { policy: 'current', overrides: {} }],
  [
    'current, joseph-first',
    { policy: 'current', overrides: { annunciationAndJosephAfterEaster: 'joseph-first' } },
  ],
];

type DomainDays = { readonly horas: Set<string>; readonly missa: Set<string> };

/** Paramètres d'un modèle de phrase (« {key} ») absents de l'étape. */
function listMissingParameters(step: ExplanationStep): string[] {
  const names = [...getRuleCatalogueEntry(step.ruleId).summary.matchAll(/\{(\w+)\}/gu)].map(
    (match) => match[1]!,
  );
  return names.filter((name) => !Object.hasOwn(step.parameters, name));
}

/**
 * Côté de l'occurrence que le modèle de phrase d'une règle dit ôté (`isRemoved`) ou gardé ; seuil du
 * samedi. Même table que `liturgy-engine/test/support/liturgical-day.ts`.
 */
const REMOVAL_RULES: Readonly<Record<string, readonly ['temporal' | 'sanctoral', boolean]>> = {
  'occurrence.c1-sanctoral-under-major-temporal': ['sanctoral', true],
  'occurrence.c3-vigil-on-sunday': ['sanctoral', true],
  'occurrence.c4-octave-day-outside-christmas': ['sanctoral', true],
  'occurrence.c5-sanctoral-on-sunday': ['sanctoral', true],
  'occurrence.c5-holy-name-saint-kept': ['sanctoral', false],
  'occurrence.b1-temporal-under-major-feast': ['temporal', true],
  'occurrence.b2-sunday-under-lords-feast': ['temporal', true],
  'occurrence.b2-sunday-kept': ['temporal', false],
};
const SATURDAY_RULES: Readonly<Record<string, boolean>> = {
  'occurrence.saturday-of-our-lady': true,
  'occurrence.saturday-of-our-lady-january-12': false,
};

/** Étapes que l'état de l'occurrence contredit (sanctoral remplacé à Noël après les retraits : non jugé). */
function listPhraseContradictions(day: DayInDomain, steps: readonly ExplanationStep[]): string[] {
  const { state } = day.occurrence;
  const isReplaced = steps.some((step) => step.ruleId === 'occurrence.christmas-octave-sunday');
  return steps.flatMap(({ ruleId }) => {
    const [side, isRemoved] = REMOVAL_RULES[ruleId] ?? [null, false];
    const removalProblem =
      side !== null && !(side === 'sanctoral' && isReplaced) && (state[side].file === null) !== isRemoved;
    const isBelow = SATURDAY_RULES[ruleId];
    const saturdayProblem = isBelow !== undefined && state.sanctoral.value < 1.4 !== isBelow;
    return removalProblem || saturdayProblem ? [ruleId] : [];
  });
}

/** Jours de consultation de chaque décision, et problèmes de paramètres, sur 2020-2050. */
function measureConsultedDays(settings: EngineSettings) {
  const consulted = new Map<string, DomainDays>();
  const parameterProblems = new Set<string>();
  const phraseProblems = new Set<string>();
  for (let year = 2020; year <= 2050; year += 1) {
    for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
      const date = convertDayOfYearToDate(year, dayOfYear);
      for (const domain of ['horas', 'missa'] as const) {
        const recorder = createExplanationRecorder();
        const day = computeDayInDomain(date, domain, data, { settings, recorder });
        const steps = listRecordedSteps(recorder);
        for (const ruleId of listPhraseContradictions(day, steps)) {
          phraseProblems.add(`${formatCivilDate(date)} ${domain} ${ruleId}`);
        }
        for (const decision of listAppliedDecisions(recorder)) {
          const days = consulted.get(decision.decisionId) ?? { horas: new Set(), missa: new Set() };
          days[domain].add(formatCivilDate(date));
          consulted.set(decision.decisionId, days);
        }
        for (const step of steps) {
          for (const name of listMissingParameters(step)) parameterProblems.add(`${step.ruleId} {${name}}`);
        }
      }
    }
  }
  return { consulted, parameterProblems: [...parameterProblems], phraseProblems: [...phraseProblems] };
}

/** Vrai si la décision doit être consultée au moins une fois en 2020-2050. */
function isExpectedToBeConsulted(id: RubricDecisionId): boolean {
  const { appliesOn } = getRubricDecision(id);
  return appliesOn.kind === 'measured' ? appliesOn.expectedCount !== 0 : appliesOn.dates.length > 0;
}

/** Compare les jours consultés d'un domaine à appliesOn. */
function expectDays(id: RubricDecisionId, days: readonly string[], isFidelity: boolean, label: string): void {
  const { appliesOn } = getRubricDecision(id);
  if (appliesOn.kind === 'measured') {
    if (isFidelity || appliesOn.expectedCount === 0) expect(days.length, label).toBe(appliesOn.expectedCount);
  } else if (appliesOn.kind === 'examples') {
    expect(days, label).toEqual(expect.arrayContaining([...appliesOn.dates]));
  } else expect(days, label).toEqual([...appliesOn.dates].sort());
}

describe('jours de consultation des décisions du calendrier, 2020-2050', () => {
  test('chaque décision de la liste a son point de décision écrit', () => {
    for (const id of CALENDAR_DECISIONS) expect(hasDecisionPoint(id), id).toBe(true);
  });

  test.each(SETTINGS)(
    '%s : égaux à appliesOn, aux deux domaines ; chaque phrase a ses paramètres et dit vrai',
    (name, settings) => {
      const { consulted, parameterProblems, phraseProblems } = measureConsultedDays(settings);
      expect([...consulted.keys()].sort()).toEqual(CALENDAR_DECISIONS.filter(isExpectedToBeConsulted).sort());
      for (const id of CALENDAR_DECISIONS) {
        for (const domain of ['horas', 'missa'] as const) {
          const days = [...(consulted.get(id)?.[domain] ?? [])].sort();
          expectDays(id, days, name === 'divinum-officium', `${id} ${domain}`);
        }
        const sorted = (days?: Set<string>) => [...(days ?? [])].sort();
        expect(sorted(consulted.get(id)?.horas), `${id} : mêmes jours aux deux domaines`).toEqual(
          sorted(consulted.get(id)?.missa),
        );
      }
      expect(parameterProblems).toEqual([]);
      expect(phraseProblems).toEqual([]);
    },
    120_000,
  );
});
