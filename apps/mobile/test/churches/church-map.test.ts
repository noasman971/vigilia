// La carte : distances, gestes, et regroupement des églises.
import { describe, expect, it } from 'vitest';
import { foldWords, measureDistance, projectLat, projectLon } from '../../src/churches/church-geometry.ts';
import {
  describeScale,
  frameChurches,
  moveCamera,
  placePoint,
  readBox,
  readPoint,
} from '../../src/churches/map-camera.ts';
import { clusterEvery, clusterPoints, measureClusterRadius } from '../../src/churches/map-clusters.ts';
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
    // Paris et Montréal, au premier niveau du fond.
    const library = makeLibrary(['map/4/8/5']);
    expect(hasMapGround(makeLibrary([]), PARIS)).toBe(false);
    expect(hasMapGround(library, PARIS)).toBe(true);
    expect(hasMapGround(library, MONTREAL)).toBe(false);
  });
});

describe('de loin', () => {
  const lists = [Float64Array.of(45.5, -73.57, NaN, -73.57, 48.86, 2.35), Float64Array.of(45.501, -73.571)];
  const camera = { ...MONTREAL, reach: 300 };
  const { scale } = describeScale(camera, SIZE);

  it('seules les églises du cadre se comptent', () => {
    expect(clusterEvery(lists, readBox(camera, SIZE, 1.7), scale).map(({ count }) => count)).toEqual([2]);
    expect(clusterEvery(lists, [-90, -180, 90, 180], scale).map(({ count }) => count)).toEqual([2, 1]);
  });

  it('les ronds sont ceux des mêmes églises, ouvertes une à une', () => {
    const points = [MONTREAL, PARIS, { lat: 45.501, lon: -73.571 }].map(({ lat, lon }) => ({
      ...{ x: projectLon(lon), y: projectLat(lat), id: null },
    }));
    expect(clusterEvery(lists, [-90, -180, 90, 180], scale)).toEqual(clusterPoints(points, scale));
  });
});

describe('le cadre de départ', () => {
  const north = (kilometres: number) => [PARIS.lat + kilometres / 111.195, PARIS.lon];
  const list = (...distances: readonly number[]) => [Float64Array.from(distances.flatMap(north))];

  it('montre la quatorzième église, d’où qu’elle vienne dans la liste', () => {
    const near = Array.from({ length: 14 }, (_, rank) => rank + 1);
    const far = [300, 200, 100, 50, 40];
    for (const distances of [[...far, ...near], [...near, ...far], [...near].reverse().concat(far)])
      expect(frameChurches(PARIS, list(...distances)).reach).toBeCloseTo(14 * 1.1, 2);
  });

  it('s’élargit jusqu’à la troisième si elles sont loin, et ne compte que celles qu’il y a', () => {
    expect(frameChurches(PARIS, list(150, 60, 70, 200)).reach).toBeCloseTo(150 * 1.25, 1);
    expect(frameChurches(PARIS, list(3, 2)).reach).toBeCloseTo(3.3, 2);
    expect(frameChurches(PARIS, [Float64Array.of(NaN, 2.35)]).reach).toBe(240);
  });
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
