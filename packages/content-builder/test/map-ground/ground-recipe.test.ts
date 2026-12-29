// Du fichier de la planète au fond de l'app : ce qui est gardé, ce qui est ôté, et la forme des tracés.
import { describe, expect, it } from 'vitest';
import { drawGroundTile } from '../../src/map-ground/ground-recipe.ts';
import type { Shape, TileFeature, VectorTile } from '../../src/map-ground/vector-tile.ts';

const line = (parts: readonly Shape[], tags: TileFeature['tags']): TileFeature => ({
  kind: 'line',
  parts,
  tags,
});
const area = (part: Shape, tags: TileFeature['tags'] = {}): TileFeature => ({
  ...{ kind: 'polygon', parts: [part], tags },
});
const town = (x: number, y: number, tags: TileFeature['tags']): TileFeature => ({
  ...{ kind: 'point', parts: [[[x, y]]], tags },
});
const layers = (given: Readonly<Record<string, readonly TileFeature[]>>): VectorTile =>
  new Map(Object.entries(given));
const square = (left: number, top: number, side: number): Shape => [
  [left, top],
  [left + side, top],
  [left + side, top + side],
  [left, top + side],
];

describe('l’eau et les jardins', () => {
  it('un lac se ferme ; une mare trop petite pour se voir s’ôte', () => {
    const tile = drawGroundTile(
      8,
      layers({ water: [area(square(100, 100, 20)), area(square(300, 300, 5))] }),
    );
    expect(tile).toEqual({ e: 'M100 100l20 0 0 20-20 0z' });
  });

  it('ce qui dépasse la tuile est coupé un peu au-delà du bord : les bords de deux tuiles ne se voient pas', () => {
    const tile = drawGroundTile(8, layers({ water: [area(square(-100, 1000, 200))] }));
    expect(tile).toEqual({ e: 'M-6 1030l0-30 106 0 0 30z' });
  });

  it('les jardins publics se montrent dans les villes seulement ; ni les petits, ni les prés', () => {
    const landcover = [
      area(square(0, 0, 50), { class: 'grass', subclass: 'park' }),
      area(square(600, 0, 50), { class: 'grass', subclass: 'meadow' }),
      area(square(700, 0, 20), { class: 'grass', subclass: 'park' }),
    ];
    expect(drawGroundTile(11, layers({ landcover }))).toEqual({ v: 'M0 0l50 0 0 50-50 0z' });
    expect(drawGroundTile(8, layers({ landcover }))).toBeNull();
  });

  it('un parc que la source donne deux fois ne se dessine qu’une fois', () => {
    const park = area(square(0, 0, 50), { class: 'grass', subclass: 'park' });
    expect(drawGroundTile(11, layers({ landcover: [park, park] }))).toEqual({ v: 'M0 0l50 0 0 50-50 0z' });
  });

  it('une île garde son sens, contraire à celui de l’eau : l’app s’y fie pour ne pas la peindre', () => {
    const water: TileFeature = {
      ...{ kind: 'polygon', tags: {} },
      parts: [square(0, 0, 100), [...square(30, 30, 40)].reverse()],
    };
    expect(drawGroundTile(8, layers({ water: [water] }))).toEqual({
      e: 'M0 0l100 0 0 100-100 0zM30 70l40 0 0-40-40 0z',
    });
  });

  it('un bois ne se montre que grand, et son contour est simple : il pèserait plus que les rues', () => {
    const wood = { class: 'wood', subclass: 'forest' };
    const [first = [0, 0], ...others] = square(500, 0, 200);
    const landcover = [area(square(0, 0, 50), wood), area([first, [600, 3], ...others], wood)];
    expect(drawGroundTile(11, layers({ landcover }))).toEqual({ v: 'M500 0l200 0 0 200-200 0z' });
  });
});

