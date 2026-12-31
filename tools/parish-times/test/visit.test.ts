import { describe, expect, it } from 'vitest';
import { correctTimes } from '../src/corrections.ts';
import { exportTimes } from '../src/export-times.ts';
import { visitAll } from '../src/round.ts';
import { addSite, linkSite, refuseSite } from '../src/site-links.ts';
import { Store } from '../src/store.ts';
import type { TimeRule } from '../src/types.ts';
import { visitSite } from '../src/visit.ts';
import { Visitor } from '../src/visitor.ts';
import * as fake from './fake-site.ts';

const { OPTIONS, SATURDAY, SUNDAY, describeConfessions: confess } = fake;
const saturday = (start: number, end: number): TimeRule[] => [[SATURDAY, start, end, 0]];

/** Une paroisse ordinaire, dont l'horaire se change d'une visite à l'autre. */
async function openParish(hours = 'samedi de 16h à 17h') {
  const parish = { hours };
  const site = await fake.openSite({
    '/robots.txt': 'User-agent: *\nDisallow: /prive',
    '/': `<a href="/horaires">Horaires des messes</a><a href="/prive/confessions">Confessions</a>
          <a href="https://ailleurs.example/confessions">Confessions</a><a href="/sortie">Sacrements</a>`,
    '/sortie': fake.redirectTo('http://ailleurs.example/'),
    '/horaires': (response, headers) => {
      const etag = `"${encodeURIComponent(parish.hours)}"`;
      const isSame = headers['if-none-match'] === etag;
      response.writeHead(isSame ? 304 : 200, { 'content-type': 'text/html; charset=utf-8', etag });
      response.end(isSame ? undefined : `<h2>Messes</h2><p>Dimanche 10h</p>${confess(parish.hours)}`);
    },
  });
  return Object.assign(parish, site);
}

function openStore(...sites: readonly { readonly base: string }[]): Store {
  const store = new Store(':memory:');
  for (const [at, { base }] of sites.entries()) {
    fake.addPlace(store, `x:${at + 1}`);
    addSite(store, `x:${at + 1}`, `${base}/`);
  }
  hurry(store);
  return store;
}
const hurry = (store: Store) => store.run('UPDATE sites SET pause = 0');
const readRules = (store: Store, today?: string) => exportTimes(store, today).churches[0]?.rules ?? null;

