// Références : celles qu'on tape dans la recherche, celles que l'app écrit, et la citation qu'on partage.
import { describe, expect, it } from 'vitest';
import type { BibleId, BookId } from '../../../src/library/library-types.ts';
import { readReferenceRequest } from '../../../src/screens/bible/reference-request.ts';
import {
  formatReference,
  joinVerses,
  nameBook,
  nameChapter,
  pickVerses,
  quoteVerses,
} from '../../../src/screens/bible/reference.ts';
import { createShelf, type Reading } from '../../../src/screens/bible/shelf.ts';
import { createFantasyLibrary, createFantasyPsalter } from './fantasy-bibles.ts';

const shelf = createShelf(createFantasyPsalter(), createFantasyLibrary({ texts: { 'tours jn 3:16': null } }));
function get(bible: BibleId): Reading {
  const reading = shelf.find(bible);
  if (reading === null) throw new Error(`Bible d'essai absente : ${bible}.`);
  return reading;
}
/** « jn 3:16 », un par passage proposé. */
const ask = (typed: string, bible: BibleId = 'fillion') =>
  readReferenceRequest(typed, get(bible)).passages.map(
    ({ book, chapter, verse }) => `${book.id} ${chapter}${verse === null ? '' : `:${verse}`}`,
  );

describe('référence tapée', () => {
  it.each([
    ['Jn 3, 16', ['jn 3:16']],
    ['jn3,16', ['jn 3:16']],
    ['Jean 3:16', ['jn 3:16']],
    ['Saint Jean 3 16', ['jn 3:16']],
    ['  JEAN   3 ', ['jn 3']],
    ['secundum Joannem 3', ['jn 3']],
    ['1 Co 13', []],
    ['1 Co 2, 9', ['1co 2:9']],
    ['1co2', ['1co 2']],
    ['I ad Corinthios 2', ['1co 2']],
    ['1 Corinthiens 2, 1-5', ['1co 2:1']],
    ['Genèse 1', ['gn 1']],
    ['genese 1', ['gn 1']],
    ['Ps 22', ['ps 22']],
    ['Psaume 22, 4', ['ps 22:4']],
    ['22', ['ps 22']],
    ['22, 4', ['ps 22:4']],
    ['Siracide 2', ['si 2']],
    ['Qohélet 3, 1', ['qo 3:1']],
    // Un livre d'un seul chapitre : le nombre est un verset.
    ['Jude 5', ['jude 1:5']],
    ['Abdias 21', ['ab 1:21']],
  ])('« %s »', (typed, passages) => {
    expect(ask(typed)).toEqual(passages);
  });

  it('les deux façons de compter les livres des Rois se proposent toutes deux', () => {
    expect(ask('3 Rois 2')).toEqual(['1r 2']);
    expect(ask('1 Rois 2')).toEqual(['1r 2', '1s 2']);
  });

  it('un début de nom que deux livres partagent propose les deux', () => {
    expect(ask('Eccl 1')).toEqual(['qo 1', 'si 1']);
  });

  it('un psaume s’ouvre au numéro de la Bible qu’on lit, jamais changé', () => {
    expect(ask('Ps 22', 'crampon')).toEqual(['ps 22']);
    expect(ask('Jl 4', 'crampon')).toEqual(['jl 4']);
    expect(ask('Ml 4', 'fillion')).toEqual(['ml 4']);
  });

  it('un verset que cette Bible n’a pas : le chapitre, sans inventer de verset', () => {
    expect(ask('Jn 3, 99')).toEqual(['jn 3']);
    expect(ask('Jn 3, 16', 'tours')).toEqual(['jn 3']);
  });

  it('un chapitre qui n’existe pas : une référence, sans passage ; aucun mot n’est cherché', () => {
    for (const [typed, bible] of [
      ['Jn 22', 'fillion'],
      ['Ps 151', 'fillion'],
      ['Ps 0', 'fillion'],
      ['Ml 4', 'crampon'],
      ['Jl 4', 'fillion'],
    ] as const) {
      expect([typed, readReferenceRequest(typed, get(bible))]).toEqual([
        typed,
        { passages: [], isReference: true },
      ]);
    }
  });

  it('un nom de livre seul s’ouvre, et peut aussi être un mot du texte', () => {
    expect(readReferenceRequest('Joël', get('fillion'))).toMatchObject({ isReference: false });
    expect(ask('Joël')).toEqual(['jl 1']);
    expect(ask('Malachie')).toEqual(['ml 1']);
  });

  it.each(['', '   ', 'miséricorde', '12 apôtres', 'trois mots seuls', 'j 3', '%', 'Jn 3, 16 et la suite'])(
    '« %s » n’est pas une référence',
    (typed) => {
      expect(readReferenceRequest(typed, get('fillion'))).toEqual({ passages: [], isReference: false });
    },
  );

  it('le psautier latin seul n’ouvre que des psaumes', () => {
    expect(ask('109, 3', 'psalter')).toEqual(['ps 109:3']);
    expect(ask('Psaume 109', 'psalter')).toEqual(['ps 109']);
    expect(ask('Jn 3, 16', 'psalter')).toEqual([]);
  });
});

