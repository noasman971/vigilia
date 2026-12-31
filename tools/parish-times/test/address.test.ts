import { describe, expect, it } from 'vitest';
import { readAddress } from '../src/address.ts';
import { keepChurches, type EmberChurch } from '../src/ember.ts';
import { keepMapSites, matchSites, readMapChurches } from '../src/openstreetmap.ts';
import { isAtAddress, isInTown, matchParishes } from '../src/parish-list.ts';
import { listDueSites } from '../src/round.ts';
import { linkSite } from '../src/site-links.ts';
import { Store } from '../src/store.ts';

const church = (id: string, more: Partial<EmberChurch> = {}): EmberChurch => ({
  ...{
    id,
    name: `Saint-${id}`,
    city: 'Ville',
    countryCode: 'CA',
    lat: 46,
    lng: -73,
    timezone: 'America/Toronto',
  },
  ...more,
});
const website = (url: string) => ({ links: [{ kind: 'website', url }] });

describe('une adresse', () => {
  const read = (address: string) => {
    const found = readAddress(address);
    return found && [found.page, found.isDiocese];
  };

  it('le site d’une paroisse, ou une page chez un diocèse', () => {
    expect(read('http://www.paroisse.example/')).toEqual(['', false]);
    expect(read('paroisse.example/fr/')).toEqual(['', false]);
    expect(read('https://paroisse.example/contact')).toEqual(['', false]);
    const page = 'https://www.diocesitest.it/annuario/san-paolo/';
    expect(read(page)).toEqual([page, true]);
    expect(read('https://ville.example/parishes/st-paul')).toEqual([
      'https://ville.example/parishes/st-paul',
      false,
    ]);
  });

  it('ni réseau social, ni raccourci, ni lieu écarté', () => {
    for (const address of [
      'https://www.facebook.com/paroisse',
      'https://share.google/x',
      'https://fsspx.example/lieu',
      'pas une adresse',
      'ftp://x.example',
    ])
      expect(readAddress(address), address).toBeNull();
  });
});

describe('l’annuaire d’Ember', () => {
  it('remplit la liste, sans rien de personnel ni lieu écarté', () => {
    const store = new Store(':memory:');
    const personal = { phoneE164: '+15550101234', email: 'x@y.example' };
    keepChurches(store, [
      church('a', { ...personal, ...website('https://a.example/') } as Partial<EmberChurch>),
      church('b', { services: [{ kind: 'confession' }], ...website('https://b.example/') }),
      church('c', { name: 'Prieuré FSSPX' }),
    ]);
    expect(
      store.list('SELECT id, is_wanted FROM places ORDER BY id').map((row) => ({ ...(row as object) })),
    ).toEqual([
      { id: 'ember:a', is_wanted: 1 },
      { id: 'ember:b', is_wanted: 0 },
    ]);
    expect(JSON.stringify(store.list('SELECT * FROM places'))).not.toMatch(/0101234|x@y/u);
    expect(listDueSites(store, '9'), 'b a déjà ses confessions').toEqual(['a.example']);
  });

  it('ne remplace pas une adresse mise à la main', () => {
    const store = new Store(':memory:');
    keepChurches(store, [church('a')]);
    linkSite(store, 'ember:a', 'https://main.example/', 'main');
    keepChurches(store, [church('a', website('https://a.example/'))]);
    expect(store.list<{ host: string }>('SELECT host FROM site_places').map(({ host }) => host)).toEqual([
      'main.example',
    ]);
  });
});

describe('OpenStreetMap', () => {
  const place = { id: 'x', name: 'Église Saint-Paul', lat: 46, lon: -73 };
  const near = (name: string, lat: number) => ({ name, lat, lon: -73, site: 'https://p.example' });

  it('même endroit et même nom', () => {
    expect(matchSites([place], [near('Saint-Paul', 46.001)]).size).toBe(1);
    expect(matchSites([place], [near('Saint-Pierre', 46.001)]).size).toBe(0);
    expect(matchSites([place], [near('Kościół', 46.0001)]).size, 'seule au même endroit').toBe(1);
    expect(matchSites([place], [near('Saint-Paul', 46.01)]).size).toBe(0);
  });

  it('lit la réponse, et ne complète que les églises sans site', () => {
    const table = [
      '?name\t?site\t?lat\t?lon',
      '"Saint-a"@fr\t"https://carte.example;https://autre.example"\t46.0\t-73.0',
      '\t<https://sans-nom.example>\t10\t10',
      'illisible',
    ].join('\n');
    const churches = readMapChurches(table);
    expect(churches).toHaveLength(2);
    const store = new Store(':memory:');
    keepChurches(store, [church('a'), church('b', { lat: 47, ...website('https://b.example') })]);
    expect(keepMapSites(store, churches)).toBe(1);
    expect(store.find<{ host: string }>("SELECT host FROM site_places WHERE place = 'ember:a'")?.host).toBe(
      'carte.example',
    );
  });
});

describe('la liste des paroisses d’un diocèse', () => {
  const places = [
    { id: 'joseph', name: 'Église Saint-Joseph', town: 'Laval' },
    { id: 'anne-a', name: 'Sainte-Anne', town: 'Berthier' },
    { id: 'anne-b', name: 'Sainte-Anne', town: 'Rawdon' },
  ];
  const link = (text: string, slug: string) => ({ text, url: `https://diocese.example/paroisses/${slug}` });

  it('reconnaît une église par son nom, et par sa ville si deux portent le même', () => {
    const found = matchParishes(places, [
      link('Paroisse Saint-Joseph', 'saint-joseph'),
      link('Sainte-Anne de Rawdon', 'sainte-anne-rawdon'),
      link('Toutes les paroisses', ''),
    ]);
    expect([...found]).toEqual([
      ['joseph', 'https://diocese.example/paroisses/saint-joseph'],
      ['anne-b', 'https://diocese.example/paroisses/sainte-anne-rawdon'],
    ]);
  });

  it('un nom plus long est celui d’une autre église', () => {
    const jesus = [{ id: 'jesus', name: 'Paróquia Menino Jesus', town: 'São Paulo' }];
    const page = link('Paróquia Santa Teresa do Menino Jesus', 'paroquia-santa-teresa-do-menino-jesus');
    expect(matchParishes(jesus, [page]).size).toBe(0);
    expect(
      matchParishes(places, [link('Saint-Joseph', 'saint-joseph-de-berthier')]).size,
      'autre ville',
    ).toBe(0);
  });

  it('la page doit dire la ville et la rue', () => {
    const lines = [{ text: 'Paróquia São João Bosco, São José dos Campos - SP', isHeading: false }];
    expect(isInTown('São José dos Campos-SP', lines)).toBe(true);
    expect(isInTown('Limeira-SP', lines)).toBe(false);
    expect(isInTown('', lines)).toBe(false);
    const page = [{ text: 'Av. Emílio Ribas, 1200 – Guarulhos', isHeading: false }];
    expect(isAtAddress('Avenida Emilio Ribas, 1200', page)).toBe(true);
    expect(isAtAddress('Rua Circular do Bosque, 31', page)).toBe(false);
    expect(isAtAddress('', page)).toBe(false);
  });

  it('dans le doute, ne choisit pas', () => {
    expect(matchParishes(places, [link('Sainte-Anne', 'sainte-anne')]).size, 'deux églises').toBe(0);
    const twice = [link('Saint-Joseph', 'saint-joseph'), link('Saint-Joseph', 'saint-joseph-2')];
    expect(matchParishes(places, twice).size, 'deux pages').toBe(0);
  });
});
