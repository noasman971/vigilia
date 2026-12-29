// Le fond de carte par carreaux : seuls ceux qui se voient se dessinent, et chacun ne reçoit que ses tracés.
import { describe, expect, it } from 'vitest';
import { CELL, cutPath, listCells, readCell } from '../../src/churches/map-cells.ts';
import { describeScale } from '../../src/churches/map-camera.ts';
import type { Library } from '../../src/library/library-types.ts';

const SIZE = { width: 390, height: 844 };

describe('les carreaux', () => {
  it('couvrent la vue, bord compris, le plus proche du milieu d’abord', () => {
    const cells = listCells({ left: 0, top: 0, ...SIZE }, 0);
    expect(cells).toHaveLength(2 * 4);
    for (const { left, top } of cells) {
      expect(left % CELL === 0 && top % CELL === 0).toBe(true);
      expect(left < SIZE.width && left + CELL > 0 && top < SIZE.height && top + CELL > 0).toBe(true);
    }
    const away = cells.map(({ left, top }) => Math.hypot(left + CELL / 2 - 195, top + CELL / 2 - 422));
    expect(away).toEqual([...away].sort((one, other) => one - other));
  });

  it('gardent leur nom quand la vue glisse : ceux qui restent ne se refont pas', () => {
    const names = (left: number) => listCells({ left, top: 0, ...SIZE }, 100).map(({ key }) => key);
    const [before, after] = [names(0), new Set(names(CELL))];
    expect(before.filter((key) => after.has(key)).length).toBeGreaterThan(before.length / 2);
  });
});

describe('un tracé coupé en morceaux', () => {
  const pieces = cutPath('M10 20l5 -10 20 0zM500 500l0 30M-4 -6l-2 0');

  it('garde chaque morceau tel quel, avec son cadre', () => {
    expect(pieces.map(({ d }) => d).join('')).toBe('M10 20l5 -10 20 0zM500 500l0 30M-4 -6l-2 0');
    expect(pieces.map(({ box }) => box)).toEqual([
      [10, 10, 35, 20],
      [500, 500, 500, 530],
      [-6, -6, -4, -6],
    ]);
  });
});

describe('ce que reçoit un carreau', () => {
  const PLACE = { lat: 48.86, lon: 2.35 };
  /** Une bibliothèque où chaque tuile des niveaux donnés a une route près de son coin et une autre au coin opposé. */
  const makeLibrary = (zooms: readonly number[]) =>
    ({
      readDocument: (name: string) =>
        zooms.some((zoom) => name.startsWith(`map/${zoom}/`)) ? { r: ['M0 0l9 9M1000 1000l9 9'] } : null,
    }) as unknown as Library;
  const read = (zooms: readonly number[], reach: number) => {
    const map = describeScale({ ...PLACE, reach }, SIZE);
    return listCells({ left: 0, top: 0, ...SIZE }, 0).map((cell) =>
      readCell(makeLibrary(zooms), map, reach, cell),
    );
  };

  it('de près, seulement les tracés qui le touchent', () => {
    const drawn = read([4, 8, 11], 1).flatMap((levels) => levels.flatMap(({ tiles }) => tiles));
    expect(drawn.length).toBeGreaterThan(0);
    // Une tuile fait ici dix fois un carreau : aucun ne reçoit ses deux coins.
    expect(drawn.some(({ tile }) => tile.r?.[0] === 'M0 0l9 9M1000 1000l9 9')).toBe(false);
  });

  it('un fond plus fin, s’il est entier, remplace le plus large ; sinon le large reste dessous', () => {
    expect(read([4, 8, 11], 1).every((levels) => levels.map(({ zoom }) => zoom).join() === '11')).toBe(true);
    expect(read([4, 8], 1).every((levels) => levels.map(({ zoom }) => zoom).join() === '8')).toBe(true);
    expect(read([], 1).flat()).toEqual([]);
  });

  it('le même lieu tombe au même point de l’écran, d’un carreau à l’autre', () => {
    const map = describeScale({ ...PLACE, reach: 100 }, SIZE);
    const corners = new Map<string, string>();
    for (const cell of listCells({ left: 0, top: 0, ...SIZE }, 0)) {
      for (const { tiles } of readCell(makeLibrary([4, 8]), map, 100, cell)) {
        for (const { key, x, y } of tiles) {
          const corner = `${(cell.left + x).toFixed(3)} ${(cell.top + y).toFixed(3)}`;
          expect(corners.get(key) ?? corner).toBe(corner);
          corners.set(key, corner);
        }
      }
    }
    expect(corners.size).toBeGreaterThan(1);
  });
});