describe('référence écrite', () => {
  const book = (id: BookId) => get('fillion').books.find((one) => one.id === id)!;

  it.each([
    ['jn', 3, [], 'Saint Jean 3'],
    ['jn', 3, [16], 'Saint Jean 3, 16'],
    ['jn', 3, [16, 17, 18], 'Saint Jean 3, 16-18'],
    ['jn', 3, [14, 16, 17, 20], 'Saint Jean 3, 14, 16-17 et 20'],
    ['ps', 22, [1], 'Psaume 22, 1'],
    ['1s', 2, [], '1 Samuel 2'],
  ] as const)('%s %i %j : « %s »', (id, chapter, verses, expected) => {
    expect(formatReference(book(id), chapter, verses)).toBe(expected);
  });

  it('un chapitre et un livre se nomment comme on les dit', () => {
    expect(nameChapter(book('ps'), 109)).toBe('Psaume 109');
    expect(nameChapter(book('1r'), 2)).toBe('1 Rois 2');
    expect(nameBook(book('1s'))).toBe('1 Samuel');
  });
});

describe('citation partagée', () => {
  const quote = (bible: BibleId, id: BookId, chapter: number, numbers: readonly number[]) => {
    const reading = get(bible);
    const book = reading.books.find((one) => one.id === id)!;
    return quoteVerses({ reading, book, chapter }, pickVerses(reading.readChapter(id, chapter), numbers));
  };

  it('dit les versets, leur référence, et la Bible', () => {
    expect(quote('fillion', 'jn', 3, [16, 17])).toBe(
      '« Verset 16 de jn 3, fillion. Verset 17 de jn 3, fillion. »\nSaint Jean 3, 16-17 (Bible Fillion)',
    );
  });

  it('marque ce que le lecteur a passé', () => {
    expect(quote('fillion', 'jn', 3, [16, 18])).toBe(
      '« Verset 16 de jn 3, fillion. […] Verset 18 de jn 3, fillion. »\nSaint Jean 3, 16 et 18 (Bible Fillion)',
    );
  });

  it('porte la mention que la licence de la Bible Crampon demande', () => {
    expect(quote('crampon', 'ps', 110, [3])).toBe(
      '« Verset 3 de ps 110, crampon. »\nPsaume 110, 3 (Bible Crampon)\nMention de fantaisie, CC BY-SA 4.0',
    );
  });

  it('au psautier latin, un numéro que la base n’a pas n’est pas un verset passé', () => {
    // Le verset 7 est écrit dans la ligne du 8.
    expect(quote('psalter', 'ps', 8, [6, 8]).split('\n')[0]).toBe(
      '« Versus 6 octávi, finis. Versus 8 octávi, finis. »',
    );
    expect(quote('psalter', 'ps', 8, [6, 9]).split('\n')[0]).toContain('[…]');
  });

  it('un seul verset n’a rien à joindre', () => {
    const chapter = get('fillion').readChapter('jn', 3);
    expect(joinVerses([], chapter)).toBe('');
    expect(joinVerses(chapter.slice(0, 1), chapter)).toBe('Verset 1 de jn 3, fillion.');
  });
});
