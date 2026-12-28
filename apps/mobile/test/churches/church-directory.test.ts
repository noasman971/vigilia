// Annuaire des églises quand une source est retirée : les autres restent.
import { describe, expect, it } from 'vitest';
import { readChurchDirectory } from '../../src/churches/church-directory.ts';
import { listTowns } from '../../src/churches/town-search.ts';
import type { Library } from '../../src/library/library-types.ts';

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
    .directory?.loadAround(AROUND, 250)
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
