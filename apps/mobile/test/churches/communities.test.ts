// La messe traditionnelle : qui la célèbre, où, et sans confondre une chapelle avec la paroisse d'à côté.
import { describe, expect, it } from 'vitest';
import { addCommunities, describeRite, readCommunity } from '../../src/churches/communities.ts';
import { writeRouteLink } from '../../src/churches/route-link.ts';
import { confessio, goNorth, openChurches, PLACE, traditional, uuid } from './directory-fixtures.ts';

describe('la communauté', () => {
  it.each([
    ['Chapelle inventée (FSSPX)', '', undefined],
    ['Chapelle inventée', 'https://fssp.example/lieu', 'FSSP'],
    ['Église inventée', 'https://icrsp-ville.example', 'ICRSP'],
    ['Église inventée', 'https://www.institute-christ-king.example', 'ICRSP'],
    ['Église inventée', 'https://institutdubonpasteur.example', 'IBP'],
    ['Église Saint-Pie X', '', undefined],
    ['Église Saint-Pierre', 'https://paroisse.example', undefined],
  ])('%s, %s', (name, url, community) => {
    expect(readCommunity({ name, url })).toBe(community);
  });

  it('se lit dans une longue liste comme pour une seule église', () => {
    const [church] = openChurches({ localMass: [{ name: 'Paroisse' }] }).loadAround(PLACE, 1);
    if (church === undefined) throw new Error('Aucune église.');
    const names = [
      'Paroisse',
      'Chapelle FSSP',
      'Chapelle FSSPX',
      'Oratoire ICRSP',
      'Église du Bibp',
      'Maison IBP',
    ];
    const churches = names.map((name) => ({ ...church, name }));
    expect(addCommunities(churches).map(({ community }) => community)).toEqual([
      undefined,
      'FSSP',
      undefined,
      'ICRSP',
      undefined,
      'IBP',
    ]);
    expect(addCommunities(churches.slice(0, 1))).toEqual([church]);
  });

  it('se dit en clair, ou se dit inconnue', () => {
    const directory = openChurches({
      traditional: { e: [traditional(1, 'IBP')] },
      localMass: [{ name: 'Autre chapelle', lat: goNorth(5), rite: 1 }],
    });
    expect(directory.listTraditional().map(describeRite).sort()).toEqual([
      'Messe traditionnelle, Institut du Bon-Pasteur (IBP)',
      'Messe traditionnelle, communauté non indiquée',
    ]);
  });
});

describe('une église dans deux relevés', () => {
  const open = (distance: number, name = 'Chapelle inventée') =>
    openChurches({
      confessio: { e: [confessio(uuid('1'), { name })] },
      traditional: { e: [traditional(1, 'FSSP', { lat: goNorth(distance) })] },
    });

  it('prend la communauté que l’autre fiche connaît', () => {
    const directory = open(0.02);
    expect(directory.loadAround(PLACE, 10)).toHaveLength(1);
    expect(directory.find(uuid('1'))).toMatchObject({ source: 'c', isTraditional: true, community: 'FSSP' });
    expect(directory.findOthers(uuid('1')).map(({ id }) => id)).toEqual(['node-1']);
  });

  it('une paroisse voisine ne passe pas pour la chapelle', () => {
    // À 60 m, sans mot commun : deux lieux. Entre autres relevés, ce serait le même.
    const directory = open(0.06, 'Saint-Autre');
    expect(directory.loadAround(PLACE, 10)).toHaveLength(2);
    expect(directory.find(uuid('1'))?.isTraditional).toBe(false);
  });
});

it('LocalMass entre dans la liste, sans qu’on ait ouvert sa région', () => {
  const directory = openChurches({ localMass: [{ name: 'Far parish', lat: -30, rite: 1 }] });
  expect(directory.listTraditional().map(({ name }) => name)).toEqual(['Far parish']);
});

describe('l’itinéraire', () => {
  const church = { name: 'Notre-Dame (crypte)', lat: 48.5, lon: 2.25 };

  it('ouvre l’app de cartes du téléphone, jamais un site', () => {
    expect(writeRouteLink(church, 'android')).toBe('geo:48.5,2.25?q=48.5,2.25(Notre-Dame%20%28crypte%29)');
    expect(writeRouteLink(church, 'ios')).toBe('maps:?daddr=48.5,2.25&q=Notre-Dame%20%28crypte%29');
  });
});
