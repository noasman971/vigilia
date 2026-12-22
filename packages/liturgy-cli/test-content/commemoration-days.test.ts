// Jours où le moteur consulte les points de décision des commémoraisons (lot P11), sur la base publique,
// 2020-2050, Laudes et messe 1 : égaux à appliesOn du registre (« dates » : mêmes jours, réunion des deux ;
// « measured » : expectedCount, nombre de jours de la réunion, sous la politique de fidélité seulement).
// Répartition des mémoires de Laudes (0, 1, 2) : celle de l'oracle (lot P11). Chaque modèle de phrase des
// étapes notées reçoit ses paramètres. Grandes litanies d'un dimanche de IIe classe (relecture de P11) ;
// égalité de n. 91 le 14 avril 2079, Laudes et messe sous DO et sous la lecture écrite (second tour).
// Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeDayInDomain,
  computeLaudesCommemorations,
  computeMassCommemorations,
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
 * Décisions que consultent les mémoires de Laudes et de la messe (lot P11) ; `nonRubrica1960Condition` :
 * texte inclus du gagnant lu à la vigile de l'Ascension (relecture de P13).
 */
const COMMEMORATION_DECISIONS: readonly RubricDecisionId[] = [
  'seasonCommemoration',
  'commemorationOrder',
  'commemorationCountLowerClasses',
  'massCommemorationLimitChoice',
  'rogationsGreaterLitanies',
  'nonRubrica1960Condition',
];

const SETTINGS: readonly (readonly [string, EngineSettings])[] = [
  ['divinum-officium', { policy: 'divinum-officium', overrides: {} }],
  ['current', { policy: 'current', overrides: {} }],
];

/** Paramètres d'un modèle de phrase (« {key} ») absents d'une étape. */
function listMissingParameters(ruleId: Parameters<typeof getRuleCatalogueEntry>[0], parameters: object) {
  const names = [...getRuleCatalogueEntry(ruleId).summary.matchAll(/\{(\w+)\}/gu)].map((match) => match[1]!);
  return names.filter((name) => !Object.hasOwn(parameters, name)).map((name) => `${ruleId} {${name}}`);
}

/** Mémoires d'un jour, dans un domaine, et ce que le calcul a consulté et noté. */
function computeCommemorationDay(
  date: ReturnType<typeof convertDayOfYearToDate>,
  domain: 'horas' | 'missa',
  settings: EngineSettings,
) {
  const context = { settings, recorder: createExplanationRecorder() };
  const day = computeDayInDomain(date, domain, data, context);
  const before = listAppliedDecisions(context.recorder).length;
  const said =
    domain === 'horas'
      ? computeLaudesCommemorations(day, data, context)
      : computeMassCommemorations(day, 1, data, context);
  const decisions = listAppliedDecisions(context.recorder).slice(before);
  return { said, decisions, steps: listRecordedSteps(context.recorder) };
}

/** Jours de consultation (réunion des deux domaines), répartition des mémoires de Laudes, paramètres. */
function measureCommemorationDays(settings: EngineSettings) {
  const consulted = new Map<string, Set<string>>();
  const laudesCounts = [0, 0, 0, 0];
  const parameterProblems = new Set<string>();
  for (let year = 2020; year <= 2050; year += 1) {
    for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
      const date = convertDayOfYearToDate(year, dayOfYear);
      for (const domain of ['horas', 'missa'] as const) {
        const { said, decisions, steps } = computeCommemorationDay(date, domain, settings);
        if (domain === 'horas') laudesCounts[said.length] = (laudesCounts[said.length] ?? 0) + 1;
        for (const decision of decisions) {
          const days = consulted.get(decision.decisionId) ?? new Set<string>();
          consulted.set(decision.decisionId, days.add(formatCivilDate(date)));
        }
        for (const step of steps)
          listMissingParameters(step.ruleId, step.parameters).forEach((item) => parameterProblems.add(item));
      }
    }
  }
  return { consulted, laudesCounts, parameterProblems: [...parameterProblems] };
}

describe('jours de consultation des décisions des commémoraisons, 2020-2050 (Laudes, messe 1)', () => {
  test('chaque décision de la liste a son point de décision écrit', () => {
    for (const id of COMMEMORATION_DECISIONS) expect(hasDecisionPoint(id), id).toBe(true);
  });

  test.each(SETTINGS)(
    '%s : égaux à appliesOn ; chaque phrase a ses paramètres',
    (name, settings) => {
      const { consulted, laudesCounts, parameterProblems } = measureCommemorationDays(settings);
      const others = [...consulted.keys()].filter((id) => id !== 'septemberEmberDays');
      expect(
        others.every((id) => COMMEMORATION_DECISIONS.includes(id as RubricDecisionId)),
        others.join(', '),
      ).toBe(true);
      for (const id of COMMEMORATION_DECISIONS) {
        const days = [...(consulted.get(id) ?? [])].sort();
        const { appliesOn } = getRubricDecision(id);
        if (appliesOn.kind === 'measured') {
          if (name === 'divinum-officium' || appliesOn.expectedCount === 0) {
            expect(days.length, id).toBe(appliesOn.expectedCount);
          }
        } else if (appliesOn.kind === 'examples') {
          expect(days, id).toEqual(expect.arrayContaining([...appliesOn.dates]));
        } else expect(days, id).toEqual([...appliesOn.dates].sort());
      }
      if (name === 'divinum-officium') expect(laudesCounts).toEqual([7903, 3286, 134, 0]);
      expect(parameterProblems).toEqual([]);
    },
    120_000,
  );
});

describe('grandes litanies un dimanche de IIe classe (rogationsGreaterLitanies, option privileged)', () => {
  test('2021-04-25, messe 1 : S. Marc commémoré sous do ; litanies seules sous written-rubrics', () => {
    const date = convertDayOfYearToDate(2021, 115);
    expect(formatCivilDate(date)).toBe('2021-04-25');
    const listIds = (policy: EngineSettings['policy']) =>
      computeCommemorationDay(date, 'missa', { policy, overrides: {} }).said.map((item) => item.id);
    expect(listIds('divinum-officium')).toEqual(['Sancti/04-25']);
    expect(listIds('written-rubrics')).toEqual(['litaniae-majores']);
  });
});

describe('égalité de n. 91 départagée par les clés de chaque domaine (relecture de P11, second tour)', () => {
  test('2079-04-14, vendredi de la Passion : trois mémoires sous do ; sous written-rubrics, pas la même omise', () => {
    const date = convertDayOfYearToDate(2079, 104);
    expect(formatCivilDate(date)).toBe('2079-04-14');
    const said = (domain: 'horas' | 'missa', policy: EngineSettings['policy']) =>
      computeCommemorationDay(date, domain, { policy, overrides: {} }).said.map(
        (item) => `${item.id} ${item.key}`,
      );
    expect(said('horas', 'divinum-officium')).toEqual([
      'Sancti/04-14 7002',
      'Sancti/04-14t 8903',
      'Tempora/Quad5-5Feria#Commemoratio 9901',
    ]);
    expect(said('missa', 'divinum-officium')).toEqual([
      'Sancti/04-14 3600',
      'Tempora/Quad5-5Feria#Commemoratio 5002',
      'Sancti/04-14t 8001',
    ]);
    expect(said('horas', 'written-rubrics')).toEqual(['Sancti/04-14 7002', 'Sancti/04-14t 8903']);
    expect(said('missa', 'written-rubrics')).toEqual([
      'Sancti/04-14 3600',
      'Tempora/Quad5-5Feria#Commemoratio 5002',
    ]);
  });
});
