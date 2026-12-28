import { describe, expect, it } from 'vitest';
import type { MapPlace } from '../../src/churches/overpass-download.ts';
import { extractTraditional } from '../../src/churches/traditional-extract.ts';

const place = (id: number, tags: Record<string, string>, more: Partial<MapPlace> = {}): MapPlace => ({
  ...{ type: 'node', id, country: 'FR', lat: 48.1, lon: 2.1, ...more },
  tags: { amenity: 'place_of_worship', denomination: 'roman_catholic', ...tags },
});
const TOWNS = [
  { name: 'Loin', lat: 48.5, lon: 2.1 },
  { name: 'Près-Essai', lat: 48.12, lon: 2.1 },
];
const extractAll = (...places: MapPlace[]) => extractTraditional({ date: '2026-12-28', places }, TOWNS);
const extract = (...places: MapPlace[]) => extractAll(...places).document;

describe('extractTraditional', () => {
  it('écrit le lieu, sa communauté et ses offices', () => {
    const tags = {
      ...{ name: 'Chapelle  Essai', operator: 'FSSP', website: 'https://chapelle.example' },
      ...{ 'addr:housenumber': '3', 'addr:street': 'rue Neuve', 'addr:postcode': '28000' },
      ...{ 'addr:city': 'Ville-Essai', service_times: 'Su 10:30' },
    };
    expect(extract(place(7, tags))).toEqual({
      le: '2026-12-28',
      x: ['Le dimanche : 10:30'],
      e: [
        [
          ...['Chapelle Essai', '3 rue Neuve', '28000', 'Ville-Essai', 'FR', 48.1, 2.1],
          ...['https://chapelle.example', 'node/7', 'FSSP', [0]],
        ],
      ],
      f: [],
    });
  });

  it('d’un lieu de la FSSPX ou de ses amis, ne garde que le point, pour l’écarter partout', () => {
    const { e, f } = extract(
      place(1, { name: 'Prieuré Essai', operator: 'FSSPX' }),
      place(2, { name: 'Couvent Essai', description: 'Amis FSSPX' }, { lat: 47.123456 }),
      place(3, { operator: 'Fraternité Sacerdotale Saint-Pie X' }, { lat: 46 }),
      place(4, { name: 'Chapelle Essai', operator: 'FSSP' }),
    );
    expect(e.map((church) => church[0])).toEqual(['Chapelle Essai']);
    expect(f).toEqual([
      [46, 2.1],
      [47.12346, 2.1],
      [48.1, 2.1],
    ]);
  });

  it('communauté non nommée : absente, et comptée', () => {
    const { document, unnamedCount } = extractAll(
      place(1, { name: 'Chapelle Essai', description: 'Messe tridentine chaque dimanche' }),
      place(2, { name: 'Église Essai', denomination: 'traditionalist_catholic' }, { lat: 47 }),
      place(3, { name: 'Oratoire Essai', operator: 'FSSP' }),
    );
    expect(document.e.map((church) => church[0])).toEqual(['Oratoire Essai']);
    expect([document.f, unnamedCount]).toEqual([[], 2]);
  });

  it('sans commune, dit la plus proche ; trop loin, rien', () => {
    const own = place(1, { name: 'A', operator: 'FSSP' });
    const far = place(2, { name: 'B', operator: 'FSSP' }, { lat: 47 });
    expect(extract(own, far).e.map((church) => church[3])).toEqual(['près de Près-Essai', '']);
  });

  it('prend le nom français, sinon l’exploitant ; un lieu que rien ne nomme n’entre pas', () => {
    const { e } = extract(
      place(1, { name: 'Trinità', 'name:fr': 'Trinité', operator: 'FSSP' }),
      place(2, { operator: 'Institut du Christ-Roi' }),
      place(3, { denomination: 'traditionalist_catholic' }),
    );
    expect(e.map((church) => [church[0], church[9]])).toEqual([
      ['Trinité', 'FSSP'],
      ['Institut du Christ-Roi', 'ICRSP'],
    ]);
  });

  it('un lieu dessiné deux fois ne se liste qu’une, avec sa communauté', () => {
    const name = 'Immaculate Heart (Latin Mass)';
    const { e } = extract(
      place(1, { name }),
      place(2, { name, operator: 'ICRSP' }, { type: 'way', lat: 48.1004 }),
      place(3, { name, operator: 'ICRSP' }, { lat: 49 }),
    );
    expect(e.map((church) => [church[8], church[9]])).toEqual([
      ['node/3', 'ICRSP'],
      ['way/2', 'ICRSP'],
    ]);
  });

  it('une heure illisible ou une adresse sans http ne s’écrit pas', () => {
    const { e, x } = extract(
      place(1, { name: 'A', operator: 'FSSP', service_times: 'yes', website: 'fssp.example' }),
    );
    expect([e[0]?.[7], e[0]?.[10], x]).toEqual(['', [], []]);
  });
});
