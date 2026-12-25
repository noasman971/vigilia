// Matines face à Divinum Officium (npm run test:oracle ; phase 5, lots L12 et L13) : invitatoire, hymne, psaumes,
// antiennes et versets, absolutions et bénédictions, leçons, répons et Te Deum ; le script de ces trois sections ; et tout
// le texte affiché, oraison comprise.
//
// Les jours où une règle change quelque chose, et des jours rares hors de 2020-2050. L'office de l'heure est pris dans la
// sortie de DO ; choisi par le moteur : `office-whole-hours.test.ts`. Exige aussi la base publique (npm run contenu). Aucun texte n'est écrit ici.
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import type { ComparableValue } from '../src/liturgy/comparable-day.ts';
import type { OracleHour } from '../src/liturgy/hours-line.ts';
import { runWithLimit } from '../src/liturgy/hours-run.ts';
import { useHoursOracle } from './support/hours-process.ts';
import {
  compareMatins,
  compareWholeMatins,
  listMatinsExplanationProblems,
  type MATINS_KEYS,
  type MatinsComparison,
  type WholeMatins,
} from './support/matins-comparison.ts';

const PUBLIC_DATABASE_PATH = DEFAULT_CONTENT_PATHS.publicDatabase;
const runHours = useHoursOracle();

type MatinsKey = (typeof MATINS_KEYS)[number];

/** Périodes, dates comprises. */
const PERIODS: readonly (readonly [from: string, to: string])[] = [
  // Vigile de l'Épiphanie, Épiphanie, sainte Famille ; S. Agnès, une IIIe classe à antiennes propres.
  ['2026-01-05', '2026-01-13'],
  ['2026-01-17', '2026-01-21'],
  // Septuagésime ; mercredi du second schéma, Ier dimanche de Carême ; Passion ; triduum, Pâques et son octave.
  ['2026-02-01', '2026-02-02'],
  ['2026-02-18', '2026-02-22'],
  ['2026-03-22', '2026-03-25'],
  ['2026-04-02', '2026-04-13'],
  // Samedi de la Vierge, avant le Carême et au temps pascal.
  ['2026-02-14', '2026-02-14'],
  ['2026-04-18', '2026-04-18'],
  // Fêtes du temps pascal, Ascension et les jours qui la suivent, Pentecôte.
  ['2026-05-01', '2026-05-03'],
  ['2026-05-11', '2026-05-18'],
  ['2026-05-23', '2026-05-25'],
  // Un dimanche, un lundi, un mercredi ; dimanche d'octobre ; Toussaint, défunts.
  ['2026-07-05', '2026-07-08'],
  ['2026-10-04', '2026-10-04'],
  ['2026-11-01', '2026-11-02'],
  // Avent, Conception de la Vierge, vigile de Noël, Noël et son octave.
  ['2026-12-01', '2026-12-08'],
  ['2026-12-24', '2026-12-31'],
  // Annonciation remise après l'octave de Pâques ; vigile de Noël un dimanche.
  ['2027-04-05', '2027-04-05'],
  ['2028-12-24', '2028-12-24'],
  // Explication d'une leçon : commun sans répons à l'office ; leçon abrégée sans ancienne 4e, avec celle du commun.
  ['2020-08-22', '2020-08-22'],
  ['2020-10-23', '2020-10-23'],
  // Leçons : jours que nomme une décision (S. Jacques, 12 janvier, S. Paul) ; Écriture de S. Jacques le 11 mai ;
  // dimanche dans l'octave de Noël.
  ['2021-05-02', '2021-05-02'],
  ['2030-01-12', '2030-01-12'],
  ['2027-01-25', '2027-01-25'],
  ['2020-05-11', '2020-05-11'],
  ['2024-12-29', '2024-12-29'],
  // Quatre-Temps : Carême, Pentecôte, septembre, Avent.
  ['2026-02-25', '2026-02-28'],
  ['2026-05-27', '2026-05-30'],
  ['2026-09-23', '2026-09-26'],
  ['2026-12-16', '2026-12-19'],
  // Vigiles de S. Jean et de l'Assomption ; semaines du mois, d'août à novembre ; dédicace des basiliques.
  ['2026-06-23', '2026-06-24'],
  ['2026-08-14', '2026-08-15'],
  ['2026-08-30', '2026-09-01'],
  ['2026-10-25', '2026-10-27'],
  ['2026-11-07', '2026-11-09'],
  ['2026-11-15', '2026-11-18'],
  // Hors de 2020-2050 : début de l'épître de S. Jean, le lendemain de son 6 mai.
  ['1989-05-07', '1989-05-07'],
  // Hors de 2020-2050 : Pâques le 23 mars, l'Annonciation et S. Joseph remis ; Pâques le 24 avril, S. Marc remis.
  ['2008-03-31', '2008-04-01'],
  ['2011-04-25', '2011-04-26'],
];

