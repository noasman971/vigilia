// Les prières publiques qui remplacent celles de la bibliothèque, lues dans la base publique.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { completeDevotions, readPublicDevotions } from '../src/companion/public-devotions.ts';
import { findPrayer } from '../src/companion/texts.ts';
import { createOpenContent } from '../src/content/open-content.ts';
import { createNodeConnection } from '../test/node-connection.ts';

const PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PATH)) throw new Error(`Base publique absente : ${PATH}. Lancez d'abord : npm run contenu`);
const content = createOpenContent(
  createNodeConnection(new DatabaseSync(PATH, { readOnly: true })),
  'public.sqlite',
);
afterAll(() => content.close());

describe('prières publiques', () => {
  const devotions = readPublicDevotions(content.texts);

  test('chaque prière annoncée a son latin, et aucun français', () => {
    const { morning, evening } = devotions;
    for (const id of [...morning, ...evening].flat()) {
      const prayer = findPrayer(devotions, id);
      expect(prayer?.latin, id).toMatch(/\p{L}{3}/u);
      expect(prayer?.latin, id).not.toMatch(/⟦|\$|&|#|manque/u);
      expect(prayer?.french, id).toBe('');
    }
  });

  test('le texte est celui de la base, signes compris', () => {
    expect(findPrayer(devotions, 'ave')?.latin).toMatch(/^Ave María, grátia plena/u);
    expect(findPrayer(devotions, 'croix')?.latin).toMatch(/^In nómine Patris/u);
  });

  test('une prière de la bibliothèque passe avant la même en public ; les autres la complètent', () => {
    const own = { id: 'ave', title: 'Ave inventé', latin: '', french: 'Texte inventé.', note: '' };
    const library = { ...devotions, prayers: [own], saints: [], morning: [['ave'], []] as const };
    const both = completeDevotions(library, devotions);
    expect(findPrayer(both, 'ave')).toBe(own);
    expect(findPrayer(both, 'salve')?.latin).toMatch(/^Salve/u);
    expect(findPrayer(both, 'jam-lucis')).toBeNull();
    expect(both.morning).toEqual([['ave'], []]);
    expect(completeDevotions(null, devotions)).toBe(devotions);
  });
});
