// Petites heures et Complies face à Divinum Officium (npm run test:oracle ; phase 5, lot L9) : hymne, psaumes et
// antiennes, capitule, répons bref et verset, leçon brève et cantique de Complies, antienne de la Sainte Vierge. Ce que
// Prime a en propre (lot L14) est comparé ici aussi, et jugé dans `office-prime.test.ts`.
//
// Les jours où une règle change quelque chose : Chandeleur, Semaine sainte et octave de Pâques, Ascension, Pentecôte et
// Trinité, antiennes du 17 au 23 décembre, Noël, 2 novembre ; et, hors de 2020-2050 ou presque, la fête du Seigneur un
// dimanche de la Septuagésime à la Quinquagésime (CR n. 174). L'office de l'heure est pris dans la sortie de DO.
// Exige aussi la base publique (npm run contenu). Aucun texte n'est écrit ici.
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import type { PsalterHour } from '@vigilia/liturgy-engine';
import type { OracleHour, OracleHourName } from '../src/liturgy/hours-line.ts';
import { runWithLimit } from '../src/liturgy/hours-run.ts';
import type { MinorHourPart } from '../src/liturgy/minor-hours-reading.ts';
import { useHoursOracle } from './support/hours-process.ts';
import { compareMinorHour, type MinorHourComparison } from './support/minor-hours-comparison.ts';

const PUBLIC_DATABASE_PATH = DEFAULT_CONTENT_PATHS.publicDatabase;
const runHours = useHoursOracle();

const HOURS: readonly OracleHourName[] = ['Prima', 'Tertia', 'Sexta', 'Nona', 'Completorium'];

/** Périodes, dates comprises. */
const PERIODS: readonly (readonly [from: string, to: string])[] = [
  ['2026-02-01', '2026-02-03'],
  ['2026-03-28', '2026-04-12'],
  ['2026-05-13', '2026-05-17'],
  ['2026-05-23', '2026-05-31'],
  ['2026-10-02', '2026-10-02'],
  ['2026-11-01', '2026-11-03'],
  ['2026-12-08', '2026-12-08'],
  ['2026-12-16', '2026-12-31'],
  ['2042-02-02', '2042-02-02'],
  ['2048-02-02', '2048-02-02'],
];

let database: OpenedContentDatabase | undefined;
const comparisons: MinorHourComparison[] = [];

