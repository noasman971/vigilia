/**
 * Écran de la messe sur la base publique : la tête, le choix entre plusieurs messes, les blocs et leurs repères.
 * Aucun texte prié n'est écrit ici. Exige content/build/public.sqlite (`npm run contenu`).
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { afterAll, describe, expect, test } from 'vitest';
import { createAppEngine } from '../../../src/liturgy/engine.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import { findMarkBlocks } from '../../../src/reading/reading-marks.ts';
import { buildMassBlocks } from '../../../src/screens/mass/mass-blocks.ts';
import { readMassContent, type ReadyMass } from '../../../src/screens/mass/mass-content.ts';
import { followMass } from '../../../src/screens/mass/mass-request.ts';

const DATABASE_PATH = fileURLToPath(new URL('../../../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${DATABASE_PATH}. Lancer d'abord « npm run contenu ».`);
}

const database = openContentDatabase(DATABASE_PATH);
const data = readCalendarData(database.rows);
const texts = createTextLookup(database.rows);
const engine = createAppEngine(data, texts, DEFAULT_ENGINE_SETTINGS);
afterAll(() => database.close());

function read(date: string, massNumber: number | null = null): ReadyMass {
  const followed = followMass(null, { date, massNumber }, '2026-12-23');
  const mass = readMassContent({ engine, data, texts }, followed, DEFAULT_SETTINGS);
  if (mass.status === 'failed') throw new Error(mass.detail);
  return mass;
}

const buildBlocks = ({ heading, page }: ReadyMass, isFoldOpen: boolean) =>
  buildMassBlocks({ heading, page, language: 'latin', keepsPreviousVersion: false, isFoldOpen });

test('« aujourd’hui » ne se dit que du jour du téléphone', () => {
  const readWords = (date: string) => {
    const { page } = read(date);
    const line = page.blocks.find(({ id }) => id === 'gloria-omission-part');
    return [line?.spoken, page.parts.find(({ id }) => id === 'gloria')?.omittedWords];
  };
  expect(readWords('2026-12-23')).toEqual(['Pas de Gloria aujourd’hui.', 'pas aujourd’hui']);
  expect(readWords('2026-11-02')).toEqual(['Pas de Gloria à cette messe.', 'pas à cette messe']);
});

describe('tête de la page', () => {
  test('mercredi 23 décembre 2026 : une seule messe', () => {
    expect(read('2026-12-23').heading).toMatchObject({
      ...{ celebration: 'Messe', lampColor: 'violet', choices: [], isVerifiedYear: true },
      colorLine: { text: 'Violet' },
    });
  });

  test('Noël : trois messes, celle qu’on demande est montrée', () => {
    const { heading } = read('2026-12-25', 2);
    expect(heading.massNumber).toBe(2);
    expect(heading.lampColor).toBe('white');
    expect(heading.choices.map(({ massNumber, isShown }) => [massNumber, isShown])).toEqual([
      [1, false],
      [2, true],
      [3, false],
    ]);
  });

  test('samedi des Quatre-Temps : deux messes du même titre se distinguent par leur forme', () => {
    const { choices } = read('2026-12-19').heading;
    expect(choices).toHaveLength(2);
    expect(new Set(choices.map(({ title }) => title)).size).toBe(1);
    expect(new Set(choices.map(({ form }) => form)).size).toBe(2);
    expect(choices.every(({ form }) => form !== null)).toBe(true);
  });

  test('Vendredi saint : action liturgique, lampe éteinte, pas de préface', () => {
    expect(read('2026-04-03').heading).toMatchObject({
      ...{ celebration: 'Action liturgique', lampColor: 'black', prefaceTitle: null },
      colorLine: { text: 'Noir, puis violet à la communion' },
    });
  });
});

/** Jours aux pages les plus différentes : ordinaire, plusieurs messes, Semaine sainte, défunts. */
const DAYS = ['2026-12-23', '2026-12-25', '2026-12-19', '2026-03-29', '2026-04-02', '2026-04-03'];
const OTHER_DAYS = ['2026-04-04', '2026-10-07', '2026-11-02'];

describe.each([...DAYS, ...OTHER_DAYS])('blocs du %s', (date) => {
  test.each([true, false])(
    'identifiants uniques, et chaque repère a son bloc (prières dépliées : %s)',
    (isOpen) => {
      const { blocks, marks } = buildBlocks(read(date), isOpen);
      expect(new Set(blocks.map(({ id }) => id)).size).toBe(blocks.length);
      const places = findMarkBlocks(marks, blocks);
      expect(places).not.toContain(-1);
      expect(places).toEqual([...places].sort((a, b) => a - b));
    },
  );

  test('chaque partie dite a une source, et une seule', () => {
    const mass = read(date);
    const { blocks } = buildBlocks(mass, true);
    const said = mass.page.parts.filter(({ isOmitted }) => !isOmitted);
    expect(blocks.filter(({ kind }) => kind === 'source').map(({ partId }) => partId)).toEqual(
      said.map(({ id }) => id),
    );
    expect(said.every(({ sources }) => sources.length > 0)).toBe(true);
  });
});
