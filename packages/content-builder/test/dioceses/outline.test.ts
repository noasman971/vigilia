// Limites : deux voisins gardent la même frontière, et l'app retrouve chaque point du bon côté.
import { describe, expect, it } from 'vitest';
import type { DioceseEntry } from '../../src/dioceses/french-dioceses.ts';
import { readLimits, type Point } from '../../src/dioceses/limits-download.ts';
import { joinLines, outlineDioceses, simplifyLine } from '../../src/dioceses/outline.ts';

const entry = (id: string, limits: number[], more: Partial<DioceseEntry> = {}): DioceseEntry => ({
  ...{ id, name: `Diocèse de ${id}`, wikidata: `Q${limits[0]}`, limits },
  ...more,
});
const way = (ref: number, points: readonly Point[], role = 'outer') => ({
  ...{ type: 'way', ref, role },
  geometry: points.map(([lon, lat]) => ({ lat, lon })),
});
const answer = (relations: Readonly<Record<number, readonly ReturnType<typeof way>[]>>, more = {}) => ({
  osm3s: { timestamp_osm_base: '2026-12-29T10:00:00Z' },
  elements: Object.entries(relations).map(([id, members]) => ({ type: 'relation', id: Number(id), members })),
  ...more,
});

// Deux carrés côte à côte ; leur frontière commune est en deux morceaux, dont un à l'envers.
const WEST = way(1, [
  [1, 1],
  [0, 1],
  [0, 0],
  [1, 0],
]);
const EAST = way(2, [
  [1, 1],
  [2, 1],
  [2, 0],
  [1, 0],
]);
const SOUTH_HALF = way(3, [
  [1, 0],
  [1.0001, 0.25],
  [1, 0.5],
]);
const NORTH_HALF = way(4, [
  [1, 1],
  [1, 0.5],
]);
const SQUARES = answer({ 10: [WEST, SOUTH_HALF, NORTH_HALF], 20: [EAST, NORTH_HALF, SOUTH_HALF] });

describe('readLimits', () => {
  it('garde les contours, et eux seuls', () => {
    const centre = { type: 'node', ref: 9, role: 'admin_centre' };
    const part = way(
      5,
      [
        [0, 0],
        [1, 1],
      ],
      'subarea',
    );
    const { date, relations } = readLimits(answer({ 10: [WEST, part, centre as never] }), [10]);
    expect(date).toBe('2026-12-29');
    expect(relations.get(10)).toEqual([
      {
        id: 1,
        points: [
          [1, 1],
          [0, 1],
          [0, 0],
          [1, 0],
        ],
      },
    ]);
  });

  it('refuse une réponse interrompue, ou un territoire sans contour', () => {
    expect(() => readLimits(answer({ 10: [WEST] }, { remark: 'runtime error' }), [10])).toThrow(
      'runtime error',
    );
    expect(() => readLimits(answer({ 10: [WEST] }), [10, 11])).toThrow('relation 11 sans contour');
    expect(() => readLimits(answer({ 10: [] }), [10])).toThrow('relation 10 sans contour');
  });
});

