/**
 * Écran Aujourd'hui sur la base publique : couleurs, premiers mots, ligne de la messe. Aucun texte prié
 * n'est écrit ici : seulement ses deux premiers mots, assez pour reconnaître le passage. Exige
 * content/build/public.sqlite (`npm run contenu`).
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { textOf } from '@vigilia/text-markup';
import { afterAll, describe, expect, test } from 'vitest';
import { addDays } from '../../src/liturgy/day-view.ts';
import { createAppEngine } from '../../src/liturgy/engine.ts';
import { selectLampColor } from '../../src/liturgy/color-lines.ts';
import {
  describeMassCount,
  describeToday,
  type TodayContent,
} from '../../src/screens/today/today-content.ts';

const DATABASE_PATH = fileURLToPath(new URL('../../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${DATABASE_PATH}. Lancer d'abord « npm run contenu ».`);
}

const database = openContentDatabase(DATABASE_PATH);
const data = readCalendarData(database.rows);
const engine = createAppEngine(data, createTextLookup(database.rows), DEFAULT_ENGINE_SETTINGS);
afterAll(() => database.close());

const read = (date: string) => describeToday(engine, data, date);

function readWords({ shownMass }: TodayContent) {
  const words = shownMass.status === 'ready' ? shownMass.words : null;
  if (words === null) return null;
  const [first, second] = textOf(words.block).split(' ');
  return [words.origin, `${first} ${second}`, words.isCut];
}

const readDetail = ({ shownMass }: TodayContent) => (shownMass.status === 'ready' ? shownMass.detail : null);

describe('jours de la maquette', () => {
  test('mercredi 23 décembre 2026 : un jour ordinaire', () => {
    const today = read('2026-12-23');
    expect(today.day.isFeast).toBe(false);
    expect(today.celebration).toBe('Messe');
    expect(today.colorLines.map(({ text }) => text)).toEqual(['Violet']);
    expect(readDetail(today)).toEqual({
      chants: 'Sans Gloria ni Credo',
      preface: { text: 'préface commune', language: 'fr' },
    });
    expect(today.tomorrow?.title).toBe('In Vigilia Nativitatis Domini');
    expect(today.tomorrow?.classNumber).toBe(1);
  });

  test('dimanche 27 décembre 2026 : la page de titre et l’introït entier', () => {
    const today = read('2026-12-27');
    expect(today.day.isFeast).toBe(true);
    expect(today.day.commemorationTitles).toHaveLength(1);
    expect(readWords(today)).toEqual(['introit', 'Dum médium', false]);
    expect(today.shownPlace).toBeNull();
  });

  test('Noël : trois messes, l’introït de la première', () => {
    const today = read('2026-12-25');
    expect(describeMassCount(today.day)).toBe('trois messes');
    expect(today.shownPlace).toBe(1);
    expect(readWords(today)).toEqual(['introit', 'Dóminus dixit', false]);
  });

  test('samedi des Quatre-Temps : deux messes, un jour ordinaire', () => {
    const today = read('2026-12-19');
    expect(today.day.isFeast).toBe(false);
    expect(describeMassCount(today.day)).toBe('deux messes');
  });

  test('Quatre-Temps de la Pentecôte : le Gloria se dit, dans la collecte', () => {
    // Le plan du moteur dit « pas de Gloria » : il ne parle que de la place ordinaire.
    for (const date of ['2026-05-27', '2026-05-30', '2027-05-19', '2027-05-22'])
      expect(readDetail(read(date))?.chants, date).toBe('Gloria et Credo');
    expect(readDetail(read('2026-09-23'))?.chants).toBe('Sans Gloria ni Credo');
  });

  test('Vendredi saint : l’action liturgique et ses deux couleurs', () => {
    const today = read('2026-04-03');
    expect(today.celebration).toBe('Action liturgique');
    expect(today.colorLines).toEqual([
      { color: 'violet', allowedColor: null, text: 'Office : violet' },
      { color: 'black', allowedColor: null, text: 'Action liturgique : noir, puis violet à la communion' },
    ]);
    expect(readWords(today)).toEqual(['full-text', 'Deus, qui', true]);
    expect(readDetail(today)).toBeNull();
    // Maquette C : la lueur violette de l'office, demandée par le propriétaire.
    expect(selectLampColor(today.day)).toBe('violet');
  });

  test('Samedi saint : la vigile pascale, sans « Orémus » en tête', () => {
    const today = read('2026-04-04');
    expect(today.celebration).toBe('Vigile pascale');
    expect(readWords(today)).toEqual(['full-text', 'Deus, qui', true]);
  });

  test('troisième dimanche de l’Avent : violet ou rose', () => {
    expect(read('2026-12-13').colorLines.map(({ text }) => text)).toEqual(['Violet ou rose']);
  });
});

test('chaque jour de deux années a ses couleurs, ses premiers mots et son lendemain', () => {
  const problems: string[] = [];
  for (let date = '2026-01-01'; date < '2028-01-01'; date = addDays(date, 1)) {
    const today = read(date);
    const words = today.shownMass.status === 'ready' ? today.shownMass.words : null;
    const text = words === null ? '' : textOf(words.block);
    if (today.colorLines.length === 0) problems.push(`${date} : sans couleur`);
    if (words === null || words.block.kind === 'missing') problems.push(`${date} : sans premiers mots`);
    // Ni marque de la base, ni psaume, ni jeton : l'antienne seule.
    if (/[!$&@_⟦<>]|^[vV]\. /.test(text)) problems.push(`${date} : marque dans « ${text} »`);
    if (today.tomorrow === null) problems.push(`${date} : sans lendemain`);
  }
  expect(problems).toEqual([]);
}, 120_000);

test('un jour ordinaire dit toujours le Gloria, le Credo et la préface de sa messe', () => {
  const problems: string[] = [];
  for (let date = '2026-01-01'; date < '2027-01-01'; date = addDays(date, 1)) {
    const today = read(date);
    if (!today.day.isFeast && readDetail(today)?.preface == null) problems.push(date);
  }
  expect(problems).toEqual([]);
}, 120_000);

test('la lampe n’est éteinte que le 2 novembre', () => {
  const unlit: string[] = [];
  for (let date = '2026-01-01'; date < '2027-01-01'; date = addDays(date, 1)) {
    if (selectLampColor(read(date).day) === 'black') unlit.push(date);
  }
  expect(unlit).toEqual(['2026-11-02']);
}, 120_000);
