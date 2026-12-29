// Les explications de Dom Guéranger, posées sur de vraies messes : chacune à sa place, une seule fois. Exige content/build/public.sqlite.
import { existsSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { afterAll, describe, expect, test } from 'vitest';
import type { MassWords } from '../../../src/companion/mass-words.ts';
import { createOpenContent } from '../../../src/content/open-content.ts';
import { createAppEngine } from '../../../src/liturgy/engine.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import { accompany } from '../../../src/screens/mass/accompany.ts';
import { buildMassPage } from '../../../src/screens/mass/mass-page.ts';
import { createNodeConnection } from '../../../test/node-connection.ts';

const readRootPath = (path: string) => fileURLToPath(new URL(`../../../../../${path}`, import.meta.url));
const PUBLIC_DATABASE_PATH = readRootPath('content/build/public.sqlite');
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancez d'abord : npm run contenu`);
}
const database = new DatabaseSync(PUBLIC_DATABASE_PATH, { readOnly: true });
const content = createOpenContent(createNodeConnection(database), 'public.sqlite');
afterAll(() => content.close());
const engine = createAppEngine(content.data, content.texts, DEFAULT_ENGINE_SETTINGS);

const { documents } = JSON.parse(
  readFileSync(readRootPath('content/bibliotheque/messe-gueranger/messe.json'), 'utf8'),
) as {
  documents: { 'mass/words': Pick<MassWords, 'french' | 'aids'>; 'mass/notes': Pick<MassWords, 'notes'> };
};
const words: MassWords = { ...documents['mass/words'], ...documents['mass/notes'] };

/** Explications montrées à une messe, et la partie où chacune se pose. */
function listExplanations(date: string, massForm: 'low' | 'sung', showRubrics = true) {
  const massNumber = engine.plan(date).masses[0]?.massNumber ?? 1;
  const composed = engine.ordinary(date, massNumber);
  const readPage = (rubrics: boolean) =>
    buildMassPage(composed, content.texts, { ...DEFAULT_SETTINGS, showRubrics: rubrics }, true).blocks;
  const settings = { ...DEFAULT_SETTINGS, bishopFrench: null, massForm, showRubrics };
  const { blocks } = accompany(readPage(true), readPage(showRubrics), words, settings, 'white');
  return blocks.flatMap((block) =>
    block.kind === 'explanation' ? [{ partId: block.partId, text: JSON.stringify(block) }] : [],
  );
}
/** Début de chaque explication qui manque à une messe. */
const listMissing = (shown: readonly { readonly text: string }[]) =>
  words.notes.flatMap(({ text }) => {
    const start = text.replace(/<.*$/u, '').slice(0, 40);
    return shown.some((block) => block.text.includes(start)) ? [] : [start];
  });

describe('les explications publiques de la messe', () => {
  // Noël, messe du jour ; l'Immaculée Conception ; saint Pierre et saint Paul, un mardi de 2027.
  test.each(['2026-12-25', '2026-12-08', '2027-06-29'])('%s, chantée : les soixante-treize', (date) => {
    const shown = listExplanations(date, 'sung');
    expect(listMissing(shown)).toEqual([]);
    expect(shown).toHaveLength(73);
  });

  test('messe basse : sans l’encens, le diacre ni le baiser de paix', () => {
    const shown = listExplanations('2026-12-08', 'low');
    expect(shown).toHaveLength(69);
    expect(listMissing(shown)).toHaveLength(4);
  });

  test('rubriques cachées : les mêmes', () => {
    expect(listExplanations('2026-12-08', 'low', false)).toHaveLength(69);
  });

  test('une férie de Carême : ni Gloria, ni Alléluia, ni Credo', () => {
    const missing = listMissing(listExplanations('2027-02-17', 'sung'));
    expect(missing).toHaveLength(3);
    expect(missing.join(' ')).toMatch(/Puis, mêlant sa voix.*cri de louange.*Après l’Evangile/u);
  });

  test('aucune ne se lit au-dessus du titre de sa partie', () => {
    const [first] = engine.plan('2026-12-08').masses;
    const composed = engine.ordinary('2026-12-08', first?.massNumber ?? 1);
    const page = buildMassPage(composed, content.texts, DEFAULT_SETTINGS, true).blocks;
    const settings = { ...DEFAULT_SETTINGS, bishopFrench: null, massForm: 'sung' } as const;
    const { blocks } = accompany(page, page, words, settings, 'white');
    const early = blocks.filter(
      (block, rank) => block.kind === 'explanation' && blocks[rank + 1]?.isPartTitle,
    );
    expect(early).toEqual([]);
  });

  test('elles suivent l’ordre du livre', () => {
    const shown = listExplanations('2026-12-08', 'sung').map(({ text }) => text);
    const places = words.notes.map(({ text }) =>
      shown.findIndex((block) => block.includes(text.replace(/<.*$/u, '').slice(0, 40))),
    );
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });
});
