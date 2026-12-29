// Quelles tuiles : le monde de loin, puis ce qui entoure les églises de l'app, et rien d'autre.
import { describe, expect, it } from 'vitest';
import { listChurchPlaces } from '../../src/map-ground/church-places.ts';
import { chooseTiles, findTile, WORLD_FILE, type ChurchPlace } from '../../src/map-ground/wanted-tiles.ts';

const church = (lat: number, lon: number, country = 'FR'): ChurchPlace => ({ lat, lon, country });
const PARIS = church(48.853, 2.349);
/** Des églises voisines, à un kilomètre l'une de l'autre au plus. */
const parish = (count: number, { lat, lon, country }: ChurchPlace): ChurchPlace[] =>
  Array.from({ length: count }, (_, rank) => church(lat + rank / 1000, lon, country));
const name = ({ zoom, column, row }: { zoom: number; column: number; row: number }) =>
  `${zoom}/${column}/${row}`;
const listAt = (zoom: number, places: readonly ChurchPlace[], countries?: readonly string[]) =>
  chooseTiles(places, countries)
    .filter((tile) => tile.zoom === zoom)
    .map((tile) => `${name(tile)} ${tile.file}`);

describe('la tuile d’un lieu', () => {
  it('celle que lit l’app', () => {
    expect(name(findTile(PARIS, 8))).toBe('8/129/88');
    expect(name(findTile(PARIS, 11))).toBe('11/1037/704');
    expect(name(findTile(church(-22.908, -43.197, 'BR'), 8))).toBe('8/97/144');
  });
});

describe('le choix des tuiles', () => {
  it('le monde entier de loin, avec ou sans église', () => {
    const world = listAt(4, []);
    expect(world).toHaveLength(256);
    expect(world[0]).toBe(`4/0/0 ${WORLD_FILE}`);
  });

  it('une région a sa tuile dès une église ; une ville, à partir de trois', () => {
    expect(listAt(8, [PARIS])).toEqual(['8/129/88 fr']);
    expect(listAt(11, parish(2, PARIS))).toEqual([]);
    expect(listAt(11, parish(3, PARIS))).toEqual(['11/1037/704 fr']);
  });

  it('la même église dans deux relevés ne compte qu’une fois', () => {
    expect(listAt(11, [...parish(2, PARIS), ...parish(2, PARIS)])).toEqual([]);
  });

  it('une église sans horaire vaut pour la région, pas pour les rues', () => {
    const quiet = parish(9, PARIS).map((place) => ({ ...place, isQuiet: true as const }));
    expect(listAt(8, quiet)).toEqual(['8/129/88 fr']);
    expect(listAt(11, quiet)).toEqual([]);
    // Un autre relevé donne ses horaires : elle compte.
    expect(listAt(11, [...parish(3, PARIS), ...quiet])).toEqual(['11/1037/704 fr']);
  });

  it('un trou entre deux tuiles se comble : la carte n’y saute pas', () => {
    // Deux tuiles séparées par une seule.
    const [west, east] = [PARIS, church(48.853, 2.349 + 2 * (360 / 256))];
    expect(listAt(8, [west, east])).toEqual(['8/129/88 fr', '8/130/88 fr', '8/131/88 fr']);
  });

  it('une tuile à cheval sur deux pays va dans le fichier de celui qui y a le plus d’églises', () => {
    const border = [church(48.5, 7.7), ...parish(2, church(48.5, 7.9, 'DE'))];
    expect(listAt(8, border)).toEqual(['8/133/88 de']);
  });

  it('un pays demandé a toutes ses tuiles, même celles qu’un voisin aurait prises', () => {
    const border = [church(48.5, 7.7), ...parish(2, church(48.5, 7.9, 'DE')), church(52.5, 13.4, 'DE')];
    expect(listAt(8, border, ['fr'])).toEqual(['8/133/88 fr']);
  });
});

it('lit la place et le pays des églises dans chaque relevé de la bibliothèque', () => {
  const documents = {
    'churches/confessio': { e: [['N', 'rue', '75004', 'Paris', 48.8, 2.3, 'url', 'id']] },
    'churches/c12': { e: [['page', 'N', 'rue', '57000', 'Metz', 49.1, 6.1, 0]] },
    'churches/l3': { e: [['N', 'st', 'Boston', 'MA', 'US', 42.3, -71, 0]] },
    'churches/e0': { e: [['N', '', 'Roma', '', 'IT', 41.9, 12.5, 0]] },
    'churches/openstreetmap': { e: [['N', '', '', 'Wien', 'AT', 48.2, 16.3, 'url', 'node/1']] },
    'churches/hand': { churches: [{ lat: 45.4, lon: -73.5 }] },
    'churches/l-names': [['N|Boston']],
    'churches/index': { l: {} },
    'map/4/8/5': { e: 'M0 0' },
  };
  expect(listChurchPlaces(Object.entries(documents))).toEqual([
    church(48.8, 2.3),
    { ...church(49.1, 6.1), isQuiet: true },
    church(42.3, -71, 'US'),
    church(41.9, 12.5, 'IT'),
    church(48.2, 16.3, 'AT'),
    church(45.4, -73.5, 'CA'),
  ]);
});
