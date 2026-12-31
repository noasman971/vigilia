// Tables de renvois : des adresses, dans les deux sens, et seulement entre des livres de cette base. Livres et phrases inventés.
import { describe, expect, test } from 'vitest';
import type { MassReading } from '@vigilia/content-schema';
import { buildLinks, describeReferences, type LinkSources } from '../../src/links/build-links.ts';
import { listCommentedChapters, readCommentedPassage } from '../../src/links/commented-passage.ts';
import { makeBibleIndex, makeBook } from './link-fixtures.ts';

const bible = makeBibleIndex();
const HOMILIES = 'homelies-sur-matthieu';

const build = (sources: Partial<LinkSources>) => {
  const { documents, ...rest } = buildLinks({
    ...{ bible, books: new Map(), library: new Map(), mass: new Map() },
    ...sources,
  });
  return { ...rest, documents: Object.fromEntries(documents) as Record<string, unknown> };
};

describe('un livre et la Bible', () => {
  const FIRST = 'Un mot. (Matth. V, 3-5.) Un autre (Eccl. I, 2), et un dernier (Matth. V, 90).';
  const books = new Map(
    makeBook('inventions', {
      '1.1': { lines: ['Sans référence.', FIRST, { missing: 'Manque (Matth. V, 3).' }] },
      '1.2': { lines: [{ centered: 'Titre (⟦Joh. VI, 2⟧).' }] },
      '1.3': { lines: ['Rien.'] },
    }),
  );
  const { documents, counts } = build({ books });

  test('chaque référence garde sa place dans le texte montré', () => {
    expect(documents['links/book/inventions/1.1']).toEqual({
      references: [[1, FIRST.indexOf('Matth'), FIRST.indexOf('.) Un autre'), 'mt', 5, 3, 5]],
    });
    // Sans les marques « ⟦ ⟧ », que l'app n'écrit pas.
    expect(documents['links/book/inventions/1.2']).toEqual({ references: [[0, 7, 17, 'jn', 6, 2, 2]] });
    expect(documents).not.toHaveProperty('links/book/inventions/1.3');
  });

  test('et le chapitre de la Bible sait qui le cite', () => {
    expect(documents['links/bible/mt/5']).toEqual({
      ...{ comments: [], citations: [['inventions', '1.1', 1, FIRST.indexOf('Matth'), 3, 5]] },
    });
  });

  test('le compte rendu dit ce qui est laissé, et pourquoi', () => {
    expect(counts).toEqual([
      { book: 'inventions', linked: 2, unsure: 1, absent: 1, contradicted: 0, comments: 0 },
    ]);
    expect(counts.map(describeReferences)).toEqual([
      'inventions : 4 références, 2 reliées, 1 sans livre sûr, 1 hors de la Bible, 0 mal numérotées.',
    ]);
  });
});

describe('le passage que commente une homélie', () => {
  const read = (title: string, opening = '') => readCommentedPassage({ book: 'mt', title, opening }, bible);

  test.each([
    ['Ch. V, 1, jusqu’au verset 17', [5, 1], [5, 16]],
    ['Ch. IV, 12, 13, jusqu’au ch. V', [4, 12], [4, null]],
    ['Ch. VII, 18, jusqu’au verset 5 du ch. VIII', [7, 18], [8, 4]],
    ['Ch. I, 2, jusqu’au ch. II, 13', [1, 2], [2, 13]],
    ['Ch. V, 8, jusqu’à la fin du chapitre', [5, 8], [5, null]],
    // Une fin placée avant le début est mal imprimée : le début seul est sûr.
    ['Ch. VIII, 14, 15', [8, 14], null],
    ['Ch. V, 12, jusqu’au verset 3', [5, 12], null],
  ])('%s', (title, from, to) => expect(read(title)).toEqual({ book: 'mt', from, to }));

  test('un titre que l’ouverture contredit, ou sans passage, ne dit rien', () => {
    const opening = '« Un cordonnier siffle devant la fontaine gelée du village »';
    expect(read('Ch. XII, 1, jusqu’au verset 9', opening)).not.toBeNull();
    expect(read('Ch. XI, 1, jusqu’au verset 9', opening)).toBeNull();
    expect(read('Avant-propos')).toBeNull();
    expect(read('Ch. LX, 1')).toBeNull();
  });

  test('elle est proposée dans chaque chapitre de la Bible qu’elle touche', () => {
    expect(listCommentedChapters({ book: 'mt', from: [7, 18], to: [8, 4] })).toEqual([7, 8]);
    const title = 'Ch. VII, 18, jusqu’au verset 5 du ch. VIII';
    const { documents } = build({ books: new Map(makeBook(HOMILIES, { '1.25': { title, lines: [] } })) });
    for (const chapter of [7, 8]) {
      expect(documents[`links/bible/mt/${chapter}`]).toMatchObject({ comments: [[HOMILIES, '1.25']] });
    }
  });
});

describe('la Chaîne d’or', () => {
  const extract = (work: string) => ['Saint Jean Chrysostome', work, 'Un extrait.'];
  const library = new Map([
    ['commentary/peres/mt/5', { 3: [extract('hom. 15 sur S. Matth.'), extract('hom. 16 sur S. Matth.')] }],
    ['commentary/peres/lc/5', { 3: [extract('hom. 15 sur S. Matth.'), extract('')] }],
    ['commentary/une/mt/5', { 3: [extract('hom. 15 sur S. Matth.')] }],
  ]);
  const books = new Map(
    makeBook(HOMILIES, {
      '1.15': { title: 'Ch. V, 1, jusqu’au verset 17', lines: [] },
      '1.16': { title: 'Ch. V, 17, jusqu’au verset 19', lines: [] },
    }),
  );

  test('une homélie, seulement si son titre dit ce verset ; sinon le livre', () => {
    const { documents, catena } = build({ library, books });
    expect(documents['links/catena/mt/5']).toEqual({ '3/0': `${HOMILIES}/1.15`, '3/1': HOMILIES });
    expect(documents['links/catena/lc/5']).toEqual({ '3/0': HOMILIES });
    expect(catena).toBe(3);
  });

  test('un livre qui n’est pas dans la base n’a aucun renvoi', () => {
    expect(build({ library }).documents).toEqual({});
  });
});

test('la messe : un verset qui n’existe pas n’entre pas', () => {
  const good: MassReading = ['Tempora/Adv1-0', 'Evangelium', 1, 5];
  const wrong: MassReading = ['Tempora/Adv1-0', 'Introitus', 90, 90];
  const mass = new Map([
    ['mt 5', [good, wrong]],
    ['mt 77', [wrong]],
  ]);
  expect(build({ mass }).documents).toEqual({ 'links/mass/mt/5': { readings: [good] } });
});
