import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryTextLookup } from '@vigilia/content-reader';
import { chooseSeries, openSeries, type ReviewPaths } from '../src/open-series.ts';
import { FILLER_LATIN, fillerSeries, fillerSource, fillerText } from './support/filler.ts';

let root: string;
let paths: ReviewPaths;
let isBaseOpen: boolean;

const text = fillerText('Oratio');
const openLatin = () => {
  isBaseOpen = true;
  const lookup = createMemoryTextLookup([
    { domain: 'missa', file: text.file, section: 'Oratio', text: FILLER_LATIN },
  ]);
  return { lookup, close: () => void (isBaseOpen = false) };
};
const writeJson = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value));

function addSeries(name: string, sourceId = 'exemple-remplissage'): string {
  const directory = join(paths.seriesDirectory, name);
  mkdirSync(directory, { recursive: true });
  writeJson(join(directory, 'textes.json'), { ...fillerSeries([text]), sourceId });
  return directory;
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'series-'));
  isBaseOpen = false;
  paths = {
    seriesDirectory: join(root, 'private', 'relecture'),
    sourcesDirectory: join(root, 'sources'),
    exampleDirectory: join(root, 'example'),
  };
  mkdirSync(paths.sourcesDirectory);
  mkdirSync(paths.exampleDirectory);
  writeJson(join(paths.sourcesDirectory, 'exemple-remplissage.json'), fillerSource);
  writeJson(join(paths.exampleDirectory, 'textes.json'), fillerSeries([text]));
  writeJson(join(paths.exampleDirectory, 'exemple-remplissage.json'), fillerSource);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('chooseSeries', () => {
  it('prend le nom demandé', () => {
    expect(chooseSeries(['messe'], paths)).toBe('messe');
  });

  it('sans nom, prend la seule série', () => {
    addSeries('messe');
    expect(chooseSeries([], paths)).toBe('messe');
  });

  it('sans nom et sans série, propose l’exemple', () => {
    expect(() => chooseSeries([], paths)).toThrow('npm run relecture -- exemple');
  });

  it('sans nom et avec plusieurs séries, donne la commande de chacune', () => {
    addSeries('messe');
    addSeries('office');
    expect(() => chooseSeries([], paths)).toThrow(/-- messe\n.*-- office/);
  });

  it.each(['../secret', '/etc', 'a/b', '', '.'])('refuse un nom qui sort du dossier : %j', (name) => {
    expect(() => chooseSeries([name], paths)).toThrow('Nom de série');
  });
});

describe('openSeries', () => {
  it('réunit la série, sa fiche et le latin, puis ferme la base', () => {
    addSeries('messe');
    const view = openSeries('messe', paths, openLatin).describe();
    expect(view).toMatchObject({
      source: { name: fillerSource.name },
      items: [{ latin: { raw: FILLER_LATIN } }],
    });
    expect(isBaseOpen).toBe(false);
  });

  it('écrit les relectures dans le dossier de la série', () => {
    const directory = addSeries('messe');
    const desk = openSeries('messe', paths, openLatin);
    desk.decide(desk.describe().items[0]!.key, { reviewer: 'Relectrice d’essai', decision: 'accepted' });
    expect(readFileSync(join(directory, 'relectures.json'), 'utf8')).toContain('Relectrice d’essai');
  });

  it('copie l’exemple dans le dossier privé, une seule fois', () => {
    const desk = openSeries('exemple', paths, openLatin);
    desk.decide(desk.describe().items[0]!.key, { reviewer: 'Relectrice d’essai', decision: 'accepted' });
    expect(openSeries('exemple', paths, openLatin).describe().items[0]?.status).toBe('accepted');
  });

  it('dit quelle série manque', () => {
    expect(() => openSeries('absente', paths, openLatin)).toThrow('absente');
  });

  it('refuse un français sans fiche de droits', () => {
    addSeries('messe', 'sans-fiche');
    expect(() => openSeries('messe', paths, openLatin)).toThrow('content/sources/sans-fiche.json');
  });

  it('refuse d’ouvrir une série dont les relectures sont abîmées', () => {
    writeFileSync(join(addSeries('messe'), 'relectures.json'), '{');
    expect(() => openSeries('messe', paths, openLatin)).toThrow('relectures.json');
  });
});
