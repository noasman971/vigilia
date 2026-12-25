// Office des Vêpres sur la base publique (lot L6 ; ADR 0010, 4.2 ; docs/office.md, section 3) : soirs particuliers,
// modèle par classes, et les règles que chaque type d'année emploie. La comparaison avec Divinum Officium
// (`liturgie:comparer -- --hours`) dit si le choix est celui de DO ; le modèle par classes, écrit d'après les
// rubriques, ne lit aucun des nombres de rang que la concurrence compare. Exige content/build/public.sqlite
// (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeDayInDomain,
  computeDayOfWeek,
  computeEasterDate,
  convertDayOfYearToDate,
  countDaysInYear,
  createExplanationRecorder,
  FIRST_SUPPORTED_YEAR,
  formatCivilDate,
  isLeapYear,
  LAST_SUPPORTED_YEAR,
  parseCivilDate,
  type CivilDate,
  type EngineSettings,
  type HourOffice,
} from '@vigilia/liturgy-engine';
// Lot L6 : exportés par l'index du moteur à la fusion.
import { computeNextDay } from '../../liturgy-engine/src/calendar/next-day-week.ts';
import { computeHourOffice } from '../../liturgy-engine/src/concurrence/hour-office.ts';
import { viewOffice } from '../../liturgy-engine/src/concurrence/office-view.ts';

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
const FIDELITY: EngineSettings = { policy: 'divinum-officium', overrides: {} };

const vespersOf = (date: CivilDate): HourOffice => computeHourOffice(date, 'vespers', data, FIDELITY);

/** Règle qui choisit l'office, sans son préfixe. */
const choiceOf = (office: HourOffice): string => {
  const rules = office.explanation.steps.map((step) => step.ruleId as string);
  return (rules.filter((rule) => rule.startsWith('concurrence.')).at(-1) ?? '').replace('concurrence.', '');
};

/** Chaque jour d'une année. */
function listDays(year: number): CivilDate[] {
  return Array.from({ length: countDaysInYear(year) }, (_, index) => convertDayOfYearToDate(year, index + 1));
}

/** Une année par type (Pâques × bissextile), la première à partir de 2020, sinon depuis 1583 : 69 types. */
function listYearTypes(): number[] {
  const types = new Map<string, number>();
  const count = LAST_SUPPORTED_YEAR - FIRST_SUPPORTED_YEAR;
  const from2020 = Array.from({ length: LAST_SUPPORTED_YEAR - 2020 }, (_, index) => 2020 + index);
  const before = Array.from({ length: count }, (_, index) => FIRST_SUPPORTED_YEAR + index);
  for (const year of [...from2020, ...before]) {
    const { month, day } = computeEasterDate(year);
    const key = `${month}-${day}-${isLeapYear(year)}`;
    if (!types.has(key)) types.set(key, year);
  }
  return [...types.values()];
}

