// Les églises sans horaire, rangées par morceaux de France.
import { describe, expect, it } from 'vitest';
import { splitQuietChurches, type PlacedChurch } from '../../src/churches/quiet-tiles.ts';

const church = (rank: number, lat: number, lon: number): PlacedChurch => ({
  fields: [`id-${String(rank)}`, `Église ${String(rank)}`, '', '28000', 'Ville-Essai', lat, lon],
  url: rank % 2 === 0 ? 'https://pair.example' : '',
});
/** Mille cinq cents églises sur un carré de trois degrés. */
const MANY = Array.from({ length: 1500 }, (_, rank) => church(rank, 45 + (rank % 40) / 13, 1 + rank / 500));

describe('splitQuietChurches', () => {
  it('coupe en morceaux de 700 au plus, chacun dans son cadre, sans en perdre', () => {
    const { index, tiles, names } = splitQuietChurches(MANY);
    expect(tiles.length).toBeGreaterThan(2);
    expect(tiles.flatMap(({ e }) => e.map(([id]) => id)).sort()).toEqual(
      MANY.map(({ fields: [id] }) => id).sort(),
    );
    tiles.forEach(({ e }, tile) => {
      const [south, west, north, east] = index.b[tile] ?? [0, 0, 0, 0];
      expect(e.length).toBeLessThanOrEqual(700);
      expect(
        e.every(({ 5: lat, 6: lon }) => lat >= south && lat <= north && lon >= west && lon <= east),
      ).toBe(true);
    });
    expect(names.map((own) => own.length)).toEqual(tiles.map(({ e }) => e.length));
  });

  it('écrit les points dans l’ordre des morceaux, à 300 m près', () => {
    const { index, tiles } = splitQuietChurches(MANY);
    const bytes = Buffer.from(index.p, 'base64');
    const first = tiles[0]?.e[0];
    expect(bytes.length).toBe(4 * MANY.length);
    expect((bytes.readUInt16LE(0) / 65535) * 180 - 90).toBeCloseTo(first?.[5] ?? 0, 2);
    expect((bytes.readUInt16LE(2) / 65535) * 360 - 180).toBeCloseTo(first?.[6] ?? 0, 2);
  });

  it('ne répète pas l’adresse d’un site', () => {
    const { tiles } = splitQuietChurches([church(1, 45, 1), church(2, 45, 2), church(3, 45, 3)]);
    expect(tiles[0]?.u).toEqual(['', 'https://pair.example']);
    expect(tiles[0]?.e.map(({ 7: site }) => site)).toEqual([0, 1, 0]);
  });
});
