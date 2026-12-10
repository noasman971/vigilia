// Jours où le moteur consulte les points de décision du calendrier (lot P09), sur la base publique,
// 2020-2050, office et messe : égaux à appliesOn du registre (« dates » : mêmes jours ; « measured » :
// expectedCount). Ce test garde la mention « vérifié » de l'ADR 0008 (relecture de P09) : la
// comparaison avec DO ne voit pas les confirmations, dont les options ne divergent jamais. Il contrôle
// aussi que chaque modèle de phrase des étapes notées reçoit ses paramètres. Exige
// content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeCalendarCandidates,
  convertDayOfYearToDate,
  countDaysInYear,
  createExplanationRecorder,
  formatCivilDate,
  getRubricDecision,
  getRuleCatalogueEntry,
  hasDecisionPoint,
  listAppliedDecisions,
  listRecordedSteps,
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
 * Décisions que consulte `computeCalendarCandidates` (lot P09). Un lot qui en ajoute une au calendrier
 * d'un jour l'ajoute ici.
 */
const CALENDAR_CANDIDATE_DECISIONS: readonly RubricDecisionId[] = [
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
];

/**
 * Jours d'`appliesOn` que consultera un lot suivant, avec la raison. `vigilsOmitted` : les vigiles du
 * 28 juin et du 9 août un dimanche sont ôtées par la branche c3 de l'occurrence (lot P10), pas par les
 * tables de transfert.
 */
const CONSULTED_BY_LATER_LOTS: Partial<Record<RubricDecisionId, (date: string) => boolean>> = {
  vigilsOmitted: (date) => /-(?:06-28|08-09)$/u.test(date),
};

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

/** Jours de consultation de chaque décision, et problèmes de paramètres, sur 2020-2050. */
function measureConsultedDays(settings: EngineSettings) {
  const consulted = new Map<string, DomainDays>();
  const parameterProblems = new Set<string>();
  for (let year = 2020; year <= 2050; year += 1) {
    for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
      const date = convertDayOfYearToDate(year, dayOfYear);
      for (const domain of ['horas', 'missa'] as const) {
        const recorder = createExplanationRecorder();
        computeCalendarCandidates(date, domain, data, { settings, recorder });
        for (const decision of listAppliedDecisions(recorder)) {
          const days = consulted.get(decision.decisionId) ?? { horas: new Set(), missa: new Set() };
          days[domain].add(formatCivilDate(date));
          consulted.set(decision.decisionId, days);
        }
        for (const step of listRecordedSteps(recorder)) {
          for (const name of listMissingParameters(step)) parameterProblems.add(`${step.ruleId} {${name}}`);
        }
      }
    }
  }
  return { consulted, parameterProblems: [...parameterProblems] };
}

/** Jours attendus d'une décision au lot P09 : dates d'appliesOn, sauf celles d'un lot suivant. */
function describeExpectedDays(id: RubricDecisionId) {
  const { appliesOn } = getRubricDecision(id);
  if (appliesOn.kind === 'measured') return { count: appliesOn.expectedCount };
  const isLater = CONSULTED_BY_LATER_LOTS[id] ?? (() => false);
  return { dates: appliesOn.dates.filter((date) => !isLater(date)) };
}

describe('jours de consultation des décisions du calendrier, 2020-2050', () => {
  test('chaque décision de la liste a son point de décision écrit', () => {
    for (const id of CALENDAR_CANDIDATE_DECISIONS) expect(hasDecisionPoint(id), id).toBe(true);
  });

  test.each(SETTINGS)(
    '%s : égaux à appliesOn, aux deux domaines ; chaque phrase a ses paramètres',
    (_name, settings) => {
      const { consulted, parameterProblems } = measureConsultedDays(settings);
      expect([...consulted.keys()].sort()).toEqual([...CALENDAR_CANDIDATE_DECISIONS].sort());
      for (const id of CALENDAR_CANDIDATE_DECISIONS) {
        const expected = describeExpectedDays(id);
        for (const domain of ['horas', 'missa'] as const) {
          const days = [...(consulted.get(id)?.[domain] ?? [])].sort();
          if ('count' in expected) expect(days.length, `${id} ${domain}`).toBe(expected.count);
          else expect(days, `${id} ${domain}`).toEqual([...expected.dates].sort());
        }
        const sorted = (days?: Set<string>) => [...(days ?? [])].sort();
        expect(sorted(consulted.get(id)?.horas), `${id} : mêmes jours aux deux domaines`).toEqual(
          sorted(consulted.get(id)?.missa),
        );
      }
      expect(parameterProblems).toEqual([]);
    },
    30_000,
  );
});