describe('soirs particuliers (valeurs de Divinum Officium, relevées le 25 décembre 2026)', () => {
  // Date, office, côté, office commémoré par la concurrence, règle.
  test.each([
    ['2020-12-07', 'Sancti/12-08', 1, null, 'first-class-next'],
    ['2021-06-10', 'Tempora/Pent02-5', 1, null, 'sunday-or-lords-feast-next'],
    ['2021-12-25', 'Sancti/12-25', 3, null, 'next-day-too-low'],
    ['2022-03-19', 'Sancti/03-19', 3, 'Tempora/Quad3-0', 'first-class-feast-before-sunday'],
    ['2022-08-06', 'Sancti/08-06', 3, null, 'lords-feast-before-sunday'],
    ['2023-08-05', 'Sancti/08-06', 1, null, 'sunday-or-lords-feast-next'],
    ['2023-12-23', 'Tempora/Adv4-0', 1, null, 'temporal-next-day'],
    ['2023-12-31', 'Sancti/01-01', 1, null, 'christmas-or-new-year-eve'],
    ['2024-01-06', 'Sancti/01-06', 3, null, 'lords-feasts-first-kept'],
    ['2024-09-21', 'Sancti/09-21', 3, 'Tempora/Pent18-0', 'same-day-with-memory'],
    ['2024-11-02', 'Tempora/Epi4-0', 1, null, 'temporal-next-day'],
    ['2025-11-01', 'Sancti/11-01', 3, 'Tempora/Pent21-0', 'same-day-with-memory'],
    ['2025-12-07', 'Tempora/Adv2-0', 3, 'Sancti/12-08', 'same-day-with-memory'],
    ['2026-01-05', 'Sancti/01-06', 1, null, 'same-day-too-low'],
    ['2026-01-08', 'Sancti/01-08', 3, null, 'no-first-vespers'],
    ['2026-04-04', 'Tempora/Quad6-6r', 3, null, 'no-first-vespers'],
    ['2026-05-23', 'Tempora/Pasc7-0', 1, null, 'temporal-next-day'],
    ['2026-12-31', 'Sancti/01-01', 1, null, 'christmas-or-new-year-eve'],
    ['2027-08-09', 'Sancti/08-09t', 3, null, 'no-first-vespers'],
    ['2038-06-24', 'Tempora/Pent01-4', 3, 'Sancti/06-24', 'same-day-with-memory'],
    ['2038-07-01', 'Tempora/Pent02-5', 1, null, 'sunday-or-lords-feast-next'],
  ])('%s : %s, côté %i', (iso, file, side, concurrent, choice) => {
    const office = vespersOf(parseCivilDate(iso));
    expect([office.file, office.side, office.concurrent?.file ?? null, choiceOf(office)]).toEqual([
      file,
      side,
      concurrent,
      choice,
    ]);
    const compline = computeHourOffice(parseCivilDate(iso), 'compline', data, FIDELITY);
    expect([compline.file, compline.side, compline.officeDate]).toEqual([file, side, office.officeDate]);
  });

  test('semaine de l’office : « Nat5 » le 5 janvier au soir, « Nat32 » le 31 décembre', () => {
    expect(vespersOf(parseCivilDate('2026-01-05')).week).toBe('Nat5');
    expect(vespersOf(parseCivilDate('2026-12-31')).week).toBe('Nat32');
  });
});

/** Office de Laudes, avec sa sorte : tout ce que le modèle par classes lit. */
type ClassedDay = {
  readonly dayOfWeek: number;
  readonly classNumber: number;
  readonly kind: 'sunday' | 'feast' | 'feria' | 'vigil' | 'octave-day' | 'our-lady-on-saturday' | 'all-souls';
  readonly file: string;
  /** Marque de Divinum Officium, et Noël et le 1er janvier, qui ne l'ont pas. */
  readonly isLordsFeast: boolean;
};

function readKind(file: string, title: string, dayOfWeek: number): ClassedDay['kind'] {
  if (file.startsWith('Commune/C10')) return 'our-lady-on-saturday';
  if (/^Sancti\/11-0[23]/.test(file) && /Defunctorum/i.test(title)) return 'all-souls';
  if (/Vigilia/i.test(title)) return 'vigil';
  if (file.startsWith('Tempora/') && dayOfWeek === 0) return 'sunday';
  if (/^Tempora\/Pasc[07]-[1-6]/.test(file) || /^Tempora\/Nat(29|30|31)$/.test(file)) return 'octave-day';
  if (/Feria|Sabbat|Cinerum|Rogation/i.test(title) || /^Tempora\/Quad6-[456]/.test(file)) return 'feria';
  return 'feast';
}

function classifyDay(date: CivilDate): ClassedDay {
  const decisions = { settings: FIDELITY, recorder: createExplanationRecorder() };
  const day = computeDayInDomain(date, 'horas', data, decisions);
  const { winning } = day.occurrence;
  const file = winning.file ?? '';
  const dayOfWeek = computeDayOfWeek(date);
  const { classNumber } = day.liturgicalClass;
  if (classNumber === null) throw new Error(`Jour sans classe : ${formatCivilDate(date)}`);
  return {
    dayOfWeek,
    classNumber,
    kind: readKind(file, winning.rank?.title ?? '', dayOfWeek),
    file,
    isLordsFeast: /Festum Domini/i.test(winning.rule.text) || /^Sancti\/(12-25|01-01)/.test(file),
  };
}

/** b a-t-il des premières Vêpres (CR n. 13, 27, 30a, 37, à vérifier) ? */
function hasFirstVespers(b: ClassedDay): boolean {
  if (b.kind === 'sunday') return b.file !== 'Tempora/Pasc0-0';
  if (b.dayOfWeek === 0 && (b.isLordsFeast || b.file.startsWith('Sancti/12-24'))) return true;
  return b.kind === 'feast' && b.classNumber === 1;
}

