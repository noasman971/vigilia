// L'église que l'app propose : la plus proche, jamais une fiche muette à la place d'une fiche qui a l'heure.
import { describe, expect, it } from 'vitest';
import { findNearestChurch, findNextConfession } from '../../src/churches/next-confession.ts';
import { searchPlaces } from '../../src/churches/town-search.ts';
import {
  confessio,
  EVERY_EVENING,
  goNorth,
  makeLibrary,
  NOW,
  openChurches,
  PLACE,
  traditional,
  uuid,
} from './directory-fixtures.ts';

/** Demain, de 10 h à 11 h. */
const TOMORROW = [1, 600, 660];

describe('l’église la plus proche', () => {
  it('l’emporte sur une plus lointaine où l’on confesse plus tôt', () => {
    const directory = openChurches({
      confessio: {
        e: [
          confessio(uuid('1'), { name: 'Proche', lat: goNorth(1), dates: [3, 600, 660] }),
          confessio(uuid('2'), { name: 'Lointaine', lat: goNorth(9), dates: [0, 1020, 1080] }),
        ],
      },
    });
    const next = findNextConfession(directory, PLACE, false, NOW);
    expect(next?.church.name).toBe('Proche');
    expect(next?.slot).toEqual([3, 600, 660, undefined].slice(0, next?.slot.length));
    expect(next?.distance).toBeCloseTo(1, 1);
  });

  it('laisse la place si l’on n’y confesse que dans longtemps', () => {
    const directory = openChurches({
      confessio: {
        e: [
          confessio(uuid('1'), { name: 'Proche', lat: goNorth(1), dates: [40, 600, 660] }),
          confessio(uuid('2'), { name: 'Voisine', lat: goNorth(4), dates: TOMORROW }),
        ],
      },
    });
    expect(findNextConfession(directory, PLACE, false, NOW)?.church.name).toBe('Voisine');
  });

  it('se montre même sans heure connue, quand aucune n’en a', () => {
    const directory = openChurches({
      confessio: { e: [confessio(uuid('1'), { name: 'Muette', lat: goNorth(2) })] },
    });
    expect(findNextConfession(directory, PLACE, false, NOW)).toBeNull();
    expect(findNearestChurch(directory, PLACE, false)?.church.name).toBe('Muette');
  });

  it('une église sans horaire est la plus proche, sans cacher celle où l’on confesse', () => {
    const directory = openChurches({
      quiet: [{ id: uuid('5'), name: 'Saint-Muet', lat: goNorth(0.5) }],
      confessio: { e: [confessio(uuid('1'), { name: 'Ouverte', lat: goNorth(30), dates: TOMORROW })] },
    });
    expect(findNearestChurch(directory, PLACE, false)?.church.name).toBe('Saint-Muet');
    expect(findNextConfession(directory, PLACE, false, NOW)?.church.name).toBe('Ouverte');
  });

  it('le tour suivant ne se fait que si le premier ne suffit pas', () => {
    const directory = openChurches({
      confessio: { e: [confessio(uuid('1'), { lat: goNorth(2), dates: TOMORROW })] },
    });
    const reaches: number[] = [];
    const watched = {
      ...directory,
      loadAround: (place: typeof PLACE, radius: number) => {
        reaches.push(radius);
        return directory.loadAround(place, radius);
      },
    };
    expect(findNextConfession(watched, PLACE, false, NOW)).not.toBeNull();
    expect(reaches).toEqual([6]);
  });

  it('au-delà de 60 km, aucune', () => {
    const directory = openChurches({
      confessio: { e: [confessio(uuid('1'), { lat: goNorth(70), dates: TOMORROW })] },
    });
    expect(findNextConfession(directory, PLACE, false, NOW)).toBeNull();
    expect(findNearestChurch(directory, PLACE, false)).toBeNull();
  });

  it('un relevé épuisé ne cache plus l’horaire d’Ember pour la même église', () => {
    const directory = openChurches({
      // Hier : plus rien à venir chez Confessio.
      confessio: { e: [confessio(uuid('1'), { dates: [-1, 600, 660] })] },
      ember: [{ lat: goNorth(0.03), rules: [EVERY_EVENING] }],
    });
    const next = findNextConfession(directory, PLACE, false, NOW);
    expect(next?.church.source).toBe('e');
    expect(next?.slot.slice(0, 3)).toEqual([0, 1020, 1080]);
  });
});

it('un lieu dont la communauté n’est pas dite reste dehors : ni proposé, ni listé, ni ouvert', () => {
  const directory = openChurches({
    traditional: {
      e: [
        traditional(1, '', { name: 'Tout près', lat: goNorth(0.5) }),
        traditional(2, 'FSSP', { name: 'Plus loin', lat: goNorth(20) }),
      ],
    },
  });
  expect(findNearestChurch(directory, PLACE, true)?.church.name).toBe('Plus loin');
  expect(directory.listTraditional().map(({ name }) => name)).toEqual(['Plus loin']);
  expect(directory.loadAround(PLACE, 50).map(({ name }) => name)).toEqual(['Plus loin']);
  expect(directory.find('node-1')).toBeNull();
});

describe('chercher une ville', () => {
  const library = makeLibrary({
    confessio: { e: [confessio(uuid('1'), { name: 'Saint-Inventé' })] },
    others: { 'churches/c-towns': ['Bourg-Inventé|00000|48|2|3', 'Autreville|11111|45|3|1'] },
  });

  it('marche sans lieu choisi, avec les communes de Confessio', () => {
    const directory = openChurches({ confessio: { e: [confessio(uuid('1'), { name: 'Saint-Inventé' })] } });
    const answers = searchPlaces(library, directory, 'bourg', null);
    expect(answers?.towns.map(({ title }) => title)).toEqual(['Bourg-Inventé']);
    expect(searchPlaces(library, directory, 'saint-inv', null)?.churches).toHaveLength(1);
  });

  it('range les villes par nombre d’églises, et les églises par distance', () => {
    const names = ['Saint-Loin|Bourg', 'Saint-Près|Bourg', 'Saint-Près|Bourg'];
    const quiet = [10, 2, 400].map((north, rank) => {
      const [name = '', town = ''] = (names[rank] ?? '').split('|');
      return { id: uuid(String(rank)), name, town, lat: goNorth(north) };
    });
    const others = { 'churches/c-towns': ['Bourg-Petit|00000|48|2|3', 'Bourg-Grand|11111|45|3|9'] };
    const directory = openChurches({ quiet });
    const answers = searchPlaces(makeLibrary({ quiet, others }), directory, 'bourg', PLACE);
    expect(answers?.towns.map(({ title }) => title)).toEqual(['Bourg-Grand', 'Bourg-Petit']);
    // Deux églises du même nom et de la même commune : la plus proche seule.
    expect(answers?.churches.map(({ id }) => id)).toEqual(['c0-1', 'c0-0']);
  });
});
