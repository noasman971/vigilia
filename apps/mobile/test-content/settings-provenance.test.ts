// Feuille « Source » et « À propos » sur la base publique : ce que la base dit d'elle-même, et la provenance
// de textes que le moteur compose. Exige content/build/public.sqlite.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { createOpenContent } from '../src/content/open-content.ts';
import { createAppEngine } from '../src/liturgy/engine.ts';
import { describeEdition, describeProvenance, readContentFacts } from '../src/sheets/text-provenance.ts';
import { createNodeConnection } from '../test/node-connection.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancez d'abord : npm run contenu`);
}
const content = createOpenContent(
  createNodeConnection(new DatabaseSync(PUBLIC_DATABASE_PATH, { readOnly: true })),
  'public.sqlite',
);
afterAll(() => content.close());

const facts = readContentFacts(content.rows);

describe('base publique', () => {
  test('dit sa date, sa version, et qu’elle n’a pas de français', () => {
    expect(facts.builtOn).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
    expect(facts.textVersion).toMatch(/^[0-9a-f]{12}$/u);
    expect(facts.hasFrench).toBe(false);
  });

  test('nomme sa source, sa licence, et la réserve sur l’édition', () => {
    expect(facts.sources.map(({ id }) => id)).toEqual(['bible-crampon', 'do-latin']);
    const source = facts.sources.find(({ id }) => id === 'do-latin');
    if (source === undefined) throw new Error('aucune fiche dans la base');
    expect(source).toMatchObject({ shortName: 'Divinum Officium', shortLicense: 'MIT' });
    expect(describeEdition(source)).toBe('Édition : non établie, à contrôler avant publication.');
  });
});

describe('textes composés par le moteur', () => {
  const engine = createAppEngine(content.data, content.texts, DEFAULT_ENGINE_SETTINGS);
  const dates = ['2026-01-06', '2026-04-03', '2026-05-24', '2026-10-07', '2026-12-23', '2026-12-25'];

  test.each(dates)('%s : chaque passage noté se retrouve dans la base', (date) => {
    const { prelude, sections, postMissam } = engine.mass(date, 1);
    const parts = [prelude, ...sections, postMissam];
    const passages = parts.flatMap((part) => part?.sources ?? []);
    const lost = passages.filter(
      (passage) => describeProvenance(content.rows, facts, [passage]).sources.length === 0,
    );
    expect(passages.length).toBeGreaterThan(0);
    expect(lost).toEqual([]);
  });

  test('l’Introït du 23 décembre 2026 vient de Divinum Officium, sans relecteur', () => {
    const introit = engine.mass('2026-12-23', 1).sections.find(({ section }) => section === 'Introitus');
    const provenance = describeProvenance(content.rows, facts, introit?.sources ?? []);
    expect(provenance.passages.length).toBeGreaterThan(0);
    expect(provenance.sources.map(({ id }) => id)).toEqual(['do-latin']);
    expect(provenance).toMatchObject({ reviews: [], hasUnreviewedText: true });
  });
});
