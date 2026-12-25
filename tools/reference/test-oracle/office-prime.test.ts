// Prime face à Divinum Officium (DO) (npm run test:oracle ; phase 5, lot L14) : capitule, répons bref et son verset, leçon
// brève, martyrologe ; puis l'heure entière, telle que DO l'affiche. L'office est pris dans la sortie de DO.
//
// L'oraison du triduum est au lot L11 : tant que la table du moteur ne l'a pas, elle vient de l'oracle.
// Exige aussi la base publique (npm run contenu). Aucun texte n'est écrit ici.
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import { composeHour, HOUR_PROVIDERS, listRecordedSteps } from '@vigilia/liturgy-engine';
import {
  convertDayOfYearToDate,
  countDaysInYear,
} from '../../../packages/liturgy-engine/src/dates/civil-date.ts';
import { computeMoonDay } from '../../../packages/liturgy-engine/src/office/prime/moon.ts';
import type { OracleHour } from '../src/liturgy/hours-line.ts';
import { createOracleHourContext, type OfficeBase } from '../src/liturgy/hours-oracle-office.ts';
import { runWithLimit } from '../src/liturgy/hours-run.ts';
import { compareHourScript, compareHourText } from '../src/liturgy/whole-hours.ts';
import { useHoursOracle } from './support/hours-process.ts';
import { readMoonDays } from './support/martyrology-moon.ts';
import { compareMinorHour, type MinorHourComparison } from './support/minor-hours-comparison.ts';
import { createOracleProviders } from './support/oracle-providers.ts';

const PUBLIC_DATABASE_PATH = DEFAULT_CONTENT_PATHS.publicDatabase;
const runHours = useHoursOracle();

/** Périodes, dates comprises. */
const PERIODS: readonly (readonly [from: string, to: string])[] = [
  // Le 24 février redoublé, trois fois : 2072, où les Cendres tombent ce jour-là, est hors de l'oracle.
  ['2024-02-22', '2024-02-26'],
  ['2028-02-28', '2028-02-29'],
  ['2072-02-22', '2072-02-25'],
  // Notre-Dame de Lourdes : une férie de Carême (2027), un mercredi des Cendres (2032).
  ['2027-02-10', '2027-02-11'],
  // Verset et leçon de chaque temps ; Pâques annoncée le Samedi saint à la suite du triduum.
  ['2026-03-22', '2026-03-22'],
  ['2026-04-01', '2026-04-06'],
  ['2026-05-13', '2026-05-14'],
  ['2026-05-24', '2026-05-24'],
  // Fête-Dieu, Sacré-Cœur (VAR n. 33), Précieux Sang.
  ['2026-06-03', '2026-06-04'],
  ['2026-06-12', '2026-06-12'],
  ['2026-06-30', '2026-07-01'],
  // Nativité de Notre-Dame un dimanche : sa mémoire nomme un verset, que DO oublie.
  ['2024-09-08', '2024-09-08'],
  ['2026-10-24', '2026-10-25'],
  // Fidèles défunts, le 2 puis le 3 novembre.
  ['2026-11-01', '2026-11-03'],
  ['2025-11-02', '2025-11-03'],
  // L'octave de l'Immaculée, que DO écarte sauf le 12.
  ['2026-12-08', '2026-12-16'],
  ['2026-12-24', '2026-12-31'],
  ['2027-01-01', '2027-01-07'],
];
const DAY_COUNT = 60;

let database: OpenedContentDatabase | undefined;
let base: OfficeBase;
const hours = new Map<string, OracleHour>();
const comparisons: MinorHourComparison[] = [];