/** a finit-il avant ses secondes Vêpres (CR n. 27, 34 ; VAR n. 58, à vérifier) ? */
function endsBeforeVespers(a: ClassedDay): boolean {
  if (a.kind === 'vigil' && !a.file.startsWith('Sancti/08-09')) return true;
  if (a.dayOfWeek !== 6) return false;
  return a.kind !== 'feast' || a.classNumber === 4;
}

type ClassChoice = { readonly side: 1 | 3; readonly commemorated: string | null };

/** Vêpres de a : mémoire de b, sauf entre deux fêtes du Seigneur, ou d'elle au dimanche (CR n. 105, 112). */
function sayToday(a: ClassedDay, b: ClassedDay): ClassChoice {
  const isLordsFeastBoth = a.isLordsFeast && (b.isLordsFeast || b.kind === 'sunday');
  return { side: 3, commemorated: hasFirstVespers(b) && !isLordsFeastBoth ? b.file : null };
}

/** Vêpres de b, une fête : mémoire d'un dimanche, ou d'une férie de classe I à III, hors du samedi. */
function sayTomorrow(a: ClassedDay, b: ClassedDay): ClassChoice {
  const isSunday = a.kind === 'sunday' && !b.isLordsFeast;
  const isPrivilegedFeria =
    a.kind === 'feria' && a.classNumber < 4 && a.dayOfWeek !== 6 && b.kind === 'feast';
  return { side: 1, commemorated: isSunday || isPrivilegedFeria ? a.file : null };
}

/** Office des Vêpres, et mémoire de l'autre, d'après les classes (CR n. 103-105, 112, à vérifier). */
function chooseByClass(a: ClassedDay, b: ClassedDay): ClassChoice {
  if (!hasFirstVespers(b)) return sayToday(a, b);
  if (endsBeforeVespers(a) || a.classNumber > b.classNumber) return sayTomorrow(a, b);
  return sayToday(a, b);
}

/** Soirs d'années entières où le modèle contredit le moteur. */
function listClassExceptions(years: readonly number[]): { evenings: number; exceptions: string[] } {
  const exceptions: string[] = [];
  let evenings = 0;
  for (const year of years) {
    let today = classifyDay({ year, month: 1, day: 1 });
    for (const date of listDays(year)) {
      const next = classifyDay(computeNextDay(date));
      evenings += 1;
      const { side, concurrent } = vespersOf(date);
      const expected = chooseByClass(today, next);
      if (side !== expected.side || (concurrent?.file ?? null) !== expected.commemorated) {
        const described = `${today.file} / ${next.file} : ${side}, ${concurrent?.file ?? 'rien'}`;
        exceptions.push(`${formatCivilDate(date)} ${described}`);
      }
      today = next;
    }
  }
  return { evenings, exceptions };
}

describe('modèle par classes (ADR 0010, 4.2)', () => {
  const years = Array.from({ length: 31 }, (_, index) => 2020 + index);

  test('2020-2050 : même office, même mémoire de l’autre office, sauf un soir', { timeout: 300_000 }, () => {
    const { evenings, exceptions } = listClassExceptions(years);
    expect(evenings).toBe(11_323);
    expect(exceptions).toEqual([
      // Deux fêtes de Ire classe : `sameClassConcurrence`. Le 24 juin 2038 (`concurrentUnderHighestRank`) ne se
      // voit pas ici : DO retient la mémoire de S. Jean, puis la perd en la disant (lot L7).
      '2038-07-01 Sancti/07-01 / Tempora/Pent02-5 : 1, rien',
    ]);
  });

  test('un an de chaque type', { timeout: 300_000 }, () => {
    // Hors de 2020-2050, DO s'écarte encore des classes, toujours parce qu'il compare des nombres. À soumettre. Relevé
    // dans DO même, année par année, le 25 décembre 2026 (docs/office.md, 3.5).
    expect(listClassExceptions(listYearTypes()).exceptions).toEqual([
      '2038-07-01 Sancti/07-01 / Tempora/Pent02-5 : 1, rien',
      // Fête de IIe classe avant une fête de Ire classe : le tableau dit « rien du jour », DO en fait mémoire.
      '2051-05-31 Sancti/05-31 / Tempora/Pent01-4 : 1, Sancti/05-31',
      '2056-05-31 Sancti/05-31 / Tempora/Pent01-4 : 1, Sancti/05-31',
      '2067-05-11 Sancti/05-11r / Tempora/Pasc5-4 : 1, Sancti/05-11r',
      '2079-05-31 Sancti/05-31 / Tempora/Pasc5-4 : 1, Sancti/05-31',
      '2140-05-11 Sancti/05-11r / Tempora/Pasc5-4 : 1, Sancti/05-11r',
      '2152-05-31 Sancti/05-31 / Tempora/Pasc5-4 : 1, Sancti/05-31',
      // Deux fêtes de Ire classe (`sameClassConcurrence`) : DO dit la seconde.
      '2391-05-01 Sancti/05-01r / Tempora/Pasc5-4 : 1, Sancti/05-01r',
      '3784-07-01 Sancti/07-01 / Tempora/Pent02-5 : 1, rien',
      '1940-05-01 Sancti/05-01r / Tempora/Pasc5-4 : 1, Sancti/05-01r',
    ]);
  });
});