describe('du site à l’export, sans relecture', () => {
  it('l’horaire sort, change avec le site, et disparaît s’il n’est plus revu', async () => {
    const parish = await openParish();
    const store = openStore(parish);
    expect((await visitSite(store, parish.host, OPTIONS)).published).toBe(1);
    expect([...new Set(parish.asked)].sort()).toEqual(['/', '/horaires', '/robots.txt', '/sortie']);
    expect([...parish.agents][0]).toMatch(/^VigiliaHoraires\/1\.0 \(\+https:\/\/exemple/u);
    expect(readRules(store)).toEqual(saturday(960, 1020));
    expect(exportTimes(store).churches[0]?.sources[0]?.url).toBe(`${parish.base}/horaires`);
    await visitSite(store, parish.host, OPTIONS);
    expect(readRules(store), 'page inchangée').toEqual(saturday(960, 1020));
    parish.hours = 'samedi de 15h à 16h';
    await visitSite(store, parish.host, OPTIONS);
    expect(readRules(store)).toEqual(saturday(900, 960));
    expect(readRules(store, '2099-06-01'), 'plus revu depuis 30 jours').toBeNull();
  });

  it('une phrase pas comprise en entier renvoie au site', async () => {
    const parish = await openParish();
    const store = openStore(parish);
    for (const text of ['pas de confession le samedi de 16h à 17h', 'samedi 14 de 16h à 17h']) {
      parish.hours = text;
      await visitSite(store, parish.host, OPTIONS);
      expect(readRules(store), text).toEqual([]);
      expect(exportTimes(store).churches[0]?.sources).toHaveLength(1);
    }
  });

  it('deux pages qui se contredisent : aucune ne sort ; la même avec sa fin : une seule', async () => {
    const other = (hours: string) => ({
      '/': `<a href="/horaires">Horaires</a>${confess(hours)}`,
      '/horaires': confess('samedi de 16h à 17h'),
    });
    const clash = await fake.openSite(other('samedi de 15h à 16h'));
    const same = await fake.openSite(other('le samedi à 16h'));
    const store = openStore(clash, same);
    await visitAll(store, OPTIONS);
    expect(exportTimes(store).churches.map(({ rules }) => rules)).toEqual([[], saturday(960, 1020)]);
  });
});

describe('les sites de plusieurs églises', () => {
  it('chaque page va à son église', async () => {
    const site = await fake.openSite({
      '/': confess('samedi de 13h à 14h'),
      '/parish/a': confess('samedi de 16h à 17h'),
      '/parish/b': confess('dimanche de 9h à 10h'),
    });
    const store = new Store(':memory:');
    for (const [at, id] of ['a', 'b', 'c'].entries()) {
      fake.addPlace(store, id, `Saint-${id}`, 46 + at);
      linkSite(store, id, id === 'c' ? `${site.base}/` : `${site.base}/parish/${id}`, 'ember');
    }
    hurry(store);
    await visitSite(store, site.host, OPTIONS);
    const days = exportTimes(store).churches.map(({ id, rules }) => [id, rules.map(([mask]) => mask)]);
    expect(days).toEqual([
      ['a', [SATURDAY]],
      ['b', [SUNDAY]],
      ['c', []],
    ]);
  });

  it('une page commune qui nomme chaque église', async () => {
    const site = await fake.openSite({
      '/': '<h2>Confessions</h2><h3>Église Sainte-Anne</h3><p>Confessions : samedi de 16h à 17h</p><h3>Église Saint-Joseph</h3><p>Confessions : dimanche de 9h à 10h</p>',
    });
    const store = new Store(':memory:');
    fake.addPlace(store, 'anne', 'Sainte-Anne');
    fake.addPlace(store, 'joseph', 'Église Saint-Joseph', 47);
    for (const id of ['anne', 'joseph']) linkSite(store, id, `${site.base}/`, 'ember');
    hurry(store);
    await visitSite(store, site.host, OPTIONS);
    expect(exportTimes(store).churches.map(({ id, rules }) => [id, rules])).toEqual([
      ['anne', saturday(960, 1020)],
      ['joseph', [[SUNDAY, 540, 600, 0]]],
    ]);
  });

  it('un diocèse : son annuaire donne la page de chaque église, et rien d’autre n’est lu', async () => {
    const site = await fake.openSite({
      '/': `<a href="/confessions">Confessions</a><a href="/paroisses">Annuaire des paroisses</a>${confess('lundi de 9h à 10h')}`,
      '/paroisses':
        '<a href="/lieu/sainte-anne">Sainte-Anne</a><a href="/lieu/saint-joseph">Saint-Joseph</a><a href="/lieu/saint-paul">Saint-Paul</a>',
      '/lieu/sainte-anne': `<p>1, rue Haute, Joliette</p>${confess('samedi de 16h à 17h')}`,
      '/lieu/saint-joseph': `<p>2, rue Basse, Joliette</p>${confess('dimanche de 9h à 10h')}`,
      '/lieu/saint-paul': `<p>3, rue Neuve, Joliette</p>${confess('lundi de 9h à 10h')}`,
    });
    const store = new Store(':memory:');
    fake.addPlace(store, 'anne', 'Sainte-Anne', 46, '1 rue Haute');
    fake.addPlace(store, 'joseph', 'Église Saint-Joseph', 47, '2 rue Basse');
    // Même nom et même ville, autre rue : une autre église.
    fake.addPlace(store, 'paul', 'Saint-Paul', 48, '9 rue Longue');
    for (const id of ['anne', 'joseph', 'paul']) linkSite(store, id, `${site.base}/`, 'ember');
    store.run('UPDATE sites SET pause = 0, is_diocese = 1');
    await visitSite(store, site.host, OPTIONS);
    expect(site.asked).not.toContain('/confessions');
    expect(exportTimes(store).churches.map(({ id, rules }) => [id, rules])).toEqual([
      ['anne', saturday(960, 1020)],
      ['joseph', [[SUNDAY, 540, 600, 0]]],
    ]);
    site.asked.length = 0;
    await visitSite(store, site.host, OPTIONS);
    expect(site.asked.sort(), 'l’annuaire ne se relit qu’une fois par mois').toEqual([
      '/lieu/saint-joseph',
      '/lieu/sainte-anne',
      '/robots.txt',
    ]);
  });
});

describe('les corrections', () => {
  it('remplacent le site, jusqu’à ce qu’il publie autre chose', async () => {
    const parish = await openParish();
    const store = openStore(parish);
    const correct = (more: object = {}) =>
      correctTimes(store, {
        place: 'x:1',
        rules: [[SATURDAY, 1080, 1140, 0]],
        proof: 'appel au bureau',
        ...more,
      });
    const visit = async (hours: string) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      parish.hours = hours;
      await visitSite(store, parish.host, OPTIONS);
    };
    await visit('samedi de 16h à 17h');
    expect(() => correct({ proof: '' })).toThrow(/vérifié/u);
    expect(() => correct({ rules: [[SATURDAY, 1020, 960, 0]] })).toThrow(/finit avant/u);
    expect(() => correct({ place: 'non' })).toThrow(/église/u);
    correct();
    expect(readRules(store)).toEqual(saturday(1080, 1140));
    expect(exportTimes(store).churches[0]?.corrected).toBeDefined();
    await visit('le samedi, de 16h à 17h');
    expect(readRules(store), 'la même erreur, écrite autrement').toEqual(saturday(1080, 1140));
    await visit('samedi de 15h à 16h');
    expect(readRules(store), 'le site a changé').toEqual(saturday(900, 960));
    correct({ rules: [] });
    expect(readRules(store), 'horaire retiré').toEqual([]);
  });
});