let database: OpenedContentDatabase | undefined;
const comparisons: MatinsComparison[] = [];
const wholes: WholeMatins[] = [];
const explanationProblems: string[] = [];

beforeAll(async () => {
  if (!existsSync(PUBLIC_DATABASE_PATH)) {
    throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lance « npm run contenu ».`);
  }
  database = openContentDatabase(PUBLIC_DATABASE_PATH);
  const base = { data: readCalendarData(database.rows), texts: createTextLookup(database.rows) };
  await runWithLimit(PERIODS, 2, async ([from, to]) => {
    const hours: readonly OracleHour[] = await runHours({ from, to, hours: ['Matutinum'] });
    comparisons.push(...hours.flatMap((hour) => compareMatins(hour, base)));
    wholes.push(...hours.map((hour) => compareWholeMatins(hour, base)));
    explanationProblems.push(...hours.flatMap((hour) => listMatinsExplanationProblems(hour, base)));
  });
});
afterAll(() => database?.close());

/** Valeur du moteur, égale à celle de DO : le premier test le prouve. */
function findValue(date: string, part: MatinsKey): ComparableValue {
  const found = comparisons.find((unit) => unit.date === date && unit.what === part);
  if (found === undefined) throw new Error(`Matines non demandées : ${date}.`);
  return found.engine;
}

const findList = (date: string, part: MatinsKey): readonly string[] =>
  findValue(date, part) as readonly string[];

/** Antiennes dites avant leurs psaumes, nocturne par nocturne. */
const listAntiphons = (date: string): readonly string[][] =>
  findList(date, 'nocturns')
    .filter((_, index) => index % 2 === 0)
    .map((psalmody) => psalmody.match(/^Ant\. .*\n(?=&psalm)/gmu) ?? []);

const listVersicles = (date: string): readonly string[] =>
  findList(date, 'nocturns').filter((_, index) => index % 2 === 1);

const countPsalms = (date: string): number =>
  findList(date, 'nocturns')
    .join('\n')
    .match(/^&psalm\(/gmu)?.length ?? 0;

const listEmptyDates = (part: MatinsKey) =>
  comparisons
    .filter(({ what, status }) => what === part && status === 'bothEmpty')
    .map(({ date }) => date)
    .sort();

describe('Matines égales à Divinum Officium', () => {
  test('aucun écart : ni une clé, ni une ligne du script', () => {
    const failed = comparisons.filter(({ status }) => status === 'different' || status === 'not-assembled');
    expect(failed.map(({ date, what }) => `${date} ${what}`)).toEqual([]);
    // Huit clés et trois sections par jour ; aucune n'est égale aux lignes vides près.
    const days = new Set(comparisons.map(({ date }) => date)).size;
    expect(comparisons).toHaveLength(11 * days);
    expect(comparisons.filter(({ status }) => status === 'identicalModuloBlankLines')).toEqual([]);
    expect(comparisons.filter(({ status }) => status === 'identical').length).toBeGreaterThan(500);
  });

  test('parties vides des deux côtés : les jours qui ne les disent pas, et eux seuls', () => {
    const triduum = ['2026-04-02', '2026-04-03', '2026-04-04'];
    const allSouls = '2026-11-02';
    const octave = ['05', '06', '07', '08', '09', '10', '11'].map((day) => `2026-04-${day}`);
    // Pâques le 24 avril 2011 : le 25 et le 26 sont dans l'octave.
    const easterWeek = ['2011-04-25', '2011-04-26'];
    expect(listEmptyDates('invitatory')).toEqual(['2026-01-06', ...triduum]);
    expect(listEmptyDates('hymn')).toEqual([...easterWeek, '2026-01-06', ...triduum, ...octave, allSouls]);
    expect(listEmptyDates('nocturns')).toEqual([]);
    expect(listEmptyDates('absolutions')).toEqual([...triduum, allSouls]);
    expect(listEmptyDates('benedictions')).toEqual([...triduum, allSouls]);
    for (const key of ['lessons', 'responsories', 'teDeum'] as const) expect(listEmptyDates(key)).toEqual([]);
  });

  test('Matines entières : tout le texte affiché, oraison comprise', () => {
    const days = new Set(comparisons.map(({ date }) => date)).size;
    expect(wholes).toHaveLength(days);
    for (const { date, reference, engine } of wholes) {
      expect(engine, date).toBe(reference);
      expect(engine.length, date).toBeGreaterThan(2000);
    }
  });
});

test('explication : chaque leçon dit une source, celle où elle se lit, et celle de son répons', () => {
  expect(explanationProblems).toEqual([]);
});

describe('jours que la règle change : la comparaison les voit', () => {
  test('nocturnes et psaumes : trois fois trois, neuf, ou trois (n. 161-163)', () => {
    const count = (date: string) => [listVersicles(date).length, countPsalms(date)];
    for (const date of ['2026-12-25', '2026-12-08', '2026-05-14', '2027-04-05', '2026-04-03']) {
      expect(count(date), date).toEqual([3, 9]);
    }
    for (const date of ['2026-01-21', '2026-04-12', '2026-05-15', '2026-12-01', '2026-12-06']) {
      expect(count(date), date).toEqual([1, 9]);
    }
    for (const date of ['2026-04-05', '2026-04-11', '2026-05-24']) expect(count(date), date).toEqual([1, 3]);
  });

  test('S. Agnès : les neuf antiennes de sa fête, dans un seul nocturne', () => {
    const [antiphons] = listAntiphons('2026-01-21');
    expect(new Set(antiphons).size).toBe(9);
    expect(antiphons).not.toEqual(listAntiphons('2026-07-08')[0]);
  });

  test('temps pascal : une antienne le dimanche et en semaine ; toutes à l’Ascension ; une par nocturne aux fêtes', () => {
    const count = (date: string) => listAntiphons(date).map((antiphons) => antiphons.length);
    expect(count('2026-04-12')).toEqual([1]);
    expect(count('2026-04-13')).toEqual([1]);
    expect(count('2026-05-14')).toEqual([3, 3, 3]);
    expect(count('2026-05-15')).toEqual([1]);
    expect(count('2026-05-01')).toEqual([1, 1, 1]);
    expect(listAntiphons('2026-04-12')).not.toEqual(listAntiphons('2026-04-13'));
  });

  test('Annonciation remise au temps pascal : son IIIe nocturne a l’antienne que la règle nomme', () => {
    const inLent = listAntiphons('2026-03-25').flat();
    for (const date of ['2027-04-05', '2008-03-31']) {
      const [, , third] = listAntiphons(date);
      expect(third, date).toHaveLength(1);
      // En Carême, elle est au dernier psaume du même nocturne, sans « allelúja » à dire.
      expect(inLent.indexOf(third![0]!), date).toBe(8);
    }
  });

  test('versets : de l’Ascension, du 24 décembre, de l’Avent ; le dimanche au psautier, le troisième', () => {
    const ascension = listVersicles('2026-05-14');
    expect(ascension[1]).toBe(listVersicles('2026-05-15')[0]);
    expect(ascension[2]).toBe(listVersicles('2026-05-16')[0]);
    expect(ascension[0]).toBe(listVersicles('2026-05-18')[0]);
    expect(listVersicles('2026-12-24')).toEqual(listVersicles('2028-12-24'));
    expect(listVersicles('2026-12-24')).not.toEqual(listVersicles('2026-12-03'));
    // Avent : le mardi a le deuxième, le dimanche le premier ; un saint (S. François Xavier), celui du psautier.
    expect(listVersicles('2026-12-01')).not.toEqual(listVersicles('2026-12-06'));
    for (const date of ['2026-12-01', '2026-12-06']) {
      expect(listVersicles('2026-12-03'), date).not.toEqual(listVersicles(date));
    }
    expect(listVersicles('2026-07-05')).toEqual(listVersicles('2026-02-01'));
  });

  test('invitatoire : coupé à la Septuagésime, au temps de la Passion et le lundi', () => {
    const readLines = (date: string) => String(findValue(date, 'invitatory')).split('\n');
    const whole = readLines('2026-07-08');
    const [septuagesima, passiontide, monday] = ['2026-02-01', '2026-03-23', '2026-07-06'].map(readLines);
    expect(septuagesima![2]!.length).toBeLessThan(whole[2]!.length);
    expect(monday![2]!.length).toBeLessThan(whole[2]!.length);
    expect(passiontide!.length).toBe(whole.length - 1);
    expect(passiontide).toContain('&Gloria2');
    expect(whole).toContain('&Gloria');
  });

  test('bénédictions : de l’Évangile, du saint, de la Vierge le samedi, de Noël', () => {
    const readBlessings = (date: string) => findList(date, 'benedictions');
    const [gospel] = readBlessings('2026-05-23');
    expect(readBlessings('2026-12-08')[6]).toBe(gospel);
    // Noël : trois évangiles, donc une autre deuxième bénédiction que l'Ascension.
    expect(readBlessings('2026-12-25')[7]).not.toBe(readBlessings('2026-05-14')[7]);
    expect(readBlessings('2026-12-06')[0]).not.toBe(gospel);
    // S. Agnès, vierge ; S. Antoine, abbé.
    expect(readBlessings('2026-01-21')[1]).not.toBe(readBlessings('2026-01-17')[1]);
    const ourLady = ['2026-02-14', '2026-04-18'].map((date) => findList(date, 'absolutions'));
    expect(ourLady[0]).toEqual(ourLady[1]);
    expect(ourLady[0]).not.toEqual(findList('2026-01-17', 'absolutions'));
  });
});
