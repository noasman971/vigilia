// Office des Vêpres sur la base publique (lot L6 ; ADR 0010, 4.2 ; docs/office.md, section 3) : soirs particuliers,
// modèle par classes, et les règles que chaque type d'année emploie. La comparaison avec Divinum Officium
// (`liturgie:comparer -- --hours`) dit si le choix est celui de DO ; le modèle par classes, écrit d'après les
// rubriques, ne lit aucun des nombres de rang que la concurrence compare. Exige content/build/public.sqlite
// (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeDayInDomain,
  computeDayOfWeek,
  computeEasterDate,
  convertDayOfYearToDate,
  countDaysInYear,
  createExplanationRecorder,
  createHeaderConditionContext,
  FIRST_SUPPORTED_YEAR,
  formatCivilDate,
  getRuleCatalogueEntry,
  isLeapYear,
  LAST_SUPPORTED_YEAR,
  parseCivilDate,
  readOfficeHeaders,
  type CivilDate,
  type EngineSettings,
  type HourOffice,
  type OfficeHour,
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

/** Règle qui choisit l'office, sans son préfixe. Les étapes du lot L7 (mémoires, semaine du mois) n'en sont pas. */
const choiceOf = (office: HourOffice): string => {
  const rules = office.explanation.steps.map((step) => step.ruleId.replace('concurrence.', ''));
  return rules.filter((rule) => Object.hasOwn(PHRASES, rule)).at(-1) ?? '';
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
    // Trois soirs rares, sans cas en 2020-2050 (docs/office.md, 3.2 et 3.5).
    ['1961-05-31', 'Tempora/Pent01-4', 1, 'Sancti/05-31', 'next-day-with-memory'],
    ['2000-05-31', 'Tempora/Pasc5-4', 1, 'Sancti/05-31', 'next-day-with-memory'],
    ['2000-06-30', 'Tempora/Pent02-5', 3, null, 'sacred-heart-before-precious-blood'],
    ['2020-12-07', 'Sancti/12-08', 1, null, 'first-class-next'],
    ['2021-06-10', 'Tempora/Pent02-5', 1, null, 'sunday-or-lords-feast-next'],
    ['2021-12-25', 'Sancti/12-25', 3, null, 'christmas-before-sunday'],
    ['2022-01-01', 'Sancti/01-01', 3, null, 'new-year-day-kept'],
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

describe('ce que le soir garde du jour civil, et ce qu’il prend au jour de l’office', () => {
  const YEARS = Array.from({ length: 31 }, (_, index) => 2020 + index);
  let evenings: readonly HourOffice[] = [];
  beforeAll(() => {
    evenings = YEARS.flatMap(listDays).map(vespersOf);
  }, 300_000);

  // État de DO à Vêpres, relevé le 25 décembre 2026 : `$dayname[2]` à l'octet, `$scriptura`.
  test.each([
    ['2020-01-04', 'Tempora/Nat2-0', '', 'Tempora/Nat04'],
    ['2020-03-10', 'Tempora/Quad2-2', 'Commemoratio  ad Laudes tantum: Ss. Quadraginta Martyrum', null],
    [
      '2020-03-27',
      'Tempora/Quad4-5',
      'Commemoratio  ad Laudes tantum: S. Joannis Damasceni Confessoris et Ecclesiæ Doctoris',
      null,
    ],
    ['2020-04-25', 'Sancti/04-25', 'Commemoratio: Dominica II Post Pascha', null],
    ['2021-02-24', 'Sancti/02-24', 'Commemoratio: Feria Quarta Quattuor Temporum Quadragesimæ', null],
    ['2021-07-24', 'Tempora/Pent09-0', '', 'Tempora/Pent08-6'],
    ['2021-08-21', 'Tempora/Pent13-0', '', null],
    ['2023-12-30', 'Tempora/Nat1-0', '', null],
    ['2024-09-07', 'Tempora/Pent16-0', '', 'Tempora/Pent15-6'],
    ['2024-11-09', 'Sancti/11-09', 'Commemoratio ad Laudes tantum: S. Theodori Martyris', null],
    ['2025-12-07', 'Tempora/Adv2-0', 'Commemoratio: In Conceptione Immaculata Beatæ Mariæ Virginis', null],
  ])('%s : %s, texte de la mémoire et Écriture', (iso, file, memoryTitle, scripture) => {
    const office = vespersOf(parseCivilDate(iso));
    expect([office.file, office.commemorationTitle, office.scriptureFile]).toEqual([
      file,
      memoryTitle,
      scripture,
    ]);
    const compline = computeHourOffice(parseCivilDate(iso), 'compline', data, FIDELITY);
    expect([compline.commemorationTitle, compline.scriptureFile]).toEqual(['', scripture]);
  });

  test('temps : celui du jour de l’office, comme à ses Laudes', { timeout: 300_000 }, () => {
    const seasonsAtLauds = new Map<string, HourOffice['season']>();
    const seasonAtLauds = (day: CivilDate): HourOffice['season'] => {
      const key = formatCivilDate(day);
      const season = seasonsAtLauds.get(key) ?? computeHourOffice(day, 'lauds', data, FIDELITY).season;
      seasonsAtLauds.set(key, season);
      return season;
    };
    const wrong: string[] = [];
    let changes = 0;
    for (const { date, officeDate, season } of evenings) {
      if (!isDeepStrictEqual(season, seasonAtLauds(officeDate))) wrong.push(formatCivilDate(date));
      if (!isDeepStrictEqual(season, seasonAtLauds(date))) changes += 1;
    }
    expect(wrong).toEqual([]);
    // Premières Vêpres d'un autre temps que celui du jour civil : une date civile s'y verrait.
    expect(changes).toBe(276);
  });

  test('Écriture : la férie du jour civil, le samedi soir seulement', () => {
    const withScripture = evenings.filter(({ scriptureFile }) => scriptureFile !== null);
    expect(withScripture).toHaveLength(381);
    const isSaturdayScripture = ({ date, dayOfWeek, side, scriptureFile }: HourOffice): boolean =>
      dayOfWeek === 6 &&
      side === 1 &&
      (/-6(?:Feria)?$/.test(scriptureFile ?? '') ||
        scriptureFile === `Tempora/Nat${String(date.day).padStart(2, '0')}`);
    const others = withScripture.filter((office) => !isSaturdayScripture(office));
    expect(others.map(({ date, scriptureFile }) => `${formatCivilDate(date)} ${scriptureFile}`)).toEqual([]);
  });

  test('règle du commun : celle de la forme pascale au temps pascal, à toute heure', () => {
    // S. Marc, 25 avril 2020 (`$commune` : `C1ap`) ; S. Jacques, 25 juillet 2020 (`C1`).
    const communeRuleOf = (iso: string, hour: OfficeHour) =>
      computeHourOffice(parseCivilDate(iso), hour, data, FIDELITY).ruleLines.commune?.lines;
    const ordinary = ['Psalmi Dominica', 'Antiphonas horas', 'Psalm5 Vespera=116', 'Psalm5 Vespera3=138'];
    for (const hour of ['matins', 'terce', 'vespers', 'compline'] as const) {
      expect(communeRuleOf('2020-04-25', hour)).toEqual([...ordinary, 'Una Antiphona']);
      expect(communeRuleOf('2020-07-25', hour)).toEqual(ordinary);
    }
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
      // voit pas ici : DO retient la mémoire de S. Jean, puis la perd en la disant (`hour-decision-days.test.ts`).
      '2038-07-01 Sancti/07-01 / Tempora/Pent02-5 : 1, rien',
    ]);
  });

  test('un an de chaque type', { timeout: 300_000 }, () => {
    // Hors de 2020-2050, DO s'écarte encore des classes, toujours parce qu'il compare des nombres. À soumettre. Relevé
    // dans DO même, année par année, le 25 décembre 2026 (docs/office.md, 3.5).
    expect(listClassExceptions(listYearTypes()).exceptions).toEqual([
      '2038-07-01 Sancti/07-01 / Tempora/Pent02-5 : 1, rien',
      // Fête de IIe classe avant une fête de Ire classe (`secondClassFeastBeforeFirstClass`) : le tableau dit « rien du
      // jour », DO en annonce la mémoire.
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
const PHRASES: Readonly<Record<string, readonly [side: 1 | 3, isAnnounced: boolean]>> = {
  'no-first-vespers': [3, false],
  'temporal-next-day': [1, false],
  'first-class-feast-before-sunday': [3, true],
  'new-year-day-kept': [3, false],
  'christmas-before-sunday': [3, false],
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

const isChristmasOrNewYear = ({ file }: ClassedDay): boolean => /^Sancti\/(?:12-25|01-01)$/.test(file);
const isSundayOrLordsFeast = (day: ClassedDay): boolean => day.kind === 'sunday' || day.isLordsFeast;

/**
 * Ce que dit la phrase de chaque règle des deux jours, d'après leurs classes (a : le jour ; b : le lendemain). Toutes, sauf
 * la première, supposent que b a des premières Vêpres.
 */
const PHRASE_FACTS: Readonly<Record<string, (a: ClassedDay, b: ClassedDay) => boolean>> = {
  'no-first-vespers': (_a, b) => !hasFirstVespers(b),
  'new-year-day-kept': (a) => a.file === 'Sancti/01-01',
  'temporal-next-day': () => true,
  'first-class-feast-before-sunday': (a, b) =>
    a.kind === 'feast' && b.kind === 'sunday' && a.classNumber === b.classNumber,
  'christmas-before-sunday': (a, b) => a.file === 'Sancti/12-25' && b.kind === 'sunday',
  'next-day-too-low': (a, b) => b.kind !== 'sunday' && b.classNumber > a.classNumber,
  'lords-feasts-first-kept': (a, b) => a.isLordsFeast && b.isLordsFeast,
  'lords-feast-before-sunday': (a, b) => a.isLordsFeast && b.kind === 'sunday',
  'sacred-heart-before-precious-blood': (a, b) => a.file === 'Tempora/Pent02-5' && b.file === 'Sancti/07-01',
  'same-day-too-low': (a) => a.classNumber === 4 || a.kind === 'vigil',
  'sunday-or-lords-feast-next': (_a, b) => isSundayOrLordsFeast(b),
  'first-class-next': (_a, b) => b.kind === 'feast' && b.classNumber === 1,
  'christmas-or-new-year-eve': (_a, b) => isChristmasOrNewYear(b),
  'same-day-with-memory': () => true,
  'next-day-with-memory': () => true,
};

/** Vrai si la phrase de la règle qui choisit dit faux des deux jours. */
function contradictsClasses(choice: string, a: ClassedDay, b: ClassedDay): boolean {
  if (choice !== 'no-first-vespers' && !hasFirstVespers(b)) return true;
  return !(PHRASE_FACTS[choice]?.(a, b) ?? false);
}

/** Vrai si une phrase range parmi les « offices du temps » un office de la Vierge ou d'un saint. */
function misnamesTemporal({ explanation }: HourOffice): boolean {
  return explanation.steps.some(
    ({ ruleId, parameters }) =>
      /offices du temps/.test(getRuleCatalogueEntry(ruleId).summary) &&
      [parameters.sameDay, parameters.next].some((file) => !String(file).startsWith('Tempora/')),
  );
}

/** Fichiers sans [Rank] à l'office que nomment les étapes de la concurrence (`Sancti/X-X`…). */
function listNamedWithoutRank({ date, explanation }: HourOffice): string[] {
  const conditions = createHeaderConditionContext(date, 'horas');
  return explanation.steps
    .filter(({ ruleId }) => ruleId.startsWith('concurrence.'))
    .flatMap(({ parameters }) => [parameters.file, parameters.sameDay, parameters.next])
    .filter((file) => typeof file === 'string')
    .filter((file) => (readOfficeHeaders(data, 'horas', file, conditions)?.rank ?? null) === null);
}

/** Offices dont une étape dit que la mémoire, annoncée par la règle qui choisit, ne se dit pas. */
function listLostMemories({ explanation }: HourOffice): string[] {
  const rules = /^concurrence\.(?:announced-memory-not-said|no-memory-under-highest-rank)$/;
  return explanation.steps
    .filter(({ ruleId }) => rules.test(ruleId))
    .map(({ ruleId, parameters }) => `${ruleId.replace('concurrence.', '')} ${String(parameters.file)}`);
}

/**
 * Vrai si l'explication se trompe sur la mémoire de l'autre office : annoncée par la règle qui choisit, elle se dit, ou
 * une étape, une seule, dit qu'elle ne se dit pas ; non annoncée, ni l'une ni l'autre.
 */
function contradictsAnnouncedMemory(office: HourOffice, isAnnounced: boolean): boolean {
  const said = office.commemorations.filter(({ origin }) => origin === 'concurrent').map(({ file }) => file);
  const lost = listLostMemories(office).map((line) => line.split(' ')[1]);
  if (office.concurrent === null) return isAnnounced || said.length + lost.length > 0;
  return !isAnnounced || !isDeepStrictEqual([...said, ...lost], [office.concurrent.file]);
}

/** Vrai si une phrase des mémoires contredit celles que l'heure dit (lot L7). */
function contradictsMemories({ commemorations, explanation }: HourOffice): boolean {
  const said = commemorations.map(({ id }) => id).join(', ');
  const listed = explanation.steps.filter(({ ruleId }) => ruleId === 'concurrence.vespers-memories');
  if (listed.map(({ parameters }) => parameters.list).join() !== said) return true;
  return explanation.steps.some(
    ({ ruleId, parameters }) =>
      /^concurrence\.(?:day-memory-without|september-ember-without|no-memory-under|announced-memory-not)/.test(
        ruleId,
      ) && commemorations.some(({ file, origin }) => file === parameters.file && origin !== 'embedded'),
  );
}

/** Vrai si une phrase de l'explication contredit l'office : règle qui choisit, mémoires, office dit sans Vêpres. */
function contradictsPhrase(office: HourOffice): boolean {
  const [side, isAnnounced] = PHRASES[choiceOf(office)] ?? [null, false];
  if (office.side !== side || contradictsAnnouncedMemory(office, isAnnounced)) return true;
  if (misnamesTemporal(office) || contradictsMemories(office)) return true;
  return office.explanation.steps.some(
    ({ ruleId, parameters }) =>
      /^concurrence\.(?:eve-of|vigil-ends|low-rank|all-souls)/.test(ruleId) &&
      parameters.file === office.file,
  );
}

describe('chaque type d’année', () => {
  // `temporal-same-day` et `next-day-too-low` n'y sont pas : aucun soir de 1583 à 4099. Tests sans base dans le moteur.
  // Le premier n'est pas dans PHRASES : un soir où il choisirait paraîtrait dans les contradictions.
  test('règles employées ; phrases vraies ; aucun soir sans office', { timeout: 300_000 }, () => {
    const evenings: Record<string, number> = {};
    const withoutOffice: string[] = [];
    const contradictions: string[] = [];
    const rare: string[] = [];
    const lostMemories: string[] = [];
    const withoutRank: string[] = [];
    for (const year of listYearTypes()) {
      let today = classifyDay({ year, month: 1, day: 1 });
      for (const date of listDays(year)) {
        const office = vespersOf(date);
        const nextDay = classifyDay(computeNextDay(date));
        if (contradictsClasses(choiceOf(office), today, nextDay)) {
          contradictions.push(
            `${formatCivilDate(date)} ${choiceOf(office)} : ${today.file} / ${nextDay.file}`,
          );
        }
        today = nextDay;
        withoutRank.push(...listNamedWithoutRank(office).map((file) => `${formatCivilDate(date)} ${file}`));
        const choice = choiceOf(office);
        evenings[choice] = (evenings[choice] ?? 0) + 1;
        if (/precious-blood/.test(choice)) rare.push(`${formatCivilDate(date)} ${choice}`);
        if (contradictsPhrase(office)) contradictions.push(`${formatCivilDate(date)} ${choice}`);
        lostMemories.push(...listLostMemories(office).map((line) => `${formatCivilDate(date)} ${line}`));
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
    expect(withoutRank).toEqual([]);
    expect(rare).toEqual([
      '2079-06-30 sacred-heart-before-precious-blood',
      '2152-06-30 sacred-heart-before-precious-blood',
    ]);
    // Annoncées, puis perdues sous le rang le plus haut (`or` l. 259) : Ires Vêpres d'un côté, IIes Vêpres de l'autre.
    // Relevé : DO nomme l'autre office en tête de ces Vêpres, et n'en compose pas la mémoire.
    expect(lostMemories.sort()).toEqual([
      '1940-05-01 announced-memory-not-said Sancti/05-01r',
      '2038-06-24 no-memory-under-highest-rank Sancti/06-24',
      '2051-05-31 announced-memory-not-said Sancti/05-31',
      '2056-05-31 announced-memory-not-said Sancti/05-31',
      '2067-05-11 announced-memory-not-said Sancti/05-11r',
      '2079-05-31 announced-memory-not-said Sancti/05-31',
      '2095-06-23 no-memory-under-highest-rank Sancti/06-24',
      '2140-05-11 announced-memory-not-said Sancti/05-11r',
      '2152-05-31 announced-memory-not-said Sancti/05-31',
      '2160-05-01 no-memory-under-highest-rank Sancti/05-01r',
      '2285-04-30 no-memory-under-highest-rank Sancti/05-01r',
      '2391-05-01 announced-memory-not-said Sancti/05-01r',
      '2600-05-01 no-memory-under-highest-rank Sancti/05-01r',
      '2972-04-30 no-memory-under-highest-rank Sancti/05-01r',
      '3784-06-24 no-memory-under-highest-rank Sancti/06-24',
    ]);
    expect(evenings).toEqual({
      'christmas-before-sunday': 10,
      'christmas-or-new-year-eve': 138,
      'first-class-feast-before-sunday': 9,
      'first-class-next': 209,
      'lords-feast-before-sunday': 59,
      'lords-feasts-first-kept': 10,
      'new-year-day-kept': 10,
      'next-day-with-memory': 133,
      'no-first-vespers': 20_688,
      'sacred-heart-before-precious-blood': 2,
      'same-day-too-low': 364,
      'same-day-with-memory': 373,
      'sunday-or-lords-feast-next': 1566,
      'temporal-next-day': 1648,
    });
  });

  test(
    'jour d’octave ramené au rang 4.99 (`hc` l. 979-984) : branche non portée, sans cas',
    { timeout: 300_000 },
    () => {
      const cases: string[] = [];
      for (const date of listYearTypes().flatMap(listDays)) {
        const decisions = { settings: FIDELITY, recorder: createExplanationRecorder() };
        const { winning } = viewOffice(date, { data, decisions, moment: { kind: 'second-vespers' } });
        if (/(?<!Albis )In Octava/i.test(winning.rank?.title ?? '')) cases.push(formatCivilDate(date));
      }
      expect(cases).toEqual([]);
    },
  );

  test('étapes du soir : aucune ne nomme un office ôté par un transfert (`Sancti/X-X`), ou sans [Rank]', () => {
    // Le 2 novembre 2025 est un dimanche ; la vigile du 14 août 2022 aussi ; le 20 octobre 2024, dimanche des Missions.
    const evenings = ['2025-11-01', '2025-11-02', '2022-08-14', '2022-06-23', '2024-10-20'].map(
      parseCivilDate,
    );
    const endings = evenings.map((date) =>
      vespersOf(date).explanation.steps.filter(({ ruleId }) =>
        /^concurrence\.(?:eve-of|vigil-ends|low-rank|all-souls)/.test(ruleId),
      ),
    );
    // Le 2 novembre 2025 au soir, les défunts sont au 3 (T9) : l'office nommé existe, avec son [Rank] (lot L7).
    const allSoulsOnMonday = expect.objectContaining({
      ruleId: 'concurrence.eve-of-all-souls',
      parameters: { file: 'Sancti/11-03sec' },
    });
    expect(endings).toEqual([[], [allSoulsOnMonday], [], [], []]);
    // Contrôle : quand l'office existe, l'étape est notée.
    const ending = vespersOf(parseCivilDate('2026-11-01')).explanation.steps;
    expect(ending).toContainEqual(
      expect.objectContaining({
        ruleId: 'concurrence.eve-of-all-souls',
        parameters: { file: 'Sancti/11-02' },
      }),
    );
  });
});