describe('les routes et les rivières', () => {
  const road = (parts: readonly Shape[], tags: TileFeature['tags'] = { class: 'primary' }) =>
    line(parts, tags);

  it('range les routes par importance, sans bretelle, ni chantier, ni voie ferrée', () => {
    const transportation = [
      road([[[0, 10], [90, 10]]], { class: 'motorway' }),
      road([[[0, 20], [90, 20]]], { class: 'secondary' }),
      road([[[0, 30], [90, 30]]], { class: 'motorway', ramp: 1 }),
      road([[[0, 40], [90, 40]]], { class: 'primary_construction' }),
      road([[[0, 50], [90, 50]]], { class: 'rail' }),
    ]; // prettier-ignore
    expect(drawGroundTile(11, layers({ transportation }))).toEqual({ r: ['M0 10l90 0', '', 'M0 20l90 0'] });
    expect(drawGroundTile(8, layers({ transportation }))).toEqual({ r: ['M0 10l90 0'] });
    expect(drawGroundTile(4, layers({ transportation }))).toBeNull();
  });

  it('des bouts qui se suivent ne font qu’un trait, dans un sens ou dans l’autre ; droit, il n’a que deux points', () => {
    const transportation = [
      road([[[0, 0], [10, 0]]]),
      road([[[30, 0], [20, 0], [10, 0]]]),
      road([[[30, 0], [30, 40]]]),
    ]; // prettier-ignore
    expect(drawGroundTile(8, layers({ transportation }))?.r?.[1]).toBe('M0 0l30 0 0 40');
  });

  it('à un carrefour, chaque route garde son bout', () => {
    const transportation = [
      road([[[0, 0], [50, 0]]]),
      road([[[50, 0], [100, 0]]]),
      road([[[50, 0], [50, 60]]]),
    ]; // prettier-ignore
    expect(drawGroundTile(8, layers({ transportation }))?.r?.[1]).toBe('M0 0l50 0M50 0l50 0M50 0l0 60');
  });

  it('une miette de carrefour s’ôte : elle ne se verrait pas', () => {
    const transportation = [
      road([[[0, 0], [50, 0]]]),
      road([[[50, 0], [51, 1]]]),
      road([[[50, 0], [50, 60]]]),
    ]; // prettier-ignore
    expect(drawGroundTile(8, layers({ transportation }))?.r?.[1]).toBe('M0 0l50 0M50 0l0 60');
  });

  it('le détail d’une route suit l’échelle : plus fin dans une ville que dans une région', () => {
    const transportation = [road([[[0, 0], [50, 1.3], [100, 0]]])]; // prettier-ignore
    expect(drawGroundTile(8, layers({ transportation }))?.r?.[1]).toBe('M0 0l100 0');
    expect(drawGroundTile(11, layers({ transportation }))?.r?.[1]).toBe('M0 0l50 1 50-1');
  });

  it('une rivière qui sort de la tuile et y revient fait deux traits', () => {
    const waterway = [
      line([[[1000, 0], [1100, 0], [1100, 50], [1000, 50]]], { class: 'river' }),
      line([[[0, 0], [90, 0]]], { class: 'stream' }),
    ]; // prettier-ignore
    expect(drawGroundTile(8, layers({ waterway }))).toEqual({ f: 'M1000 0l30 0M1030 50l-30 0' });
  });
});

it('ne montre que les frontières des pays, à terre', () => {
  const boundary = [
    line([[[0, 0], [90, 0]]], { admin_level: 2, maritime: 0 }),
    line([[[0, 9], [90, 9]]], { admin_level: 2, maritime: 1 }),
    line([[[0, 20], [90, 20]]], { admin_level: 4, maritime: 0 }),
  ]; // prettier-ignore
  expect(drawGroundTile(4, layers({ boundary }))).toEqual({ b: 'M0 0l90 0' });
});

describe('les noms', () => {
  const place = [
    town(10.8, 20.2, { class: 'town', rank: 11, name: 'Chartres' }),
    town(500, 500, { class: 'city', rank: 1, name: 'Praha', 'name:fr': 'Prague' }),
    town(300, 300, { class: 'city', rank: 3, name: 'Αθήνα', 'name:latin': 'Athína' }),
    town(-1, 500, { class: 'city', rank: 2, name: 'Ailleurs' }),
    town(900, 900, { class: 'village', rank: 12, name: 'Illiers' }),
    town(100, 900, { class: 'suburb', rank: 13, name: 'Rechèvres' }),
    town(700, 700, { class: 'country', rank: 2, name: 'France' }),
  ];

  it('en français, sinon en lettres latines ; les plus importants d’abord ; un nom n’est que dans sa tuile', () => {
    expect(drawGroundTile(11, layers({ place }))?.n).toEqual([
      [500, 500, 'Prague', 1],
      [300, 300, 'Athína', 3],
      [10, 20, 'Chartres', 31],
      [900, 900, 'Illiers', 52],
      [100, 900, 'Rechèvres', 73],
    ]);
  });

  it('de loin, les pays d’abord, puis les grandes villes ; ni village ni quartier', () => {
    expect(drawGroundTile(4, layers({ place }))?.n).toEqual([
      [700, 700, 'France', 2],
      [500, 500, 'Prague', 21],
      [300, 300, 'Athína', 23],
    ]);
    expect(drawGroundTile(8, layers({ place }))?.n?.map(([, , name]) => name)).toEqual([
      ...['Prague', 'Athína', 'Chartres'],
    ]);
  });

  it('garde au plus quinze noms d’une région', () => {
    const many = Array.from({ length: 40 }, (_, rank) =>
      town(rank, rank, { class: 'town', rank: 40 - rank, name: `Ville ${40 - rank}` }),
    );
    const names = drawGroundTile(8, layers({ place: many }))?.n ?? [];
    expect(names).toHaveLength(15);
    expect(names[0]?.[2]).toBe('Ville 1');
  });
});
