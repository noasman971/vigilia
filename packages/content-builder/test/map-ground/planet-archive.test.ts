// Le fichier de la planète : ne lire que les morceaux utiles, et ne jamais prendre un autre fichier pour lui.
import { describe, expect, it } from 'vitest';
import { computeTileId, openPlanetArchive } from '../../src/map-ground/planet-archive.ts';
import { writePlanet } from './tile-fixtures.ts';

const text = (word: string) => Uint8Array.from(Buffer.from(word));
const tiles = [
  { zoom: 4, column: 8, row: 5, bytes: text('Europe') },
  { zoom: 8, column: 129, row: 88, bytes: text('Paris') },
  { zoom: 8, column: 130, row: 88, bytes: text('Meaux') },
  { zoom: 11, column: 1037, row: 704, bytes: text('Notre-Dame') },
];

function openPlanet(planet = writePlanet(tiles)) {
  const asked: (readonly [number, number])[] = [];
  const archive = openPlanetArchive((from, length) => {
    asked.push([from, length]);
    return Promise.resolve(planet.slice(from, from + length));
  });
  return { archive, asked, planet };
}

async function readAll(planet: ReturnType<typeof openPlanet>, wanted = tiles) {
  const read: Record<string, string> = {};
  for await (const { tile, bytes } of (await planet.archive).readTiles(wanted)) {
    read[`${tile.zoom}/${tile.column}/${tile.row}`] =
      bytes === null ? 'absente' : Buffer.from(bytes).toString();
  }
  return read;
}

describe('le numéro d’une tuile', () => {
  it('suit la courbe de Hilbert, niveau après niveau (exemples de la spécification PMTiles)', () => {
    expect(computeTileId({ zoom: 0, column: 0, row: 0 })).toBe(0);
    expect(computeTileId({ zoom: 1, column: 0, row: 0 })).toBe(1);
    expect(computeTileId({ zoom: 1, column: 0, row: 1 })).toBe(2);
    expect(computeTileId({ zoom: 1, column: 1, row: 1 })).toBe(3);
    expect(computeTileId({ zoom: 1, column: 1, row: 0 })).toBe(4);
    expect(computeTileId({ zoom: 2, column: 0, row: 0 })).toBe(5);
    expect(computeTileId({ zoom: 12, column: 3423, row: 1763 })).toBe(19078479);
  });
});

describe('le fichier de la planète', () => {
  it('rend chaque tuile demandée, déballée, et dit celle qu’il n’a pas', async () => {
    const missing = { zoom: 8, column: 3, row: 3, bytes: text('') };
    expect(await readAll(openPlanet(), [...tiles, missing])).toEqual({
      ...{ '4/8/5': 'Europe', '8/129/88': 'Paris', '8/130/88': 'Meaux', '11/1037/704': 'Notre-Dame' },
      '8/3/3': 'absente',
    });
  });

  it('demande ensemble les tuiles qui se suivent, et ne relit pas un répertoire', async () => {
    const planet = openPlanet();
    await readAll(planet);
    // L'en-tête et le premier répertoire, le sous-répertoire, puis les quatre tuiles d'un coup.
    expect(planet.asked).toHaveLength(3);
  });

  it('refuse un fichier qui n’est pas une planète PMTiles 3', async () => {
    const planet = writePlanet(tiles);
    planet[7] = 2;
    await expect(openPlanet(planet).archive).rejects.toThrow(/PMTiles/);
  });
});
