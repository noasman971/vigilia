/**
 * Calendrier sur la base publique : décembre 2026 comme la maquette, et les jours où la messe n'a pas la
 * couleur de l'office. Valeurs relevées le 23 décembre 2026 avec `liturgy-cli day <date>` et `mass <date>`
 * (politique `current`). Exige content/build/public.sqlite (`npm run contenu`).
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeLiturgicalDay,
  DEFAULT_ENGINE_SETTINGS,
  parseCivilDate,
  planMass,
} from '@vigilia/liturgy-engine';
import { afterAll, describe, expect, test } from 'vitest';
import { describeCalendarDay, loadCalendarMonth } from '../../../src/screens/calendar/calendar-days.ts';
import {
  describeDayForReader,
  describeMassColors,
  isProminentDay,
} from '../../../src/screens/calendar/day-words.ts';

const DATABASE_PATH = fileURLToPath(new URL('../../../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${DATABASE_PATH}. Lancer d'abord « npm run contenu ».`);
}

const database = openContentDatabase(DATABASE_PATH);
const data = readCalendarData(database.rows);
afterAll(() => database.close());

const engine = {
  day: (date: string) => computeLiturgicalDay(parseCivilDate(date), data, DEFAULT_ENGINE_SETTINGS),
  plan: (date: string) => planMass(parseCivilDate(date), data, DEFAULT_ENGINE_SETTINGS),
};

test('décembre 2026 : jours encadrés, gras, et grands jours de la liste', { timeout: 60_000 }, async () => {
  const month = await loadCalendarMonth(engine, data, '2026-12', { aborted: false });
  const views = month?.days.map(({ view }) => view) ?? [];
  const listDays = (isKept: (view: NonNullable<(typeof views)[number]>) => boolean) =>
    views.filter((view) => view !== null && isKept(view)).map((view) => Number(view?.date.slice(8)));
  expect(views).toHaveLength(31);
  expect(views).not.toContain(null);
  expect(listDays((view) => view.classNumber === 1)).toEqual([6, 8, 13, 20, 24, 25]);
  expect(listDays((view) => view.classNumber === 2)).toEqual([
    16, 17, 18, 19, 21, 22, 23, 26, 27, 28, 29, 30, 31,
  ]);
  expect(listDays(isProminentDay)).toEqual([6, 8, 13, 20, 24, 25, 27]);
});

describe('ce que dit le lecteur d’écran', () => {
  test.each([
    [
      '2026-12-08',
      'Mardi 8 décembre, In Conceptione Immaculata Beatæ Mariæ Virginis, Blanc, première classe, ' +
        'Mémoire : Feria III infra Hebdomadam II Adventus',
    ],
    ['2026-12-13', 'Dimanche 13 décembre, Dominica III Adventus, Violet ou rose, première classe'],
    [
      '2026-12-19',
      'Samedi 19 décembre, Sabbato Quattuor Temporum Adventus, Violet, deuxième classe, deux messes',
    ],
    [
      '2026-12-25',
      'Vendredi 25 décembre, Début du temps de Noël, In Nativitate Domini, Blanc, première classe, trois messes',
    ],
    [
      '2026-12-27',
      'Dimanche 27 décembre, Dominica Infra Octavam Nativitatis, Blanc, deuxième classe, ' +
        'Mémoire : S. Joannis Apostoli et Evangelistæ',
    ],
  ])('%s', (date, words) => {
    expect(describeDayForReader(describeCalendarDay(engine, data, date), '2026-12-23')).toBe(words);
  });

  test('après 2050, l’année n’est pas vérifiée, et c’est dit', () => {
    const day = describeCalendarDay(engine, data, '2051-01-01');
    expect(describeDayForReader(day, '2026-12-23')).toMatch(/Non vérifié pour cette année\.$/u);
  });
});

test.each([
  ['2026-03-29', 'Messe : rouge puis violet'],
  ['2026-04-02', 'Messes : blanc'],
  ['2026-04-03', 'Action liturgique : noir puis violet'],
  ['2026-04-04', 'Vigile pascale : violet puis blanc'],
  ['2026-05-23', 'Messe : rouge'],
  ['2026-12-23', null],
])('couleur de la messe, %s', (date, words) => {
  const { view } = describeCalendarDay(engine, data, date);
  expect(view === null ? 'jour non calculé' : describeMassColors(view)).toBe(words);
});
