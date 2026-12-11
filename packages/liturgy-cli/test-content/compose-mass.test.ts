// Composition des propres (lot P13) sur la base publique : chaque messe de 2026 se compose sans
// exception sous les deux politiques, dix sections chacune (aucune pour « Full text »), sans marque
// `⟦manquant` ; jours où la composition consulte `nonRubrica1960Condition` en 2020-2050 : égaux à
// appliesOn du registre (`measured`, politique de fidélité). Exige content/build/public.sqlite
// (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  composeMass,
  convertDayOfYearToDate,
  countDaysInYear,
  formatCivilDate,
  getRubricDecision,
  parseEngineSettings,
  planMass,
  PROPER_SECTIONS,
  type EngineSettings,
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
const texts = createTextLookup(database.rows);

const POLICIES: readonly (readonly [string, EngineSettings])[] = [
  ['divinum-officium', parseEngineSettings({ policy: 'divinum-officium' })],
  ['current', parseEngineSettings({ policy: 'current' })],
];

/** Jours d'une année. */
function listYearDays(year: number) {
  return Array.from({ length: countDaysInYear(year) }, (_, index) => convertDayOfYearToDate(year, index + 1));
}

/** Compose chaque messe d'un jour ; rend les problèmes trouvés et les décisions consultées. */
function composeDay(date: ReturnType<typeof convertDayOfYearToDate>, settings: EngineSettings) {
  const problems: string[] = [];
  const decisionIds: string[] = [];
  const plan = planMass(date, data, settings);
  for (const mass of plan.masses) {
    const composed = composeMass(plan, mass.massNumber, data, texts, settings);
    const expected = mass.isFullText ? [] : PROPER_SECTIONS;
    const label = `${formatCivilDate(date)} messe ${mass.massNumber}`;
    if (composed.sections.length !== expected.length)
      problems.push(`${label} : ${composed.sections.length} sections`);
    for (const section of composed.sections) {
      if (section.text.includes('⟦manquant'))
        problems.push(`${label} ${section.section} : marque « manquant »`);
    }
    decisionIds.push(...composed.explanation.decisions.map((decision) => decision.decisionId));
  }
  return { problems, decisionIds };
}

describe('composeMass sur la base publique', () => {
  test.each(POLICIES)(
    '2026, %s : chaque messe composée, sans marque « manquant »',
    (_name, settings) => {
      const problems = listYearDays(2026).flatMap((date) => composeDay(date, settings).problems);
      expect(problems).toEqual([]);
    },
    120_000,
  );

  test('nonRubrica1960Condition : jours consultés en 2020-2050 égaux à appliesOn', () => {
    const settings = POLICIES[0]![1];
    const days: string[] = [];
    for (let year = 2020; year <= 2050; year++) {
      for (const date of listYearDays(year)) {
        if (composeDay(date, settings).decisionIds.includes('nonRubrica1960Condition'))
          days.push(formatCivilDate(date));
      }
    }
    const { appliesOn } = getRubricDecision('nonRubrica1960Condition');
    expect(appliesOn.kind).toBe('measured');
    if (appliesOn.kind === 'measured') expect(days.length).toBe(appliesOn.expectedCount);
  }, 300_000);
});
