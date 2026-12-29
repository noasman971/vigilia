// Les signes de la carte : une croix par église, un nombre par groupe, dessinés par carreaux.
import { describe, expect, it } from 'vitest';
import { writeDistance } from '../../src/churches/church-geometry.ts';
import { describeScale, placePoint } from '../../src/churches/map-camera.ts';
import { clusterPoints } from '../../src/churches/map-clusters.ts';
import {
  drawMarks,
  findMark,
  measureMark,
  OWN_HALO,
  placeMarks,
  writeCount,
  type Mark,
} from '../../src/churches/map-marks.ts';
import { projectChurches } from '../../src/screens/churches/map-visits.ts';
import type { Church } from '../../src/churches/church-types.ts';

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const PLACE = { lat: 48.86, lon: 2.35 };
const SIZE = { width: 390, height: 844 };
const map = describeScale({ ...PLACE, reach: 3 }, SIZE);
const church = (id: string, lat: number, lon = PLACE.lon) => ({ id, lat, lon }) as Church;

describe('les signes', () => {
  const churches = [church('heure', 48.88), church('muette', 48.86), church('en cours', 48.84)];
  const clusters = clusterPoints(projectChurches(churches), map.scale);
  const kinds = { silent: new Set(['muette']), now: new Set(['en cours']) };
  const marks = placeMarks(clusters, map, kinds, null);

  it('chaque église a la sienne, à sa place', () => {
    expect(new Map(marks.map(({ id, kind }) => [id, kind]))).toEqual(
      new Map([
        ['heure', 'timed'],
        ['muette', 'silent'],
        ['en cours', 'now'],
      ]),
    );
    const own = marks.find(({ id }) => id === 'heure');
    const point = placePoint(map, { lat: 48.88, lon: PLACE.lon });
    expect(own?.x).toBeCloseTo(point.x);
    expect(own?.y).toBeCloseTo(point.y);
  });

  it('l’église touchée se dessine à part, plus grande', () => {
    expect(placeMarks(clusters, map, kinds, 'heure').map(({ id }) => id)).not.toContain('heure');
  });

  it('un groupe dit son nombre, et n’est aucune église', () => {
    const close = clusterPoints(projectChurches([church('a', 48.86), church('b', 48.8601)]), map.scale);
    expect(placeMarks(close, map, kinds, null)).toMatchObject([{ kind: 'group', count: 2, id: null }]);
    expect([2, 999, 12_400].map(writeCount)).toEqual(['2', '999', '12k']);
  });

  it('vue de si loin qu’elle n’est pas ouverte, une église seule se compte : rien ne dit si son heure est connue', () => {
    const far = clusterPoints([{ x: map.x, y: map.y, id: null }], map.scale);
    expect(placeMarks(far, map, kinds, null)).toMatchObject([{ kind: 'group', count: 1, id: null }]);
  });
});

describe('le dessin', () => {
  const at = (x: number, y: number, kind: Mark['kind'], count = 1): Mark => ({
    ...{ x, y, kind, count, id: kind === 'group' ? null : `${x} ${y}`, key: `${x} ${y}` },
  });

  it('un seul tracé par genre et par carreau, quel que soit le nombre d’églises', () => {
    const cells = drawMarks([
      at(10, 10, 'timed'),
      at(40, 40, 'timed'),
      at(80, 80, 'silent'),
      at(300, 10, 'now'),
    ]);
    expect(cells.map(({ left, top }) => [left, top])).toEqual([
      [0, 0],
      [256, 0],
    ]);
    // Deux disques dans le même tracé.
    expect(cells[0]?.discs.match(/M/g)).toHaveLength(2);
    expect(cells[0]?.hollows.match(/M/g)).toHaveLength(1);
    expect(cells[1]?.rings).not.toBe('');
  });

  it('chaque genre a sa forme : aucun ne se distingue par sa seule couleur', () => {
    const shapes = (['timed', 'silent', 'now', 'group'] as const).map((kind) => {
      const [cell] = drawMarks([at(100, 100, kind, kind === 'group' ? 4 : 1)]);
      if (cell === undefined) throw new Error('Rien de dessiné.');
      const { discs, hollows, rings, groups, counts } = cell;
      return [discs, hollows, rings, groups].map((path) => path !== '').join() + counts.length;
    });
    expect(new Set(shapes).size).toBe(4);
  });
});

describe('le doigt', () => {
  const near = { x: 100, y: 100, kind: 'timed', count: 1, id: 'a', key: 'a' } as const;
  const other = { ...near, x: 140, id: 'b', key: 'b' } as const;

  it('trouve le signe le plus proche, sur 44 points au moins', () => {
    expect(findMark([near, other], 104, 96)?.id).toBe('a');
    expect(findMark([near, other], 125, 100)?.id).toBe('b');
    expect(findMark([near], 100 + 22, 100)?.id).toBe('a');
    expect(findMark([near], 100 + measureMark(near) + 40, 100)).toBeNull();
  });
});

it('le cercle du lieu dépasse tout signe posé dessus : on voit toujours d’où l’on compte', () => {
  const largest = measureMark({ kind: 'group', count: 50_000 });
  for (const kind of ['silent', 'timed', 'now'] as const)
    expect(measureMark({ kind, count: 1 })).toBeLessThan(largest);
  expect(OWN_HALO).toBeGreaterThan(largest + 2);
});

it('une distance ne se dit jamais « 1000 m », et ne se coupe pas en fin de ligne', () => {
  const written = [0.44, 0.94, 0.96, 1.04, 12.3].map(writeDistance);
  expect(written.map((words) => words.split(NO_BREAK_SPACE))).toEqual([
    ['400', 'm'],
    ['900', 'm'],
    ['1,0', 'km'],
    ['1,0', 'km'],
    ['12', 'km'],
  ]);
});
