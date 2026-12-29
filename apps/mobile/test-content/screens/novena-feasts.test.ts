/**
 * Fêtes proposées pour une neuvaine, calculées sur la base publique : transfert compris, ni férie ni vigile. Exige
 * content/build/public.sqlite (`npm run contenu`).
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { afterAll, describe, expect, test } from 'vitest';
import { computeNovenaStart, NOVENA_END } from '../../src/devotions/novena.ts';
import { addDays } from '../../src/liturgy/day-view.ts';
import { createAppEngine } from '../../src/liturgy/engine.ts';
import { describeCalendarDay } from '../../src/screens/calendar/calendar-days.ts';
import {
  findNovenaFeast,
  listComingFeasts,
  readFeastTitle,
} from '../../src/screens/prayers/novena-feasts.ts';

const DATABASE_PATH = fileURLToPath(new URL('../../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${DATABASE_PATH}. Lancer d'abord « npm run contenu ».`);
}
const database = openContentDatabase(DATABASE_PATH);
const data = readCalendarData(database.rows);
const engine = createAppEngine(data, createTextLookup(database.rows), DEFAULT_ENGINE_SETTINGS);
afterAll(() => database.close());

const TODAY = '2026-12-23';
const listDays = (from: string, count: number) =>
  Array.from({ length: count }, (_, index) => describeCalendarDay(engine, data, addDays(from, index)));

describe('fêtes proposées', () => {
  const feasts = listComingFeasts(listDays('2026-12-20', 380), TODAY);
  const dates = feasts.map(({ date }) => date);

  test('à venir seulement, et les grandes fêtes y sont', () => {
    expect(dates[0]).toBe('2026-12-25');
    for (const date of ['2027-01-01', '2027-01-06', '2027-03-19', '2027-03-28', '2027-05-16', '2027-08-15']) {
      expect(dates).toContain(date);
    }
  });

  test('l’Annonciation empêchée par le Jeudi saint se propose à son jour de transfert', () => {
    expect(dates).not.toContain('2027-03-25');
    expect(dates).toContain('2027-04-05');
    const feast = findNovenaFeast(engine, '2027-04-05', TODAY);
    expect(feast).toEqual({ file: 'Sancti/03-25', date: '2027-04-05' });
    expect(computeNovenaStart(feast!.date, NOVENA_END)).toBe('2027-03-27');
  });

  test('ni férie, ni vigile, ni dimanche de 2e classe', () => {
    for (const { title, classNumber } of feasts) {
      expect(title).not.toMatch(/^Feria|^Sabbato|Vigilia|infra octavam/);
      if (title.startsWith('Dominica')) expect(classNumber).toBe(1);
    }
    expect(feasts.length).toBeGreaterThan(50);
  });
});

describe('fête gardée', () => {
  test('retrouve son titre latin, tant que ce jour est le sien', () => {
    const feast = findNovenaFeast(engine, '2027-08-15', TODAY)!;
    expect(readFeastTitle(engine, data, feast)).toBe('In Assumptione Beatæ Mariæ Virginis');
    expect(readFeastTitle(engine, data, { ...feast, file: 'Sancti/08-16' })).toBeNull();
  });

  test('un jour de 3e classe se choisit aussi, depuis le calendrier ; aujourd’hui ou un jour faux, non', () => {
    expect(findNovenaFeast(engine, '2027-10-03', '2027-01-01')).not.toBeNull();
    expect(findNovenaFeast(engine, '2027-01-21', TODAY)).toEqual({
      file: 'Sancti/01-21',
      date: '2027-01-21',
    });
    expect(findNovenaFeast(engine, TODAY, TODAY)).toBeNull();
    expect(findNovenaFeast(engine, '2027-02-30', TODAY)).toBeNull();
    expect(findNovenaFeast(engine, 'demain', TODAY)).toBeNull();
  });
});
