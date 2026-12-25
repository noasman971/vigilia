// Assemblage d'une heure, face à Divinum Officium (DO) sur quelques dates (npm run test:oracle ; phase 5, lot L8) : ordre
// des sections, étiquettes, lignes fixes, omissions, conclusions, heures écrites en entier.
//
// Deux tables de fournisseurs (`support/oracle-providers.ts`) : celle du moteur, où une partie que personne n'écrit
// encore est « pas assemblée », comptée à part et jamais égale (sauf les preces, prises dans l'oracle : l'oraison en
// dépend) ; et une table de test qui rend les lignes de l'oracle, pour juger tout ce qui les entoure. Exige aussi la base
// publique (npm run contenu). Aucun texte n'est écrit ici.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS, REPOSITORY_ROOT } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import { composeHour } from '@vigilia/liturgy-engine';
import type { OracleHour } from '../src/liturgy/hours-line.ts';
import { createOracleHourContext, type OfficeBase } from '../src/liturgy/hours-oracle-office.ts';
import { runWithLimit } from '../src/liturgy/hours-run.ts';
import { compareHourScript, compareHourText, type HourScriptComparison } from '../src/liturgy/whole-hours.ts';
import { createExampleProviders } from './support/example-provider.ts';
import { useHoursOracle, type HoursRequest } from './support/hours-process.ts';
import { createEngineProvidersWithPreces, createOracleProviders } from './support/oracle-providers.ts';

const PUBLIC_DATABASE_PATH = DEFAULT_CONTENT_PATHS.publicDatabase;
const runHours = useHoursOracle();

/** Huit heures par jour. */
const WHOLE_DAYS: readonly HoursRequest[] = [
  // Épiphanie : Matines sans début ni invitatoire.
  { from: '2026-01-06' },
  // Mercredi des Quatre-Temps de carême : preces.
  { from: '2026-02-25' },
  // Mercredi saint au lundi de Pâques.
  { from: '2026-04-01', to: '2026-04-03' },
  { from: '2026-04-04', to: '2026-04-06' },
  // Un dimanche et un lundi ; puis les fidèles défunts.
  { from: '2026-10-11', to: '2026-10-12' },
  { from: '2026-11-02' },
];

/** Laudes des litanies, et celles qui n'en ont pas. */
const LITANY_DAYS: readonly HoursRequest[] = [
  { from: '2026-04-25' },
  // Pâques le 25, puis le 24 avril : les litanies majeures passent au mardi.
  { from: '2038-04-25', to: '2038-04-27' },
  { from: '2011-04-25', to: '2011-04-26' },
  // Lundi des Rogations en avril, puis en mai.
  { from: '2035-04-30' },
  { from: '2026-05-11' },
].map((request) => ({ ...request, hours: ['Laudes'] }));

/** Heures que l'office écrit en entier : triduum, fidèles défunts. */
const WHOLE_HOURS = [
  '2026-04-02 Completorium',
  '2026-04-03 Completorium',
  '2026-04-04 Completorium',
  '2026-11-02 Prima',
  '2026-11-02 Tertia',
  '2026-11-02 Sexta',
  '2026-11-02 Nona',
  '2026-11-02 Completorium',
];

let database: OpenedContentDatabase | undefined;
let base: OfficeBase;
const wholeDays: OracleHour[] = [];
const litanyDays: OracleHour[] = [];