beforeAll(async () => {
  if (!existsSync(PUBLIC_DATABASE_PATH)) {
    throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lance « npm run contenu ».`);
  }
  database = openContentDatabase(PUBLIC_DATABASE_PATH);
  const base = { data: readCalendarData(database.rows), texts: createTextLookup(database.rows) };
  await runWithLimit(PERIODS, 2, async ([from, to]) => {
    const hours: readonly OracleHour[] = await runHours({ from, to, hours: HOURS });
    comparisons.push(...hours.flatMap((hour) => compareMinorHour(hour, base)));
  });
});
afterAll(() => database?.close());

const describeUnit = ({ date, hour, part }: MinorHourComparison) => `${date} ${hour}.${part}`;

/** Texte du moteur, égal à celui de DO : le premier test le prouve. */
function findText(date: string, hour: PsalterHour, part: MinorHourPart): string | null {
  const found = comparisons.find((unit) => unit.date === date && unit.hour === hour && unit.part === part);
  if (found === undefined) throw new Error(`Heure non demandée : ${date} ${hour}.`);
  return found.engine;
}

/** Appels des psaumes d'une heure, dans l'ordre. */
const listPsalms = (date: string, hour: PsalterHour) =>
  (findText(date, hour, 'psalmody') ?? '').match(/&psalm\([^)]*\)/gu) ?? [];

/** Jours où une partie est vide des deux côtés, à une heure. */
const listEmptyDates = (hour: PsalterHour, part: MinorHourPart) =>
  comparisons
    .filter((unit) => unit.hour === hour && unit.part === part && unit.status === 'empty')
    .map(({ date }) => date)
    .sort();

describe('petites heures et Complies égales à Divinum Officium', () => {
  test('aucun écart, et assez de textes comparés', () => {
    expect(comparisons.filter(({ status }) => status === 'different').map(describeUnit)).toEqual([]);
    const compared = comparisons.filter(({ status }) => status !== 'empty');
    expect(compared.length).toBeGreaterThan(900);
  });

  test('lignes vides, hors de Prime : au répons bref du temps pascal seulement', () => {
    const parts = comparisons
      .filter(({ hour, status }) => hour !== 'prime' && status === 'blank-lines')
      .map(({ part }) => part);
    expect(new Set(parts)).toEqual(new Set(['shortResponsory']));
  });

  test('parties vides des deux côtés : les jours qui ne les disent pas, et eux seuls', () => {
    const triduum = ['2026-04-02', '2026-04-03', '2026-04-04'];
    const octave = ['2026-04-05', '2026-04-06', '2026-04-07', '2026-04-08', '2026-04-09', '2026-04-10'];
    const allSouls = '2026-11-02';
    // Du Jeudi saint au samedi de Pâques (n. 185, 240, 243) ; le samedi, Complies sont du dimanche.
    const withoutHymn = [...triduum, ...octave, '2026-04-11', allSouls];
    for (const hour of ['terce', 'sext', 'none'] as const) {
      expect(listEmptyDates(hour, 'hymn'), hour).toEqual(withoutHymn);
      expect(listEmptyDates(hour, 'shortResponsory'), hour).toEqual(withoutHymn);
      expect(listEmptyDates(hour, 'psalmody'), hour).toEqual([allSouls]);
    }
    expect(listEmptyDates('compline', 'hymn')).toEqual([...triduum, ...octave, allSouls]);
    // Complies écrites en entier : ni psaumes à choisir, ni antienne de la Sainte Vierge (n. 181).
    for (const part of ['psalmody', 'canticle', 'shortLesson', 'finalAntiphon'] as const) {
      expect(listEmptyDates('compline', part), part).toEqual([...triduum, allSouls]);
    }
  });
});

describe('jours que la règle change : la comparaison les voit', () => {
  test('antienne de la Sainte Vierge : à Complies du 2 février, à Pâques, à la Trinité, en Avent', () => {
    const readFinal = (date: string) => findText(date, 'compline', 'finalAntiphon');
    // 30 mai : samedi soir, Complies sont déjà de la Trinité.
    const seasons = ['2026-02-01', '2026-02-02', '2026-04-05', '2026-05-30'].map(readFinal);
    expect(new Set(seasons).size).toBe(4);
    const [, afterCandlemas, paschaltide, afterPentecost] = seasons;
    expect(readFinal('2026-02-03')).toBe(afterCandlemas);
    expect(readFinal('2026-05-29')).toBe(paschaltide);
    expect(readFinal('2026-11-03')).toBe(afterPentecost);
    // En Avent, la même antienne qu'en janvier, avec un autre verset et une autre oraison.
    const firstLine = (date: string) => readFinal(date)?.split('\n')[0];
    expect(firstLine('2026-12-08')).toBe(firstLine('2026-02-01'));
    expect(readFinal('2026-12-08')).not.toBe(readFinal('2026-02-01'));
  });

  test('octave de Pâques : deux antiennes au Nunc dimittis, de Pâques au vendredi', () => {
    const readAntiphons = (date: string) =>
      (findText(date, 'compline', 'canticle') ?? '')
        .split('\n')
        .filter((line) => line.startsWith('Ant. '))
        .map((line) => line.replace('* ', ''));
    for (const date of ['2026-04-05', '2026-04-06', '2026-04-10']) {
      const [before, after] = readAntiphons(date);
      expect(after, date).not.toBe(before);
    }
    const [before, after] = readAntiphons('2026-04-11');
    expect(after).toBe(before);
  });

  test('Prime : 53 aux fêtes de Ire classe, symbole à la Trinité', () => {
    expect(listPsalms('2026-12-08', 'prime')[0]).toBe('&psalm(-53)');
    expect(listPsalms('2026-04-05', 'prime')[0]).toBe('&psalm(-53)');
    expect(listPsalms('2026-05-31', 'prime').at(-1)).toBe('&psalm(234)');
    expect(listPsalms('2026-05-24', 'prime').at(-1)).not.toBe('&psalm(234)');
  });

  test('Chandeleur un dimanche avant le Carême : antiennes propres, 117 gardé à Prime (n. 174)', () => {
    for (const date of ['2042-02-02', '2048-02-02']) {
      expect(listPsalms(date, 'prime')[0], date).toBe('&psalm(-117)');
      const antiphons = (['prime', 'terce', 'sext', 'none'] as const).map(
        (hour) => (findText(date, hour, 'psalmody') ?? '').split('\n')[0],
      );
      expect(new Set(antiphons).size, date).toBe(4);
    }
  });

  test('octave de Noël : psaumes de la férie aux petites heures (n. 175)', () => {
    expect(listPsalms('2026-12-29', 'terce')).not.toEqual(listPsalms('2026-12-25', 'terce'));
    expect(listPsalms('2026-12-29', 'compline')).toEqual(listPsalms('2026-12-25', 'compline'));
  });
});
