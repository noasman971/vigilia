import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { correctTimes } from '../src/corrections.ts';
import { applyDecisions, collectDecisions, readDecisions, writeDecisions } from '../src/decisions.ts';
import { exportTimes } from '../src/export-times.ts';
import { writeEdition, writeLibraryDocument, writePublishedFile } from '../src/publication.ts';
import { addSite, refuseSite } from '../src/site-links.ts';
import { Store } from '../src/store.ts';
import { visitSite } from '../src/visit.ts';
import { addPlace, describeConfessions, openSite, OPTIONS, SATURDAY } from './fake-site.ts';

const RULES = [[SATURDAY, 960, 1020, 0]];
const CORRECTION = { rules: [[SATURDAY, 1080, 1140, 0]], proof: 'appel au bureau' };

it('le fichier public ne nomme aucune église ; la liste de l’app n’a que celles qui lui manquent', async () => {
  const site = await openSite({ '/': describeConfessions('samedi de 16h à 17h') });
  const store = new Store(':memory:');
  addPlace(store, 'ember:a');
  addPlace(store, 'ember:b', 'Saint-Connu', 47);
  store.run("UPDATE places SET is_wanted = 0 WHERE id = 'ember:b'");
  addSite(store, 'ember:a', `${site.base}/`);
  store.run('UPDATE sites SET pause = 0');
  await visitSite(store, site.host, OPTIONS);
  correctTimes(store, { place: 'ember:b', ...CORRECTION, note: 'dans la crypte' });
  const times = exportTimes(store);
  const day = times.made.slice(0, 10);
  const published = writePublishedFile(times);
  expect(published).toEqual({
    ...{ version: 1, le: day },
    e: {
      'ember:a': [`${site.base}/`, day, RULES],
      'ember:b': ['', '', CORRECTION.rules, day, 'dans la crypte'],
    },
  });
  expect(JSON.stringify(published)).not.toMatch(/Saint-/u);
  const document = writeLibraryDocument(times);
  expect(writeEdition({ ...document, le: '2026-12-31' })).toBe(
    "1 églises du monde, relevé du 31 décembre 2026 : 1 avec un horaire lu, 0 avec la page qui l'annonce.",
  );
  expect(document).toMatchObject({
    z: ['America/Toronto'],
    e: [['ember:a', 'Saint-Test', '', 'Joliette', '', 'CA', 46, -73, 0, [`${site.base}/`, day, RULES]]],
  });
});

it('les décisions passent par le fichier du dépôt, d’une base à l’autre', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'horaires-')), 'decisions.json');
  expect(readDecisions(path).corrections, 'pas encore de fichier').toEqual([]);
  const open = () => {
    const store = new Store(':memory:');
    addPlace(store, 'ember:a');
    return store;
  };
  const here = open();
  addSite(here, 'ember:a', 'https://paroisse.example/');
  correctTimes(here, { place: 'ember:a', ...CORRECTION });
  refuseSite(here, 'paroisse.example', true);
  writeDecisions(path, collectDecisions(here));
  const there = open();
  applyDecisions(there, readDecisions(path));
  expect(collectDecisions(there)).toEqual(collectDecisions(here));
  expect(exportTimes(there).churches[0]?.rules).toEqual(CORRECTION.rules);
  expect(readFileSync(path, 'utf8')).not.toMatch(/@/u);
  applyDecisions(there, { corrections: [], refusals: [], sites: [] });
  expect(there.find('SELECT 1 FROM corrections'), 'ôtée du fichier, ôtée de la base').toBeUndefined();
});

it('le fichier du dépôt se lit', () => {
  const path = new URL('../decisions.json', import.meta.url).pathname;
  expect(Object.keys(readDecisions(path))).toEqual(['corrections', 'refusals', 'sites']);
});
