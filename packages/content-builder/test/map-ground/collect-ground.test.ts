// La commande, de la planète aux fichiers de la bibliothèque : une planète inventée, aucun réseau.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { collectGround, takeSample, writeGround } from '../../src/map-ground/collect-ground.ts';
import { readGroundOptions } from '../../src/map-ground/ground-options.ts';
import { openPlanetArchive } from '../../src/map-ground/planet-archive.ts';
import type { WantedTile } from '../../src/map-ground/wanted-tiles.ts';
import { writePlanet, writeVectorTile, type FixtureLayers } from './tile-fixtures.ts';

let directory = '';
beforeEach(() => void (directory = mkdtempSync(join(tmpdir(), 'vigilia-fond-'))));
afterEach(() => rmSync(directory, { recursive: true, force: true }));

const place = (name: string): FixtureLayers => ({
  place: [{ kind: 'point', parts: [[[400, 400]]], tags: { class: 'city', name, rank: 1 } }],
});
const EUROPE: WantedTile = { zoom: 4, column: 8, row: 5, file: 'monde' };
const SEA: WantedTile = { zoom: 4, column: 0, row: 0, file: 'monde' };
const PARIS: WantedTile = { zoom: 8, column: 129, row: 88, file: 'fr' };
const NOWHERE: WantedTile = { zoom: 8, column: 5, row: 5, file: 'fr' };

const PLANET = writePlanet([
  { ...EUROPE, bytes: writeVectorTile(place('Paris')) },
  { ...SEA, bytes: writeVectorTile({ housenumber: [] }) },
  { ...PARIS, bytes: writeVectorTile(place('Étampes')) },
]);

async function collect(wanted: readonly WantedTile[]) {
  let asked = 0;
  const archive = await openPlanetArchive((from, length) => {
    asked += 1;
    return Promise.resolve(PLANET.slice(from, from + length));
  });
  const opened = asked;
  const ground = await collectGround({ archive, wanted, keptIn: directory, report: () => undefined });
  return { ground, asked: asked - opened };
}

describe('le fond, rangé par pays', () => {
  const wanted = [EUROPE, SEA, PARIS, NOWHERE];

  it('un document par tuile, sous le nom que lit l’app ; une tuile vide ne s’écrit pas', async () => {
    const { ground } = await collect(wanted);
    expect(Object.fromEntries(ground)).toEqual({
      monde: { 'map/4/8/5': { n: [[100, 100, 'Paris', 21]] } },
      fr: { 'map/8/129/88': { n: [[100, 100, 'Étampes', 1]] } },
    });
  });

  it('arrêté puis relancé, ne redemande aucune tuile', async () => {
    const first = await collect(wanted);
    const again = await collect(wanted);
    expect(first.asked).toBeGreaterThan(0);
    expect(again.asked).toBe(0);
    expect(again.ground).toEqual(first.ground);
  });
});

describe('l’écriture', () => {
  const ground = new Map([['fr', { 'map/8/129/88': { e: 'M0 0l9 9 0 9z' } }]]);

  it('un fichier par pays, que la bibliothèque sait lire ; refait, il se remplace', () => {
    writeGround(directory, ground);
    writeGround(directory, ground);
    expect(readdirSync(directory)).toEqual(['fr.json']);
    expect(JSON.parse(readFileSync(join(directory, 'fr.json'), 'utf8'))).toEqual({
      documents: { 'map/8/129/88': { e: 'M0 0l9 9 0 9z' } },
    });
  });

  it('ne se mêle pas à un autre fond, et ne l’efface pas', () => {
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, 'zoom-08.json'), '{}');
    expect(() => writeGround(directory, ground)).toThrow(/zoom-08\.json/);
    expect(readdirSync(directory)).toEqual(['zoom-08.json']);
  });
});

describe('les options', () => {
  it('sans rien : compter pour l’app publique, sans télécharger', () => {
    expect(readGroundOptions([])).toEqual({ scope: 'public', isDownloading: false });
  });
  it('les pays, le téléchargement, l’essai et le dossier', () => {
    const args = ['--prive', '--pays=FR,it', '--telecharger', '--essai=4', '--dossier=.cache/essai'];
    expect(readGroundOptions(args)).toEqual({
      ...{ scope: 'private', isDownloading: true },
      ...{ countries: ['fr', 'it'], sample: 4, directory: '.cache/essai' },
    });
  });
  it.each(['--pays=', '--pays=france', '--essai=0', '--essai=x', '--tout'])('refuse « %s »', (option) => {
    expect(() => readGroundOptions([option])).toThrow(/Usage/);
  });
});

it('un essai prend quelques tuiles de chaque niveau, d’un bout à l’autre', () => {
  const row = (zoom: 4 | 8, count: number) =>
    Array.from({ length: count }, (_, column): WantedTile => ({ zoom, column, row: 0, file: 'fr' }));
  const sample = takeSample([...row(4, 10), ...row(8, 1)], 2);
  expect(sample.map(({ zoom, column }) => `${zoom}/${column}`)).toEqual(['4/0', '4/5', '8/0']);
});
