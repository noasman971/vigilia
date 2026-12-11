// Couleur liturgique (lot P14) sur la base publique, 2020-2050 : jours où l'office (`computeLiturgicalDay`)
// et la messe (`planMass`) consultent les points de décision de la couleur, égaux à appliesOn du registre
// (« measured » : expectedCount, sous la politique de fidélité ; les options de la préséance de la messe
// peuvent changer le gagnant sous current). Chaque étape de la couleur reçoit ses paramètres ; chaque
// office a une couleur. Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeLiturgicalDay,
  convertDayOfYearToDate,
  countDaysInYear,
  formatCivilDate,
  getRubricDecision,
  getRuleCatalogueEntry,
  hasDecisionPoint,
  planMass,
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

/** Décisions de la couleur (lot P14 ; quatre de plus à sa relecture). */
const COLOR_DECISIONS: readonly RubricDecisionId[] = [
  'roseVestments',
  'dayColorSource',
  'triduumOfficeColor',
  'easterVigilMassColor',
  'pentecostVigilOfficeColor',
  'sacredHeartColor',
  'dedicationFeasts',
  'trinityAndCorpusChristiColor',
];

const SETTINGS: readonly (readonly [string, EngineSettings])[] = [
  ['divinum-officium', { policy: 'divinum-officium', overrides: {} }],
  ['current', { policy: 'current', overrides: {} }],
];

/** Paramètres d'un modèle de phrase (« {key} ») absents d'une étape de la couleur. */
function listMissingParameters(step: ExplanationStep): string[] {
  if (!step.ruleId.startsWith('color.')) return [];
  const names = [...getRuleCatalogueEntry(step.ruleId).summary.matchAll(/\{(\w+)\}/gu)].map(
    (match) => match[1]!,
  );
  return names.filter((name) => !Object.hasOwn(step.parameters, name));
}

/** Jours de consultation, problèmes de paramètres et jours sans couleur d'office, sur 2020-2050. */
function measureColorDays(settings: EngineSettings) {
  const consulted = new Map<string, Set<string>>();
  const problems = new Set<string>();
  for (let year = 2020; year <= 2050; year += 1) {
    for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
      const date = convertDayOfYearToDate(year, dayOfYear);
      const day = computeLiturgicalDay(date, data, settings);
      const plan = planMass(date, data, settings);
      if (day.color === null) problems.add(`${formatCivilDate(date)} : office sans couleur`);
      const explanations = [day.explanation, ...plan.masses.map((mass) => mass.explanation)];
      for (const decision of explanations.flatMap((item) => item.decisions)) {
        if (!(COLOR_DECISIONS as readonly string[]).includes(decision.decisionId)) continue;
        const days = consulted.get(decision.decisionId) ?? new Set();
        consulted.set(decision.decisionId, days.add(formatCivilDate(date)));
      }
      for (const step of explanations.flatMap((item) => item.steps)) {
        for (const name of listMissingParameters(step)) problems.add(`${step.ruleId} {${name}}`);
      }
    }
  }
  return { consulted, problems: [...problems] };
}

describe('jours de consultation des décisions de la couleur, 2020-2050', () => {
  test('chaque décision de la liste a son point de décision écrit', () => {
    for (const id of COLOR_DECISIONS) expect(hasDecisionPoint(id), id).toBe(true);
  });

  test.each(SETTINGS)(
    '%s : égaux à appliesOn ; chaque étape a ses paramètres ; chaque office a une couleur',
    (name, settings) => {
      const { consulted, problems } = measureColorDays(settings);
      expect([...consulted.keys()].sort()).toEqual([...COLOR_DECISIONS].sort());
      for (const id of COLOR_DECISIONS) {
        const { appliesOn } = getRubricDecision(id);
        if (appliesOn.kind === 'measured' && name === 'divinum-officium') {
          expect(consulted.get(id)?.size, id).toBe(appliesOn.expectedCount);
        }
      }
      expect(problems).toEqual([]);
    },
    180_000,
  );
});
