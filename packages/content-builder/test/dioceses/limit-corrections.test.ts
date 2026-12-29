// Zones de deux diocèses ou d'aucun : refusées sans correction écrite, justes avec elle.
import { describe, expect, it } from 'vitest';
import { FRENCH_DIOCESES, type DioceseEntry } from '../../src/dioceses/french-dioceses.ts';
import { LIMIT_CORRECTIONS, type LimitCorrection } from '../../src/dioceses/limit-corrections.ts';
import type { LimitsDownload, Point } from '../../src/dioceses/limits-download.ts';
import { outlineDioceses } from '../../src/dioceses/outline.ts';

const WEST: DioceseEntry = { id: 'ouest', name: 'Ouest', wikidata: 'Q1', limits: [10] };
const EAST: DioceseEntry = { id: 'est', name: 'Est', wikidata: 'Q2', limits: [20] };

const line = (id: number, ...points: Point[]) => ({ id, points });
// Deux carrés d'un degré. Au milieu de leur frontière, deux lignes qui s'écartent : l'une bornée par l'ouest, l'autre par l'est.
const AROUND_WEST = line(1, [1, 1], [0, 1], [0, 0], [1, 0]);
const AROUND_EAST = line(2, [1, 1], [2, 1], [2, 0], [1, 0]);
const SOUTH = line(3, [1, 0], [1, 0.4]);
const NORTH = line(4, [1, 0.6], [1, 1]);
const BY_WEST = line(5, [1, 0.4], [0.9, 0.5], [1, 0.6]);
const BY_EAST = line(6, [1, 0.4], [1.1, 0.5], [1, 0.6]);

const draw = (westEdge: typeof BY_WEST, eastEdge: typeof BY_WEST): LimitsDownload => ({
  date: '2026-12-29',
  relations: new Map([
    [10, [AROUND_WEST, SOUTH, NORTH, westEdge]],
    [20, [AROUND_EAST, SOUTH, NORTH, eastEdge]],
  ]),
});
/** L'ouest va jusqu'au bord est de la zone, l'est jusqu'à son bord ouest. */
const OVERLAP = draw(BY_EAST, BY_WEST);
const HOLE = draw(BY_WEST, BY_EAST);

const correct = (mapped: readonly string[], diocese: string | null): LimitCorrection => ({
  ...{ communes: 'Zone', box: [0.3, 0.8, 0.7, 1.2], mapped, diocese, source: 'essai' },
});
const BOTH = ['ouest', 'est'];
/** Diocèses où est le point : ceux dont une demi-droite vers l'est coupe les lignes un nombre impair de fois. */
function at(download: LimitsDownload, corrections: readonly LimitCorrection[], lon: number, lat = 0.5) {
  const { dioceses, lines } = outlineDioceses([WEST, EAST], download, corrections);
  const isCrossed = (rank: number) => {
    let [y, x, isOdd] = [0, 0, false];
    for (let step = 0; step < (lines[rank]?.length ?? 0); step += 2) {
      const [lastY, lastX] = [y, x];
      y += (lines[rank]?.[step] ?? 0) / 10_000;
      x += (lines[rank]?.[step + 1] ?? 0) / 10_000;
      const isAcross = step > 0 && y > lat !== lastY > lat;
      if (isAcross && lastX + ((x - lastX) * (lat - lastY)) / (y - lastY) > lon) isOdd = !isOdd;
    }
    return isOdd;
  };
  return dioceses.filter((diocese) => diocese.lines.filter(isCrossed).length % 2 === 1).map(({ id }) => id);
}

describe('zones mal partagées', () => {
  it.each([
    ['de deux diocèses', OVERLAP],
    ['d’aucun diocèse', HOLE],
  ])('%s, sans correction : la construction s’arrête et dit où', (_, download) => {
    expect(() => outlineDioceses([WEST, EAST], download)).toThrow(/est, ouest près de 0\.4, 1/);
  });

  it.each([
    ['de deux, elle va au premier', OVERLAP, BOTH, 'ouest'],
    ['de deux, elle va au second', OVERLAP, BOTH, 'est'],
    ['de deux, elle ne va à personne', OVERLAP, BOTH, null],
    ['d’aucun, elle va au premier', HOLE, [], 'ouest'],
    ['d’aucun, elle va au second', HOLE, [], 'est'],
    ['d’aucun, elle reste à personne', HOLE, [], null],
  ])('%s', (_, download, mapped, diocese) => {
    const corrections = [correct(mapped, diocese)];
    const owners = diocese === null ? [] : [diocese];
    expect(at(download, corrections, 1.02)).toEqual(owners);
    expect(at(download, corrections, 0.98)).toEqual(owners);
    // Autour, rien ne bouge.
    expect(at(download, corrections, 0.7)).toEqual(['ouest']);
    expect(at(download, corrections, 1.3)).toEqual(['est']);
    expect(at(download, corrections, 0.98, 0.2)).toEqual(['ouest']);
    expect(at(download, corrections, 1.02, 0.8)).toEqual(['est']);
  });

  it('une correction devenue inutile arrête la construction', () => {
    const joined = draw(BY_EAST, BY_EAST);
    expect(outlineDioceses([WEST, EAST], joined).dioceses).toHaveLength(2);
    expect(() => outlineDioceses([WEST, EAST], joined, [correct(BOTH, 'est')])).toThrow(
      /« Zone » ne sert plus/,
    );
  });

  it('une île n’est pas une zone mal partagée', () => {
    const island = line(7, [5, 5], [5.1, 5], [5, 5.1], [5, 5]);
    const relations = new Map([...draw(BY_EAST, BY_EAST).relations, [11, [island]]]);
    const west = { ...WEST, limits: [10, 11] };
    expect(outlineDioceses([west, EAST], { date: '2026-12-29', relations }).dioceses).toHaveLength(2);
  });
});

describe('la table', () => {
  it('nomme des diocèses connus, avec un cadre à l’endroit et une source', () => {
    const known = new Set(FRENCH_DIOCESES.map(({ id }) => id));
    expect(LIMIT_CORRECTIONS.length).toBeGreaterThan(0);
    for (const { communes, box, mapped, diocese, source } of LIMIT_CORRECTIONS) {
      const [south, west, north, east] = box;
      expect(south < north && west < east, communes).toBe(true);
      expect(
        [...mapped, ...(diocese === null ? [] : [diocese])].filter((id) => !known.has(id)),
        communes,
      ).toEqual([]);
      // Un trou n'est à personne, une zone double est à deux.
      expect([0, 2], communes).toContain(mapped.length);
      expect(source, communes).toMatch(/\S/);
    }
  });
});
