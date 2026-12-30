import { describe, expect, it } from 'vitest';
import { buildBook, type BookRecipe } from '../../src/books/build-book.ts';
import { splitBook } from '../../src/books/split-book.ts';
import { answerPage, BLOCKS, PLAN } from './fake-book.ts';

const RECIPE: BookRecipe = {
  source: 'livre-bateau',
  id: 'bateau',
  pages: [{ page: 'Le Bateau/Texte entier', start: 'DEBUT' }],
  digest: '',
  about: {
    title: 'Le Bateau',
    author: 'Un marin',
    translator: 'Une passagère',
    edition: 'Le Port, 1890',
    url: 'https://fr.wikisource.org/wiki/Le_Bateau',
    histories: [],
    leftOut: ['Les remarques de la passagère.'],
  },
  split: (blocks) => splitBook(blocks, PLAN),
};

const build = (answer: unknown, recipe = RECIPE) => buildBook([answer], recipe, '2026-12-29');

describe('livre tiré d’une page de Wikisource', () => {
  it('fait un document pour la table, et un par chapitre', () => {
    const { documents } = build(answerPage());
    expect(Object.keys(documents)).toEqual([
      'book/bateau',
      'book/bateau/1.1',
      'book/bateau/1.2',
      'book/bateau/2.0',
      'book/bateau/2.1',
    ]);
    expect(documents['book/bateau']).toMatchObject({
      title: 'Le Bateau',
      translator: 'Une passagère',
      date: '2026-12-29',
      misprints: [],
      parts: [{ name: 'Partie une' }, { name: 'Partie deux' }],
    });
    expect(documents['book/bateau/2.1']).toEqual({ lines: ['Il est chaud.'] });
  });

  it('dit à l’app que ce livre est là, dans la liste que tous les livres font ensemble', () => {
    expect(build(answerPage()).parts).toEqual({
      books: { bateau: { title: 'Le Bateau', author: 'Un marin', translator: 'Une passagère' } },
    });
  });

  it('nomme, dans la liste, le Père de l’Église qui l’a écrit', () => {
    const father = { name: 'Le vieux marin', see: 'Gardien du phare', dates: 'mort vers 99', death: 99 };
    const { parts, documents } = build(answerPage(), { ...RECIPE, about: { ...RECIPE.about, father } });
    expect(parts.books.bateau?.father).toEqual(father);
    expect(documents['book/bateau']).toMatchObject({ father });
  });

  it('réunit les pages d’un livre, dans leur ordre, et refuse qu’il en manque une', () => {
    const [first, second] = [BLOCKS.slice(0, 15), BLOCKS.slice(15)];
    const pages = ['Une', 'Deux'].map((page) => ({ page, start: 'DEBUT' }));
    const recipe = { ...RECIPE, pages };
    const { digest } = buildBook([answerPage(first), answerPage(second)], recipe, '2026-12-29');
    expect(digest).toBe(build(answerPage()).digest);
    expect(() => buildBook([answerPage(first)], recipe, '2026-12-29')).toThrow('1 page reçue, 2 attendues');
    expect(() => buildBook([answerPage(first), answerPage(second, 'C')], recipe, '2026-12-29')).toThrow(
      'Deux : cette page de Wikisource n’est pas validée.',
    );
  });

  it('refuse un livre que Wikisource ne dit pas validé', () => {
    expect(() => build(answerPage(BLOCKS, 'C'))).toThrow('pas validée');
    expect(() => build({ error: { code: 'missingtitle' } })).toThrow('réponse de Wikisource illisible');
  });

  it('dit si le texte est celui qui fut contrôlé : un mot changé change l’empreinte, le jour non', () => {
    const { digest } = build(answerPage());
    expect(buildBook([answerPage()], RECIPE, '2027-01-05').digest).toBe(digest);
    const changed = BLOCKS.map((block) =>
      block.text === 'Il souffle.' ? { ...block, text: 'Il siffle.' } : block,
    );
    expect(build(answerPage(changed)).digest).not.toBe(digest);
  });
});