beforeAll(async () => {
  if (!existsSync(PUBLIC_DATABASE_PATH)) {
    throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lance « npm run contenu ».`);
  }
  database = openContentDatabase(PUBLIC_DATABASE_PATH);
  base = { data: readCalendarData(database.rows), texts: createTextLookup(database.rows) };
  await runWithLimit([...WHOLE_DAYS, ...LITANY_DAYS], 2, async (request) => {
    const hours = await runHours(request);
    (LITANY_DAYS.includes(request) ? litanyDays : wholeDays).push(...hours);
  });
});
afterAll(() => database?.close());

const describeHour = ({ date, hour }: OracleHour) => `${date} ${hour}`;

type HourSection = HourScriptComparison['sections'][number] & { readonly where: string };

/** Sections de toutes les heures, avec leur heure ; les étiquettes doivent être les mêmes. */
function listSections(
  hours: readonly OracleHour[],
  compare: (hour: OracleHour) => HourScriptComparison,
): HourSection[] {
  return hours.flatMap((hour) => {
    const { labels, sections } = compare(hour);
    expect(labels.engine, describeHour(hour)).toEqual(labels.reference);
    return sections.map((section) => ({ ...section, where: describeHour(hour) }));
  });
}

const compareWithRegistry = (hour: OracleHour) =>
  compareHourScript(hour, createOracleHourContext(hour, base), createEngineProvidersWithPreces(hour));
const compareWithOracleParts = (hour: OracleHour) =>
  compareHourScript(hour, createOracleHourContext(hour, base), createOracleProviders(hour));

const listDifferences = (sections: readonly HourSection[]) =>
  sections
    .filter(({ status }) => status === 'different')
    .map(({ where, label, reference, engine }) => ({ where, label, reference, engine }));

describe('ordre, étiquettes et lignes fixes', () => {
  test('chaque heure a les sections de DO, dans son ordre ; aucune partie assemblée ne diffère', () => {
    const sections = listSections([...wholeDays, ...litanyDays], compareWithRegistry);
    expect(wholeDays).toHaveLength(8 * 11);
    expect(listDifferences(sections)).toEqual([]);
    // Ce que l'assembleur fait seul est toujours assemblé.
    const own = /^(?:Incipit|De Officio Capituli|Conclusio|Versus \(In loco Capituli\))$/u;
    const said = sections.filter(({ label }) => own.test(label));
    expect(said.filter(({ status }) => status === 'not-assembled')).toEqual([]);
    expect(said.filter(({ status }) => status === 'identical').length).toBeGreaterThan(150);
  });

  test('autour des lignes que l’oracle donne, l’heure entière est la même', () => {
    const sections = listSections([...wholeDays, ...litanyDays], compareWithOracleParts);
    expect(listDifferences(sections)).toEqual([]);
    expect(sections.filter(({ status }) => status === 'not-assembled')).toEqual([]);
    // Lignes vides que l'oracle ne garde pas : la leçon brève de Complies, et les heures écrites en entier.
    const blank = sections.filter(({ status }) => status === 'identicalModuloBlankLines');
    expect(new Set(blank.map(({ label }) => label))).toEqual(new Set(['', 'Lectio brevis']));
    // Une étiquette sans rien dessous (omission, preces non dites) n'est pas une preuve : elle se compte à part.
    expect(sections.filter(({ status }) => status === 'bothEmpty').length).toBeGreaterThan(50);
  });

  test('une fois développée, elle se lit comme DO l’affiche', () => {
    // Matines : les leçons (« &lectio(1) ») viennent avec les lots L12 et L13.
    const hours = [...wholeDays, ...litanyDays].filter(({ hour }) => hour !== 'Matutinum');
    for (const hour of hours) {
      const providers = createOracleProviders(hour);
      const { reference, engine } = compareHourText(hour, createOracleHourContext(hour, base), providers);
      expect(engine, describeHour(hour)).toBe(reference);
      expect(engine.length, describeHour(hour)).toBeGreaterThan(300);
    }
  });
});

describe('heures écrites en entier', () => {
  const listWhole = () => wholeDays.filter(({ isSpecial }) => isSpecial);

  test('celles de DO, et elles seules', () => {
    expect(listWhole().map(describeHour).sort()).toEqual([...WHOLE_HOURS].sort());
  });

  test('texte entier égal, sans aucune ligne prise à l’oracle', () => {
    for (const hour of listWhole()) {
      const context = createOracleHourContext(hour, base);
      const missing = composeHour(context).parts.filter(({ isAssembled }) => !isAssembled);
      // Prime du 2 novembre dit le martyrologe : le lot L14 l'apporte.
      const isPrimeOfTheDead = describeHour(hour) === '2026-11-02 Prima';
      expect(missing.map(({ key }) => key).filter((key) => key !== 'martyrology')).toEqual([]);
      if (!isPrimeOfTheDead) expect(missing).toEqual([]);
      if (missing.length > 0) continue;
      const { reference, engine } = compareHourText(hour, createOracleHourContext(hour, base));
      expect(engine, describeHour(hour)).toBe(reference);
    }
  });
});

describe('exemple du contrat des fournisseurs (`hour-provider.ts`)', () => {
  const normalize = (code: string): string => code.replace(/^ \* ?/gmu, '').replace(/\s+/gu, ' ');

  test('le code essayé ici est celui du contrat', () => {
    const read = (...path: string[]) => readFileSync(join(REPOSITORY_ROOT, ...path), 'utf8');
    const contract = read('packages', 'liturgy-engine', 'src', 'office', 'hour-provider.ts');
    const tested = read('tools', 'reference', 'test-oracle', 'support', 'example-provider.ts');
    const provider = /const readPreces[\s\S]*?^ \* \};/mu.exec(contract)?.[0] ?? 'exemple absent du contrat';
    expect(normalize(tested)).toContain(normalize(provider));
  });

  test('il rend le script de DO, les jours de preces ; une omission les autres jours', () => {
    const lauds = wholeDays.filter(({ hour }) => hour === 'Laudes');
    const statuses = lauds.map((hour) => {
      const context = createOracleHourContext(hour, base);
      const { sections } = compareHourScript(hour, context, createExampleProviders(hour));
      return [hour.date, sections.find(({ label }) => label === 'Preces Feriales')?.status];
    });
    const said = statuses.filter(([, status]) => status !== 'bothEmpty');
    // Mercredi des Quatre-Temps de carême, et mercredi saint.
    expect(said).toEqual([
      ['2026-02-25', 'identical'],
      ['2026-04-01', 'identical'],
    ]);
    expect(statuses).toHaveLength(11);
  });
});

describe('litanies à la fin de Laudes', () => {
  test('les jours de DO, et eux seuls', () => {
    const listDays = (labelsOf: (hour: OracleHour) => readonly string[]) =>
      litanyDays
        .filter((hour) => labelsOf(hour).includes('Litaniæ'))
        .map(({ date }) => date)
        .sort();
    const expected = ['2011-04-26', '2026-04-25', '2035-04-30', '2038-04-27'];
    expect(listDays(({ sections }) => sections.map(({ label }) => label))).toEqual(expected);
    expect(listDays((hour) => compareWithRegistry(hour).labels.engine)).toEqual(expected);
    expect(litanyDays).toHaveLength(8);
  });
});