beforeAll(async () => {
  if (!existsSync(PUBLIC_DATABASE_PATH)) {
    throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lance « npm run contenu ».`);
  }
  database = openContentDatabase(PUBLIC_DATABASE_PATH);
  base = { data: readCalendarData(database.rows), texts: createTextLookup(database.rows) };
  await runWithLimit(PERIODS, 2, async ([from, to]) => {
    for (const hour of await runHours({ from, to, hours: ['Prima'] })) hours.set(hour.date, hour);
  });
  comparisons.push(...[...hours.values()].flatMap((hour) => compareMinorHour(hour, base)));
});
afterAll(() => database?.close());

type OwnPart = 'chapter' | 'shortResponsory' | 'martyrology' | 'shortLesson';

/** Texte du moteur, égal à celui de DO : le premier test le prouve. */
function findText(date: string, part: OwnPart): string {
  const found = comparisons.find((unit) => unit.date === date && unit.part === part);
  if (found === undefined) throw new Error(`Jour non demandé : ${date}.`);
  return found.engine ?? '';
}

/** Jours où une partie est vide des deux côtés. */
const listEmptyDates = (part: OwnPart) =>
  comparisons
    .filter((unit) => unit.part === part && unit.status === 'empty')
    .map(({ date }) => date)
    .sort();

/** Règles de Prime que l'heure composée note, un jour. */
function listPrimeRules(date: string): string[] {
  const context = createOracleHourContext(hours.get(date)!, base);
  composeHour(context);
  const steps = listRecordedSteps(context.texts.reader.decisions.recorder);
  return steps.map(({ ruleId }) => ruleId).filter((id) => id.startsWith('prime.'));
}

const TRIDUUM = ['2026-04-02', '2026-04-03', '2026-04-04'];
const ALL_SOULS = ['2025-11-03', '2026-11-02'];

describe('parties de Prime égales à Divinum Officium', () => {
  test('aucun écart ; vides des deux côtés, les seuls jours qui ne les disent pas', () => {
    const different = comparisons.filter(({ status }) => status === 'different');
    expect(different.map(({ date, part }) => `${date} ${part}`)).toEqual([]);
    expect(hours.size).toBe(DAY_COUNT);
    // Capitule et répons : l'octave de Pâques dit « Hæc dies ».
    const withoutChapter = [...ALL_SOULS, ...TRIDUUM, '2026-04-05', '2026-04-06'].sort();
    expect(listEmptyDates('chapter')).toEqual(withoutChapter);
    expect(listEmptyDates('shortResponsory')).toEqual(withoutChapter);
    expect(listEmptyDates('shortLesson')).toEqual([...ALL_SOULS, ...TRIDUUM].sort());
    expect(listEmptyDates('martyrology')).toEqual(TRIDUUM);
  });

  test('capitule : un seul texte ; leçon brève : un par temps', () => {
    const chapters = [...hours.keys()].map((date) => findText(date, 'chapter')).filter((text) => text !== '');
    expect(new Set(chapters).size).toBe(1);
    const seasons = ['2024-02-22', '2026-03-22', '2026-04-05', '2026-05-14', '2026-05-24', '2026-07-01'];
    const lessons = [...seasons, '2026-12-08', '2026-12-24', '2026-12-25', '2027-01-06'].map((date) =>
      findText(date, 'shortLesson'),
    );
    expect(new Set(lessons).size).toBe(9);
    expect(findText('2026-12-24', 'shortLesson')).toBe(findText('2026-12-08', 'shortLesson'));
  });
});

describe('verset du répons bref : la règle notée chaque jour', () => {
  const findVerseRule = (date: string) => listPrimeRules(date).filter((id) => id.endsWith('-verse'));

  test.each([
    ['2026-03-22', 'prime.ordinary-verse'],
    ['2026-06-04', 'prime.ordinary-verse'],
    ['2026-06-12', 'prime.ordinary-verse'],
    ['2024-09-08', 'prime.ordinary-verse'],
    ['2027-02-11', 'prime.ordinary-verse'],
    ['2026-07-01', 'prime.proper-verse'],
    ['2026-10-25', 'prime.proper-verse'],
    ['2026-05-13', 'prime.season-verse'],
    ['2026-12-10', 'prime.season-verse'],
    ['2026-05-14', 'prime.mystery-verse'],
    ['2026-12-08', 'prime.mystery-verse'],
  ])('%s : %s', (date, ruleId) => {
    expect(findVerseRule(date)).toEqual([ruleId]);
  });
});

describe('martyrologe', () => {
  const readLines = (date: string) =>
    findText(date, 'martyrology')
      .split('\n')
      .filter((line) => line !== '');
  const readYear = (date: string) => /Anno Dómini (\d+)$/u.exec(readLines(date)[0]!)?.[1];

  test('année bissextile : la date seule le 23 février ; les 28 et 29 comme DO', () => {
    for (const date of ['2024-02-23', '2072-02-23']) {
      expect(listPrimeRules(date), date).toContain('prime.martyrology-leap-day');
      // Date et lune, puis « Et álibi » et sa réponse.
      expect(readLines(date), date).toHaveLength(readLines('2024-02-22').filter(isClosing).length + 1);
    }
    expect(readLines('2028-02-28').length).toBeGreaterThan(4);
    expect(readLines('2028-02-29').length).toBeGreaterThan(4);
  });

  /** Lignes de la conclusion : les dernières de chaque jour. */
  const isClosing = (line: string) => readLines('2024-02-25').slice(-2).includes(line);

  test('les Cendres d’un 24 février bissextile ne sont pas annoncées, comme chez DO', () => {
    const rule = 'prime.martyrology-movable-announcement';
    expect(listPrimeRules('2072-02-23')).not.toContain(rule);
    // Une année commune les annonce.
    expect(listPrimeRules('2026-05-13')).toContain(rule);
  });

  test('31 décembre : l’année qui commence', () => {
    expect(readYear('2026-12-31')).toBe('2027');
    expect(readYear('2026-12-30')).toBe('2026');
    expect(readYear('2027-01-01')).toBe('2027');
  });

  test('aux défunts, le 2 ou le 3 novembre : leur annonce, dite ces seuls jours', () => {
    const rule = 'prime.martyrology-of-the-dead';
    expect(ALL_SOULS.filter((date) => listPrimeRules(date).includes(rule))).toEqual(ALL_SOULS);
    expect(readLines('2025-11-03')[1]).toBe(readLines('2026-11-02')[1]);
    expect(readLines('2026-11-03')).not.toContain(readLines('2026-11-02')[1]);
  });
});

describe('Prime entière', () => {
  test('mêmes sections, mêmes lignes, même texte affiché', () => {
    const failures: string[] = [];
    let sectionCount = 0;
    for (const [date, hour] of hours) {
      // La partie du moteur l'emporte dès qu'elle existe.
      const oration = createOracleProviders(hour).prime!.Oratio!;
      const providers = { ...HOUR_PROVIDERS, prime: { Oratio: oration, ...HOUR_PROVIDERS.prime } };
      const { labels, sections } = compareHourScript(hour, createOracleHourContext(hour, base), providers);
      expect(labels.engine, date).toEqual(labels.reference);
      sectionCount += sections.filter(({ status }) => status !== 'bothEmpty').length;
      const failed = sections.filter(({ status }) => status === 'different' || status === 'not-assembled');
      failures.push(...failed.map(({ label }) => `${date} ${label}`));
      const text = compareHourText(hour, createOracleHourContext(hour, base), providers);
      if (text.engine !== text.reference || text.engine === '') failures.push(`${date} texte affiché`);
    }
    expect(failures).toEqual([]);
    expect(sectionCount).toBeGreaterThan(400);
  });
});

describe('lune du martyrologe', () => {
  /** De la première année entière du calendrier grégorien jusqu'après la dernière table imprimée (2299). */
  const [FROM, TO] = [1583, 2499];

  test(`chaque jour de ${FROM} à ${TO}, comme DO`, () => {
    const reference = readMoonDays(FROM, TO);
    expect(reference.size).toBe(TO - FROM + 1);
    const differences: string[] = [];
    let dayCount = 0;
    for (const [year, moonDays] of reference) {
      const dates = Array.from({ length: countDaysInYear(year) }, (_, index) =>
        convertDayOfYearToDate(year, index + 1),
      );
      expect(moonDays, String(year)).toHaveLength(dates.length);
      dayCount += dates.length;
      for (const [index, date] of dates.entries()) {
        const moonDay = computeMoonDay(date);
        if (moonDay !== moonDays[index]) {
          differences.push(`${year}-${date.month}-${date.day} : ${moonDays[index]}, et non ${moonDay}`);
        }
      }
    }
    expect(differences).toEqual([]);
    expect(dayCount).toBe(334_928);
  });
});
