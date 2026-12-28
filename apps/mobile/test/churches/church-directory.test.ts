// Annuaire des églises quand une source est retirée : les autres restent.
import { describe, expect, it } from 'vitest';
import { readChurchDirectory } from '../../src/churches/church-directory.ts';
import { listTowns, searchPlaces } from '../../src/churches/town-search.ts';
import type { Library } from '../../src/library/library-types.ts';
import { confessio, goNorth, makeLibrary, openChurches, PLACE, uuid } from './directory-fixtures.ts';

const HOURS = { 0: [[9, 10]] };
/** Deux points, comme `decodePoints` les lit : aucun, le nombre d'églises suffit ici. */
const DOCUMENTS: Readonly<Record<string, unknown>> = {
  'churches/hand': {
    churches: [
      { id: 'une', n: 'Église une', a: '1, rue Une', lat: 45.5, lon: -73.5, url: '', note: '', h: HOURS },
    ],
    places: [['Centre', 45.5, -73.5]],
    countries: { CA: 'Canada' },
    towns: [['Joliette', 46, -73.4]],
    frenchNames: {},
  },
  'churches/confessio': {
    le: '2026-12-27',
    x: [],
    e: [['Église deux', '', '75001', 'Paris', 48.8, 2.3, '', 'deux', [], []]],
  },
  'churches/index': { l: { b: [[40, -80, 50, -70]], p: '' } },
  'churches/l0': {
    z: ['America/New_York'],
    e: [['Church three', '', 'Albany', 'NY', 'US', 42.6, -73.7, 0, '', '', 0, '', []]],
  },
  'churches/l-names': [['Church three|Albany']],
};

const open = (...missing: readonly string[]) => {
  const library = {
    readDocument: (name: string) => (missing.includes(name) ? null : (DOCUMENTS[name] ?? null)),
  } as unknown as Library;
  return { library, directory: readChurchDirectory(library) };
};
const AROUND = { lat: 45.5, lon: -73.5 };
const listShown = (...missing: readonly string[]) =>
  open(...missing)
    .directory?.loadAround(AROUND, 8000)
    .map(({ name }) => name)
    .sort();

describe('annuaire', () => {
  it('sans Ember : les trois autres sources restent', () => {
    expect(listShown()).toEqual(['Church three', 'Église deux', 'Église une']);
  });

  it.each([
    ['le relevé à la main', 'churches/hand', ['Church three', 'Église deux']],
    ['Confessio', 'churches/confessio', ['Church three', 'Église une']],
    ['LocalMass', 'churches/index', ['Église deux', 'Église une']],
  ])('sans %s : les autres restent', (_, missing, names) => {
    expect(listShown(missing)).toEqual(names);
  });

  it('cherche encore les villes sans le relevé à la main', () => {
    const { library, directory } = open('churches/hand');
    expect(directory).not.toBeNull();
    if (directory !== null) expect(listTowns(library, directory)).toEqual([]);
  });

  it('aucune source : pas d’annuaire', () => {
    expect(open('churches/hand', 'churches/confessio', 'churches/index').directory).toBeNull();
  });
});

describe('les églises de Confessio sans horaire', () => {
  const quiet = [
    { id: uuid('5'), name: 'Saint-Muet', lat: goNorth(3) },
    { id: uuid('6'), name: 'Saint-Lointain', lat: goNorth(300), town: 'Autreville' },
  ];
  const sources = { quiet, confessio: { e: [confessio(uuid('1'), { name: 'Saint-Horaire' })] } };

  it('se montrent autour du lieu, se cherchent par leur nom et s’ouvrent', () => {
    const directory = openChurches(sources);
    expect(directory.loadAround(PLACE, 10).map(({ name }) => name)).toEqual(['Saint-Horaire', 'Saint-Muet']);
    const [found] = searchPlaces(makeLibrary(sources), directory, 'saint lointain', null)?.churches ?? [];
    expect(found).toMatchObject({ id: 'c0-1', name: 'Saint-Lointain', town: 'Autreville' });
    expect(directory.find('c0-1')).toMatchObject({
      ...{ source: 'c', page: uuid('6'), sentences: [], dates: [], url: 'https://paroisse.example' },
    });
  });

  it('se comptent de loin, à part de celles qui ont une heure', () => {
    const directory = openChurches(sources);
    const count = (lists: readonly Float64Array[]) => lists.reduce((sum, { length }) => sum + length / 2, 0);
    expect([directory.timedPoints, directory.points].map(count)).toEqual([1, 3]);
  });

  it('rien ne se lit d’avance : un morceau s’ouvre quand la carte y va, un nom quand on le cherche', () => {
    const library = makeLibrary(sources);
    const read: string[] = [];
    const watched = {
      readDocument: (name: string) => {
        read.push(name);
        return library.readDocument(name);
      },
    } as unknown as Library;
    const directory = readChurchDirectory(watched);
    const isRead = (name: string) => read.includes(`churches/${name}`);
    expect([isRead('c0'), isRead('c-names')]).toEqual([false, false]);
    directory?.loadAround(PLACE, 10);
    expect([isRead('c0'), isRead('c-names')]).toEqual([true, false]);
    directory?.searchNames(['muet'], null, 5);
    expect(isRead('c-names')).toBe(true);
  });

  it('laissent la place à un autre relevé qui donne l’heure de la même église', () => {
    const directory = openChurches({
      quiet: [{ id: uuid('5'), name: 'Saint-Muet' }],
      ember: [{ name: 'Saint-Muet', lat: goNorth(0.02), rules: [[127, 1020, 1080]] }],
    });
    expect(directory.loadAround(PLACE, 5).map(({ id }) => id)).toEqual(['e0-0']);
    expect(directory.findOthers('e0-0').map(({ id }) => id)).toEqual(['c0-0']);
  });
});