describe('outlineDioceses', () => {
  const read = (entries: readonly DioceseEntry[], from: unknown) =>
    outlineDioceses(
      entries,
      readLimits(
        from,
        entries.flatMap(({ limits }) => limits),
      ),
    );

  it('écrit une frontière commune une seule fois, d’un seul tenant, et sans ses points inutiles', () => {
    const { dioceses, lines } = read([entry('ouest', [10]), entry('est', [20])], SQUARES);
    expect(lines).toHaveLength(3);
    const shared = dioceses[0]?.lines.filter((rank) => dioceses[1]?.lines.includes(rank));
    expect(shared).toHaveLength(1);
    // Du nord au sud ou l'inverse : deux points, premier entier, second en écart.
    const line = lines[shared?.[0] ?? -1] ?? [];
    expect(line).toHaveLength(4);
    expect([Math.abs(line[2] ?? 0), Math.abs(line[3] ?? 0)]).toEqual([10_000, 0]);
  });

  it('réunit les territoires d’un même diocèse : leur frontière commune s’efface', () => {
    const { dioceses, lines } = read([entry('entier', [10, 20])], SQUARES);
    expect(dioceses).toEqual([{ id: 'entier', lines: [0] }]);
    expect(lines).toHaveLength(1);
    expect(lines[0]?.slice(2).reduce((sum, step) => sum + step, 0)).toBe(0);
  });

  it('réduit un territoire dispersé à son cadre, et laisse de côté un îlot minuscule', () => {
    const islet = way(7, [
      [5, 5],
      [5.0005, 5],
      [5.0005, 5.0005],
      [5, 5],
    ]);
    const { dioceses, lines } = read(
      [entry('iles', [30], { isFrame: true }), entry('ouest', [10])],
      answer({
        30: [
          way(6, [
            [-150, -10],
            [-149, -9],
          ]),
        ],
        10: [WEST, SOUTH_HALF, NORTH_HALF, islet],
      }),
    );
    expect(lines[dioceses[0]?.lines[0] ?? -1]).toEqual([
      -101_000, -1_501_000, 0, 12_000, 12_000, 0, 0, -12_000, -12_000, 0,
    ]);
    expect(dioceses[1]?.lines).toHaveLength(1);
  });

  it('un diocèse peut demander un trait plus fin, que ses voisins partagent', () => {
    // Le milieu de la frontière commune s'écarte de 56 mètres : ôté à cent mètres près, gardé à vingt-cinq.
    const bent = way(3, [
      [1, 0],
      [1.0005, 0.5],
    ]);
    const bentToo = way(4, [
      [1.0005, 0.5],
      [1, 1],
    ]);
    const squares = answer({ 10: [WEST, bent, bentToo], 20: [EAST, bent, bentToo] });
    const countPoints = (more: Partial<DioceseEntry>) => {
      const { dioceses, lines } = read([entry('ouest', [10], more), entry('est', [20])], squares);
      const [one, other] = dioceses.map((diocese) => diocese.lines);
      const shared = one?.find((rank) => other?.includes(rank));
      return (lines[shared ?? -1]?.length ?? 0) / 2;
    };
    expect(countPoints({})).toBe(2);
    expect(countPoints({ tolerance: 25 })).toBe(3);
  });
});

it('joinLines s’arrête à un carrefour', () => {
  const lines: Point[][] = [
    [
      [0, 0],
      [1, 0],
    ],
    [
      [2, 0],
      [1, 0],
    ],
    [
      [2, 0],
      [3, 0],
    ],
  ];
  expect(joinLines(lines, () => false)).toEqual([
    [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
    ],
  ]);
  expect(joinLines(lines, ([lon]) => lon === 1)).toEqual([
    [
      [0, 0],
      [1, 0],
    ],
    [
      [3, 0],
      [2, 0],
      [1, 0],
    ],
  ]);
});

it('simplifyLine ne s’écarte jamais de plus que la mesure permise', () => {
  const line: Point[] = Array.from({ length: 200 }, (_, rank) => [rank / 1000, Math.sin(rank / 9) / 200]);
  const kept = simplifyLine(line, 100);
  expect(kept.length).toBeLessThan(line.length / 2);
  const toMeters = ([lon, lat]: Point) => [lon * 111_320, lat * 111_320] as const;
  const measure = (point: Point) =>
    Math.min(
      ...kept.slice(1).map((end, rank) => {
        const [[x, y], [ax, ay], [bx, by]] = [toMeters(point), toMeters(kept[rank] as Point), toMeters(end)];
        const [dx, dy] = [bx - ax, by - ay];
        const share = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx ** 2 + dy ** 2)));
        return Math.hypot(x - ax - share * dx, y - ay - share * dy);
      }),
    );
  expect(Math.max(...line.map(measure))).toBeLessThanOrEqual(101);
});
