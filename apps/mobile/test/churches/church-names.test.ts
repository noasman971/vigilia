// Chercher une église par son nom : les plus proches, comme en les lisant toutes, mais sans lire le reste du monde.
import { describe, expect, test, vi } from 'vitest';
import { foldName, type Point } from '../../src/churches/church-geometry.ts';
import { createNameSearch, type NameList } from '../../src/churches/church-names.ts';
import { createStagedList } from '../../src/churches/staged-list.ts';

/** Tirage qui se répète d'un lancement à l'autre. */
function createDraw() {
  let seed = 20270101;
  return (count: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % count;
  };
}

const NAMES = ['Église inventée', 'Chapelle inventée', 'Sainte-Fable', 'Saint-Exemple', 'Église du Rêve'];
const TOWNS = ['Bourg-Inventé', 'Val-Fabule', 'Port-Exemple', 'L’Œuvre'];

/** Monde inventé : des morceaux d'un degré, des églises de même nom, et des points exactement au même endroit. */
function inventWorld(tiles: number, churches: number): readonly NameList[] {
  const draw = createDraw();
  const pick = (list: readonly string[]) => list[draw(list.length)] ?? '';
  return Array.from({ length: tiles }, (_, tile) => {
    const [south, west] = [40 + (tile % 5), (tile * 3) % 11];
    const places = Array.from({ length: churches }, () => [south + draw(20) / 20, west + draw(20) / 20]);
    return {
      lines: places.map(() => `${pick(NAMES)}|${pick(TOWNS)}`),
      points: Float64Array.from(places.flat()),
      writeId: (rank) => `t${tile}-${rank}`,
    };
  });
}

/** La même réponse, en lisant tout : au plus près d'abord, une fois par nom et commune. */
function readAll(world: readonly NameList[], words: readonly string[], near: Point | null, limit: number) {
  const squeeze = near === null ? 1 : Math.cos((near.lat * Math.PI) / 180);
  const all = world.flatMap(({ lines, points, writeId }) =>
    lines.map((line, rank) => {
      const [lat = 0, lon = 0] = [points[2 * rank], points[2 * rank + 1]];
      const gap = near === null ? 0 : (lat - near.lat) ** 2 + ((lon - near.lon) * squeeze) ** 2;
      return { id: writeId(rank), line: foldName(line), gap };
    }),
  );
  const found = all
    .filter(({ line }) => words.every((word) => line.includes(word)))
    .sort((one, other) => one.gap - other.gap);
  const seen = new Set<string>();
  return found
    .filter(({ line }) => !seen.has(line) && seen.add(line))
    .slice(0, limit)
    .map(({ id }) => id);
}

const accept = () => true;
const WORLD = inventWorld(30, 60);

describe('les plus proches, comme en lisant tout', () => {
  const places: readonly (Point | null)[] = [
    null,
    { lat: 42.5, lon: 3.2 },
    { lat: 44.05, lon: 9.95 },
    { lat: -33, lon: 151 },
    { lat: 41, lon: 0 },
  ];
  test.each(['eglise', 'saint', 'reve', 'inventee bourg', 'oeuvre saint', 'absente', 'e', '|'])(
    '« %s »',
    (typed) => {
      const words = typed.split(' ');
      const search = createNameSearch(() => WORLD);
      for (const near of places) {
        for (const limit of [1, 5, 12]) {
          const found = search.find(words, near, limit, accept).map(({ id }) => id);
          expect([near, limit, found]).toEqual([near, limit, readAll(WORLD, words, near, limit)]);
        }
      }
    },
  );

  test('sans mot, rien ; une église refusée ne se montre pas', () => {
    const search = createNameSearch(() => WORLD);
    expect(search.find([], null, 5, accept)).toEqual([]);
    expect(search.find([''], null, 5, accept)).toEqual([]);
    expect(search.find(['reve'], null, 5, ({ town }) => town !== 'Val-Fabule')).not.toEqual([]);
    expect(search.find(['reve'], null, 5, () => false)).toEqual([]);
  });

  test('un relevé dont les points manquent se cherche encore', () => {
    const lost: NameList = {
      lines: ['Église perdue|Nulle-Part'],
      points: new Float64Array(),
      writeId: () => 'x',
    };
    const search = createNameSearch(() => [...WORLD, lost]);
    const [found] = search.find(['perdue'], { lat: 48, lon: 2 }, 12, accept);
    expect(found).toEqual({ id: 'x', name: 'Église perdue', town: 'Nulle-Part', lat: 0, lon: 0 });
  });
});

describe('lire par morceaux', () => {
  test('préparée, la recherche ne relit rien ; coupée en chemin, elle finit d’elle-même', () => {
    const read = vi.fn();
    const lists = function* () {
      for (const list of WORLD) {
        read();
        yield list;
      }
    };
    const search = createNameSearch(lists);
    const steps = search.prepare();
    expect(read).not.toHaveBeenCalled();
    for (const count of [1, 2, 3]) {
      steps.next();
      expect(read).toHaveBeenCalledTimes(count);
    }
    expect(search.find(['eglise'], null, 1, accept)).toHaveLength(1);
    expect(read).toHaveBeenCalledTimes(WORLD.length);
    expect(steps.next().done).toBe(true);
    search.find(['eglise'], null, 1, accept);
    expect(read).toHaveBeenCalledTimes(WORLD.length);
  });

  test('une liste par morceaux garde son ordre, lue d’un coup ou à mesure', () => {
    const list = createStagedList(() => [[1, 2], [], [3]].values());
    const steps = list.prepare();
    steps.next();
    expect(list.readAll()).toEqual([1, 2, 3]);
    expect([...steps]).toEqual([]);
    expect(createStagedList(() => [].values()).readAll()).toEqual([]);
  });
});
