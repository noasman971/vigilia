// Aucun lieu de la FSSPX dans l'app, d'où qu'il vienne ; et aucune paroisse perdue pour lui ressembler.
import { describe, expect, it } from 'vitest';
import type { Community } from '../../src/churches/church-types.ts';
import type { ConfessioUpdate } from '../../src/churches/confessio-update.ts';
import { describeExclusion, isNamedExcluded } from '../../src/churches/excluded-places.ts';
import { findNextConfession } from '../../src/churches/next-confession.ts';
import { readChurchDirectory } from '../../src/churches/church-directory.ts';
import { searchPlaces } from '../../src/churches/town-search.ts';
import {
  confessio,
  encodePoints,
  EVERY_EVENING,
  goNorth,
  makeLibrary,
  NOW,
  openChurches,
  PLACE,
  traditional,
  uuid,
} from './directory-fixtures.ts';

describe('une fiche qui le dit', () => {
  it.each([
    ['Chapelle inventée (FSSPX)', ''],
    ['Invented Chapel (SSPX)', ''],
    ['Prieuré de la Fraternité Sacerdotale Saint-Pie X', ''],
    ['Society of Saint Pius X, invented priory', ''],
    ['Priesterbruderschaft St. Pius X', ''],
    ['Chapelle inventée', 'https://laportelatine.org/lieux/invente'],
    ['Chapelle inventée', 'https://fsspx.example/chapelle'],
  ])('« %s » %s : écartée', (name, url) => {
    expect(isNamedExcluded({ name, url })).toBe(true);
    // Lue avec toutes les autres aussi, où qu'elle soit dans la liste ; et ses voisines restent.
    const others = Array.from({ length: 40 }, (_, rank) => ({ ...PLACE, name: `Paroisse ${rank}`, url: '' }));
    for (const rank of [0, 17, 40]) {
      const all = others.toSpliced(rank, 0, { ...PLACE, name, url });
      expect(describeExclusion([]).admit(all)).toEqual(others);
    }
  });

  it.each([
    ['Église Saint-Pie X', ''],
    ['Saint Pius X Church', 'https://stpiusx.example'],
    ['Chapelle inventée', 'https://fssp.example'],
    ['Fraternité Saint-Pierre', ''],
  ])('« %s » %s : gardée', (name, url) => {
    expect(isNamedExcluded({ name, url })).toBe(false);
  });
});

it('s’écarte sous chaque nom que la règle connaît, dans toutes ses langues', () => {
  const bodies = ['Fraternité', 'Fraternity', 'Society', 'Priesterbruderschaft', 'Priesterbroederschap'];
  const others = ['Bractwo', 'Bractwie', 'Hermandad', 'Fraternidad'];
  for (const body of [...bodies, ...others]) {
    for (const patron of ['Pie X', 'Pius X', 'Pio X', 'Piusa X', 'Pius the Tenth']) {
      const place = { ...PLACE, name: 'Chapelle inventée', url: '', note: `${body} St. ${patron}, invent` };
      expect(describeExclusion([]).admit([place]), place.note).toEqual([]);
      // Le nom du saint sans celui d'une fraternité, ou l'inverse : une paroisse comme une autre.
      for (const note of [`${body} Saint-Pierre`, `Paroisse St. ${patron}`])
        expect(describeExclusion([]).admit([{ ...place, note }]), note).toHaveLength(1);
    }
  }
});

describe('un lieu que seul OpenStreetMap reconnaît', () => {
  /** Point d'un lieu de la FSSPX, à 2 km ; un autre annuaire y donne une chapelle sans dire à qui elle est. */
  const excluded = [[goNorth(2), PLACE.lon]] as const;
  const ember = [
    { name: 'Chapelle sans mention', lat: goNorth(2.02), rules: [EVERY_EVENING] },
    { name: 'Paroisse voisine', lat: goNorth(2.1), rules: [EVERY_EVENING] },
  ];
  const directory = openChurches({ ember, traditional: { f: excluded } });

  it('n’est ni sur la carte, ni proposé, ni ouvert par son adresse', () => {
    expect(directory.loadAround(PLACE, 10).map(({ name }) => name)).toEqual(['Paroisse voisine']);
    expect(findNextConfession(directory, PLACE, false, NOW)?.church.name).toBe('Paroisse voisine');
    expect(directory.find('e0-0')).toBeNull();
    expect(directory.find('e0-1')).not.toBeNull();
  });

  it('ne se trouve pas non plus par son nom, région jamais ouverte', () => {
    // Le point d'une église pas encore chargée est arrondi à 300 m : il ne suffit pas à trancher.
    const library = makeLibrary({
      ember,
      traditional: { f: excluded },
      others: {
        'churches/index': { e: { b: [[-90, -180, 90, 180]], p: encodePoints(ember) } },
        'churches/e-names': [ember.map(({ name }) => `${name}|Bourg-Inventé`)],
      },
    });
    const opened = readChurchDirectory(library);
    if (opened === null) throw new Error('Annuaire vide.');
    const search = (typed: string) =>
      searchPlaces(library, opened, typed, null)?.churches.map(({ name }) => name);
    expect(search('bourg-inventé')).toEqual(['Paroisse voisine']);
    expect(search('sans mention')).toEqual([]);
  });
});

it('un relevé d’avant la règle, qui les nommait encore, ne les montre pas', () => {
  const named = (number: number, community: string, north: number) =>
    traditional(number, community as Community, { name: 'Chapelle nommée', lat: goNorth(north) });
  const directory = openChurches({
    ember: [{ name: 'Chapelle sans mention', lat: goNorth(2.01) }],
    traditional: { e: [named(1, 'FSSPX', 2), named(2, 'amis-FSSPX', 5), traditional(3, 'IBP')] },
  });
  expect(directory.listTraditional().map(({ id }) => id)).toEqual(['node-3']);
  expect(directory.loadAround(PLACE, 20)).toHaveLength(1);
  expect(directory.find('node-1')).toBeNull();
});

it('le filtre vaut pour les horaires reçus en direct', () => {
  const [site, priory] = [uuid('a'), uuid('2')];
  const update: ConfessioUpdate = {
    ...{ base: 'x', since: 'x', day: '2026-12-28', asked: '2026-12-28' },
    sites: { [site]: [[priory, [], [1, 600, 660]]] },
  };
  const directory = openChurches(
    {
      confessio: { s: [site], e: [confessio(uuid('1'), { site: 1 })] },
      traditional: { e: [traditional(1, 'FSSP', { lat: goNorth(9) })], f: [[goNorth(3), PLACE.lon]] },
      quiet: [{ id: priory, name: 'Prieuré sans mention', lat: goNorth(3) }],
    },
    update,
  );
  expect(directory.find('c0-0')).toBeNull();
  expect(directory.loadAround(PLACE, 20)).toHaveLength(2);
  expect(directory.searchNames(['prieure'], PLACE, 5)).toEqual([]);
});
