/**
 * Accueil sur la base publique : couleurs, titres, évangile, lendemain, gravures. Aucun texte prié n'est écrit ici. Exige
 * content/build/public.sqlite (`npm run contenu`).
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { afterAll, describe, expect, test } from 'vitest';
import { findGospelGravure } from '../../src/gravures/choose-gravure.ts';
import { formatCelebrationLink } from '../../src/liturgy/celebration-name.ts';
import { describeColorLines } from '../../src/liturgy/color-lines.ts';
import { describeDayLines } from '../../src/liturgy/day-line.ts';
import { addDays } from '../../src/liturgy/day-view.ts';
import { createAppEngine } from '../../src/liturgy/engine.ts';
import { findShownMass } from '../../src/liturgy/shown-mass.ts';
import { describeMassColors, describeMassCount } from '../../src/screens/calendar/day-words.ts';
import { describeChants } from '../../src/screens/mass/mass-heading.ts';
import { chooseDayGravure, nameDayCard } from '../../src/screens/today/day-picture.ts';
import { describeToday, type TodayContent } from '../../src/screens/today/today-content.ts';

const DATABASE_PATH = fileURLToPath(new URL('../../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${DATABASE_PATH}. Lancer d'abord « npm run contenu ».`);
}

const database = openContentDatabase(DATABASE_PATH);
const data = readCalendarData(database.rows);
const engine = createAppEngine(data, createTextLookup(database.rows), DEFAULT_ENGINE_SETTINGS);
afterAll(() => database.close());

const read = (date: string) => describeToday(engine, data, date);
const readLines = ({ day }: TodayContent) => describeDayLines(day).map(({ written }) => written);

describe('jours de la maquette', () => {
  test('mercredi 23 décembre 2026 : un jour ordinaire', () => {
    const today = read('2026-12-23');
    expect(formatCelebrationLink(today.celebration)).toBe('Messe du jour');
    expect(readLines(today)).toEqual(['Violet, 2ᵉ classe']);
    expect(nameDayCard(today.day)).toBe('Le jour liturgique');
    expect(chooseDayGravure(today.day)).toBe('avent');
    expect(today.gospelReference).toMatch(/^Luc/);
    expect(today.tomorrow?.title).toBe('In Vigilia Nativitatis Domini');
    expect(today.tomorrow?.classNumber).toBe(1);
  });

  test('dimanche 27 décembre 2026 : le dimanche dans l’octave, et la mémoire de S. Jean', () => {
    const today = read('2026-12-27');
    expect(today.day.commemorationTitles).toEqual(['S. Joannis Apostoli et Evangelistæ']);
    expect(readLines(today)).toEqual(['Blanc, 2ᵉ classe']);
    expect(chooseDayGravure(today.day)).toBe('f-noel');
    expect(describeMassCount(today.day)).toBeNull();
  });

  test('Noël : trois messes, l’évangile de celle qui s’ouvre', () => {
    const today = read('2026-12-25');
    expect(describeMassCount(today.day)).toBe('trois messes');
    expect(findShownMass(today.day)?.massNumber).toBe(1);
    expect(today.gospelReference).toMatch(/^Luc/);
  });

  test('samedi des Quatre-Temps : deux messes', () => {
    expect(describeMassCount(read('2026-12-19').day)).toBe('deux messes');
  });

  test('Vendredi saint : l’action liturgique, l’office violet et ses deux couleurs', () => {
    const today = read('2026-04-03');
    expect(formatCelebrationLink(today.celebration)).toBe('Action liturgique');
    expect(describeColorLines(today.day)).toEqual([
      { color: 'violet', allowedColor: null, text: 'Office : violet' },
      { color: 'black', allowedColor: null, text: 'Action liturgique : noir, puis violet à la communion' },
    ]);
    expect(describeMassColors(today.day)).toBe('Action liturgique : noir puis violet');
    // Texte continu : la Passion s'y lit, sans évangile à part.
    expect(today.gospelReference).toBeNull();
    // Maquettes C et D : la couleur de la page est le violet de l'office, demandé par le propriétaire.
    expect(today.day.color?.color).toBe('violet');
  });

  test('Samedi saint : la vigile pascale', () => {
    expect(formatCelebrationLink(read('2026-04-04').celebration)).toBe('Vigile pascale');
  });

  test('troisième dimanche de l’Avent : violet ou rose', () => {
    expect(readLines(read('2026-12-13'))).toEqual(['Violet ou rose, 1ʳᵉ classe']);
  });
});

test('Quatre-Temps de la Pentecôte : le Gloria se dit, dans la collecte', () => {
  // Le plan du moteur dit « pas de Gloria » : il ne parle que de la place ordinaire.
  const readChants = (date: string) =>
    describeChants(engine.ordinary(date, findShownMass(read(date).day)?.massNumber ?? 0));
  for (const date of ['2026-05-27', '2026-05-30', '2027-05-19', '2027-05-22'])
    expect(readChants(date), date).toBe('Gloria, Credo.');
  expect(readChants('2026-09-23')).toBe('Sans Gloria ni Credo.');
});

test('chaque jour de deux années a son titre, ses couleurs, son évangile et son lendemain', () => {
  const problems: string[] = [];
  let fullTextCount = 0;
  for (let date = '2026-01-01'; date < '2028-01-01'; date = addDays(date, 1)) {
    const today = read(date);
    const { day, gospelReference, tomorrow } = today;
    const lines = describeDayLines(day);
    if (day.title === '') problems.push(`${date} : sans titre`);
    if (lines.length === 0) problems.push(`${date} : sans couleur`);
    // Le fond de la page et la première pastille disent la même couleur.
    if (lines[0]?.color !== day.color?.color) problems.push(`${date} : fond et pastille différents`);
    if (tomorrow?.date !== addDays(date, 1)) problems.push(`${date} : sans lendemain`);
    const isFullText = findShownMass(day)?.isFullText === true;
    if (isFullText) fullTextCount += 1;
    // La référence se reconnaît : la carte de l'évangile a l'image de son évangéliste.
    const gravure = gospelReference === null ? null : findGospelGravure(gospelReference);
    if ((gravure === null) !== isFullText) problems.push(`${date} : évangile « ${gospelReference} »`);
  }
  expect(problems).toEqual([]);
  // Les Vendredi et Samedi saints des deux années.
  expect(fullTextCount).toBe(4);
}, 120_000);

test('l’accueil n’est noir que le 2 novembre', () => {
  const black: string[] = [];
  for (let date = '2026-01-01'; date < '2027-01-01'; date = addDays(date, 1)) {
    if (read(date).day.color?.color === 'black') black.push(date);
  }
  expect(black).toEqual(['2026-11-02']);
}, 120_000);