/** Ce que dit la phrase de chaque règle : côté de l'office, et mémoire de l'autre. */
const PHRASES: Readonly<Record<string, readonly [side: 1 | 3, hasMemory: boolean]>> = {
  'no-first-vespers': [3, false],
  'temporal-next-day': [1, false],
  'first-class-feast-before-sunday': [3, true],
  'next-day-too-low': [3, false],
  'lords-feasts-first-kept': [3, false],
  'lords-feast-before-sunday': [3, false],
  'sacred-heart-before-precious-blood': [3, false],
  'same-day-too-low': [1, false],
  'sunday-or-lords-feast-next': [1, false],
  'first-class-next': [1, false],
  'christmas-or-new-year-eve': [1, false],
  'same-day-with-memory': [3, true],
  'next-day-with-memory': [1, true],
};

/** Vrai si une phrase de l'explication contredit l'office : règle qui choisit, office dit sans Vêpres. */
function contradictsPhrase(office: HourOffice): boolean {
  const [side, hasMemory] = PHRASES[choiceOf(office)] ?? [null, null];
  if (office.side !== side || (office.concurrent !== null) !== hasMemory) return true;
  return office.explanation.steps.some(
    ({ ruleId, parameters }) =>
      /^concurrence\.(?:eve-of|vigil-ends|low-rank|all-souls)/.test(ruleId) &&
      parameters.file === office.file,
  );
}

describe('chaque type d’année', () => {
  // `temporal-same-day` n'y est pas : aucun soir de 1583 à 4099. Test sans base dans le moteur.
  test('règles employées ; phrases vraies ; aucun soir sans office', { timeout: 300_000 }, () => {
    const evenings: Record<string, number> = {};
    const withoutOffice: string[] = [];
    const contradictions: string[] = [];
    const rare: string[] = [];
    for (const year of listYearTypes()) {
      for (const date of listDays(year)) {
        const office = vespersOf(date);
        const choice = choiceOf(office);
        evenings[choice] = (evenings[choice] ?? 0) + 1;
        if (/temporal-same-day|precious-blood/.test(choice)) rare.push(`${formatCivilDate(date)} ${choice}`);
        if (contradictsPhrase(office)) contradictions.push(`${formatCivilDate(date)} ${choice}`);
        // Le dimanche du lendemain ôte le temporal du jour : il doit avoir ses premières Vêpres.
        if (choice !== 'no-first-vespers' || office.origin !== 'temporal') continue;
        const decisions = { settings: FIDELITY, recorder: createExplanationRecorder() };
        const moment = { kind: 'eve', civilDate: date } as const;
        const next = viewOffice(computeNextDay(date), { data, decisions, moment });
        const title = next.occurrence.state.temporal.rank?.title ?? '';
        if (/(?<!De )Dominica|Trinitatis/i.test(title) && !/Resurrectionis/i.test(title)) {
          withoutOffice.push(formatCivilDate(date));
        }
      }
    }
    expect(withoutOffice).toEqual([]);
    expect(contradictions).toEqual([]);
    expect(rare).toEqual([
      '2079-06-30 sacred-heart-before-precious-blood',
      '2152-06-30 sacred-heart-before-precious-blood',
    ]);
    expect(evenings).toEqual({
      'christmas-or-new-year-eve': 138,
      'first-class-feast-before-sunday': 9,
      'first-class-next': 209,
      'lords-feast-before-sunday': 59,
      'lords-feasts-first-kept': 10,
      'next-day-too-low': 10,
      'next-day-with-memory': 133,
      'no-first-vespers': 20_698,
      'sacred-heart-before-precious-blood': 2,
      'same-day-too-low': 364,
      'same-day-with-memory': 373,
      'sunday-or-lords-feast-next': 1566,
      'temporal-next-day': 1648,
    });
  });
});
