import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { openPublicLatin, openSeries } from '../src/open-series.ts';

const directory = mkdtempSync(join(tmpdir(), 'exemple-'));
afterAll(() => rmSync(directory, { recursive: true, force: true }));

const open = () =>
  openSeries(
    'exemple',
    {
      seriesDirectory: directory,
      sourcesDirectory: DEFAULT_CONTENT_PATHS.sourcesDirectory,
      exampleDirectory: fileURLToPath(new URL('../example/', import.meta.url)),
    },
    () => openPublicLatin(DEFAULT_CONTENT_PATHS.publicDatabase),
  );

describe('série d’exemple, avec la base publique', () => {
  it('a son latin partout, un seul français absent, et rien que du remplissage', () => {
    const { items } = open().describe();
    expect(items.filter(({ latin }) => latin === null)).toEqual([]);
    expect(items.map(({ status }) => status)).toEqual([
      'toReview',
      'toReview',
      'missingFrench',
      'toReview',
      'toReview',
    ]);
    for (const { french } of items) expect(french ?? '[Remplissage]').toMatch(/^\[Remplissage\]/);
  });

  it('se relit du début à la fin, puis se rouvre relue', () => {
    const desk = open();
    const reviewer = 'Relectrice d’essai';
    for (const { key, status } of desk.describe().items)
      if (status === 'toReview') desk.decide(key, { reviewer, decision: 'accepted' });
    expect(
      open()
        .describe()
        .items.filter(({ status }) => status === 'toReview'),
    ).toEqual([]);
  });
});