describe('le respect des sites', () => {
  it('une paroisse qui refuse : ni visite, ni horaire', async () => {
    const parish = await openParish();
    const store = openStore(parish);
    await visitSite(store, parish.host, OPTIONS);
    refuseSite(store, parish.host, true);
    parish.asked.length = 0;
    expect(readRules(store)).toBeNull();
    expect(() => visitSite(store, parish.host, OPTIONS)).toThrow(/refusé/u);
    expect((await visitAll(store, { ...OPTIONS, hours: -1 })).size).toBe(0);
    expect(parish.asked).toEqual([]);
  });

  it('robots.txt en panne ou fermé : on n’entre pas', async () => {
    const parish = await openParish();
    const store = openStore(parish);
    parish.pages['/robots.txt'] = fake.answerWith(503);
    expect((await visitSite(store, parish.host, OPTIONS)).state).toMatch(/illisible/u);
    parish.pages['/robots.txt'] = 'User-agent: *\nDisallow: /';
    await visitSite(store, parish.host, OPTIONS);
    expect(parish.asked).toEqual(['/robots.txt', '/robots.txt']);
  });

  it('un site qui demande de ralentir est laissé, et revu plus lentement', async () => {
    const parish = await openParish();
    const store = openStore(parish);
    parish.pages['/'] = fake.answerWith(429);
    store.run('UPDATE sites SET pause = 0.01');
    expect((await visitSite(store, parish.host, OPTIONS)).state).toMatch(/ralentir/u);
    expect(parish.asked).toEqual(['/robots.txt', '/']);
    expect(store.find('SELECT pause FROM sites')).toMatchObject({ pause: 0.02 });
  });

  it('un site qui demande une pause plus longue que la visite est laissé', async () => {
    const parish = await openParish();
    const visitor = new Visitor({
      host: parish.host,
      contact: 'x',
      pause: 60,
      isLocal: true,
      deadline: Date.now() + 5000,
    });
    await visitor.prepare(`${parish.base}/`);
    await expect(visitor.read(`${parish.base}/`)).rejects.toThrow(/temps écoulé/u);
  });

  it('jamais d’adresse interne, une pause entre deux pages, et toujours un contact', async () => {
    const visitor = new Visitor({ host: '127.0.0.1', contact: 'x', pause: 0 });
    expect(visitor.secondsBetweenPages).toBe(2);
    await expect(visitor.prepare('http://127.0.0.1/')).rejects.toThrow(/interne/u);
    const parish = await openParish();
    expect(() => visitSite(openStore(parish), parish.host, { ...OPTIONS, contact: '' })).toThrow(/contact/u);
  });
});

describe('la tournée', () => {
  it('visite plusieurs sites à la fois, mais ménage un même serveur', async () => {
    const parishes = await Promise.all(Array.from({ length: 8 }, () => openParish()));
    const store = openStore(...parishes);
    let [now, most] = [0, 0];
    const report = (line: string) => {
      if (/^read .*\d\/$/u.test(line)) most = Math.max(most, ++now);
      if (line.startsWith('fini')) now--;
    };
    const apart = await visitAll(store, { ...OPTIONS, report, findServer: (host) => Promise.resolve(host) });
    expect(apart.size).toBe(8);
    expect(most).toBeGreaterThan(2);
    expect(exportTimes(store).churches.filter(({ rules }) => rules.length > 0)).toHaveLength(8);
    expect((await visitAll(store, OPTIONS)).size, 'pas deux fois le même jour').toBe(0);
    [now, most] = [0, 0];
    await visitAll(store, { ...OPTIONS, report, hours: -1, findServer: () => Promise.resolve('même') });
    expect(most).toBeLessThanOrEqual(2);
  });

  it('suit un site qui a déménagé', async () => {
    const parish = await fake.openSite({ '/': confess('samedi de 16h à 17h') });
    const old = await fake.openSite({
      '/robots.txt': fake.redirectTo(`${parish.base}/robots.txt`),
      '/': fake.redirectTo(`${parish.base}/`),
    });
    const store = openStore(old);
    store.run('UPDATE sites SET pause = 0');
    expect([...(await visitAll(store, OPTIONS)).keys()]).toEqual([old.host, parish.host]);
    expect(readRules(store)).toEqual(saturday(960, 1020));
  });

  it('s’arrête à l’heure dite, et reprendra au même endroit', async () => {
    const store = openStore(await openParish());
    expect((await visitAll(store, { ...OPTIONS, budget: 0 })).size).toBe(0);
    expect((await visitAll(store, OPTIONS)).size).toBe(1);
  });
});
