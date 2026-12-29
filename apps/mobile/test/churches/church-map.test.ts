// La carte : distances, gestes, et regroupement des églises.
import { describe, expect, it } from 'vitest';
import { foldWords, measureDistance, projectLat, projectLon } from '../../src/churches/church-geometry.ts';
import { describeScale, moveCamera, placePoint, readBox, readPoint } from '../../src/churches/map-camera.ts';
import { clusterPoints, measureClusterRadius, projectEvery } from '../../src/churches/map-clusters.ts';
import { hasMapGround } from '../../src/churches/map-tiles.ts';
import type { Library } from '../../src/library/library-types.ts';

const MONTREAL = { lat: 45.5, lon: -73.57 };
const PARIS = { lat: 48.86, lon: 2.35 };
const SIZE = { width: 358, height: 300 };
const CAMERA = { ...MONTREAL, reach: 6 };

it('mesure la distance de Montréal à Paris', () => {
  expect(measureDistance(MONTREAL, PARIS)).toBeGreaterThan(5450);
  expect(measureDistance(MONTREAL, PARIS)).toBeLessThan(5550);
});

it('cherche sans accent, capitale ni ponctuation', () => {
  expect(foldWords('  Saint-Cœur, d’Évreux ')).toBe('saint coeur d evreux');
});

describe('la carte', () => {
  it('place son centre au milieu, et sait dire quel lieu est sous un point', () => {
    const map = describeScale(CAMERA, SIZE);
    const middle = placePoint(map, MONTREAL);
    expect(middle.x).toBeCloseTo(179);
    expect(middle.y).toBeCloseTo(150);
    const corner = placePoint(map, readPoint(map, 20, 40));
    expect(corner.x).toBeCloseTo(20);
    expect(corner.y).toBeCloseTo(40);
  });

  it('suit le doigt, dans le bon sens ; agrandir rapproche', () => {
    const moved = moveCamera(CAMERA, SIZE, 50, 0, 1);
    // Le doigt va à droite : on voit ce qui est à l'ouest.
    expect(moved.lon).toBeLessThan(CAMERA.lon);
    expect(moved.lat).toBeCloseTo(CAMERA.lat);
    expect(moveCamera(CAMERA, SIZE, 0, 0, 2).reach).toBeCloseTo(3);
  });

  it('ne sort ni du monde ni de ses niveaux', () => {
    expect(moveCamera(CAMERA, SIZE, 0, 0, 1000).reach).toBe(0.5);
    expect(moveCamera(CAMERA, SIZE, 0, 0, 0.0001).reach).toBe(9000);
    expect(moveCamera({ ...CAMERA, reach: 9000 }, SIZE, 0, 5000, 1).lat).toBeLessThanOrEqual(70);
  });
});

describe('le fond de carte', () => {
  const makeLibrary = (names: readonly string[]) =>
    ({ readDocument: (name: string) => (names.includes(name) ? {} : null) }) as unknown as Library;

  it('manque : pas de carte ; ses morceaux sont là : elle revient d’elle-même', () => {
    // Le monde de loin, et la région de Paris.
    const library = makeLibrary(['map/4/8/5', 'map/4/4/5', 'map/8/129/88']);
    expect(hasMapGround(makeLibrary([]), PARIS)).toBe(false);
    expect(hasMapGround(library, PARIS)).toBe(true);
    // Le monde de loin ne suffit pas : de près, il n'a ni route ni ville.
    expect(hasMapGround(library, MONTREAL)).toBe(false);
  });
});

it('de loin, seules les églises du cadre se comptent', () => {
  const lists = [Float64Array.of(45.5, -73.57, NaN, -73.57, 48.86, 2.35)];
  const box = readBox({ ...MONTREAL, reach: 300 }, SIZE, 1.7);
  expect([...projectEvery(lists, box)]).toHaveLength(1);
  expect([...projectEvery(lists, [-90, -180, 90, 180])]).toHaveLength(2);
});

describe('les groupes', () => {
  const point = (lat: number, lon: number, id: string) => ({ x: projectLon(lon), y: projectLat(lat), id });
  const points = [point(45.5, -73.57, 'a'), point(45.501, -73.571, 'b'), point(48.86, 2.35, 'c')];

  it('comptent chaque église une fois, à toute échelle', () => {
    for (const reach of [0.5, 6, 60, 600, 9000]) {
      const { scale } = describeScale({ ...MONTREAL, reach }, SIZE);
      const clusters = clusterPoints(points, scale);
      expect(clusters.reduce((sum, { count }) => sum + count, 0)).toBe(3);
    }
  });

  it('se défont de près, se font de loin', () => {
    const count = (reach: number) =>
      clusterPoints(points, describeScale({ ...MONTREAL, reach }, SIZE).scale).length;
    expect(count(0.5)).toBe(3);
    expect(count(600)).toBe(2);
  });

  it('grossissent avec leur nombre', () => {
    const sizes = [1, 5, 50, 500, 5000].map(measureClusterRadius);
    expect(sizes).toEqual([...sizes].sort((one, other) => one - other));
  });
});
