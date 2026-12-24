/** Noms des temps liturgiques et premier jour de chacun. Dates tirées du Code (n. 71-77), pour 2026. */
import { computeLiturgicalSeason, parseCivilDate } from '@vigilia/liturgy-engine';
import { expect, test } from 'vitest';
import { addDays } from '../../src/liturgy/day-view.ts';
import { isFirstDayOfPeriod, PERIOD_WORDS } from '../../src/liturgy/season-words.ts';

test('en 2026, un seul premier jour par temps, avec son nom', () => {
  const starts: string[] = [];
  for (let date = '2026-01-01'; date <= '2026-12-31'; date = addDays(date, 1)) {
    const civilDate = parseCivilDate(date);
    if (!isFirstDayOfPeriod(civilDate)) continue;
    starts.push(`${date.slice(5)} ${PERIOD_WORDS[computeLiturgicalSeason(civilDate).period].start}`);
  }
  expect(starts).toEqual([
    '01-06 Début du temps de l’Épiphanie',
    '01-14 Début du temps après l’Épiphanie',
    '02-01 Début du temps de la Septuagésime',
    '02-18 Début du Carême',
    '03-22 Début du temps de la Passion',
    '03-29 Début de la Semaine sainte',
    '04-05 Début du temps pascal',
    '05-14 Début du temps de l’Ascension',
    '05-24 Début de l’octave de la Pentecôte',
    '05-31 Début du temps après la Pentecôte',
    '11-29 Début de l’Avent',
    '12-25 Début du temps de Noël',
  ]);
});

test('le premier jour accepté par le moteur ne fait rien échouer', () => {
  expect(isFirstDayOfPeriod({ year: 1583, month: 1, day: 1 })).toBe(false);
});

test('chaque « Début » reprend le nom du temps', () => {
  for (const { name, start } of Object.values(PERIOD_WORDS)) {
    expect(start.toLowerCase()).toContain(name.toLowerCase());
  }
});
