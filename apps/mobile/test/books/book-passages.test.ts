// Passages d'un livre : leur texte, leur adresse, leur source. Tout est inventé.
import { describe, expect, it } from 'vitest';
import { linkToBookNote, readSpansParam } from '../../src/books/book-address.ts';
import {
  areInText,
  describeCardCredit,
  describeSource,
  joinPassages,
  listLineSentences,
  quotePassage,
  readSpan,
} from '../../src/books/book-passages.ts';
import { readBook, readBookCredit } from '../../src/books/book-texts.ts';
import { digestText } from '../../src/books/digest.ts';
import { readBookDocument } from './fantasy-book.ts';

const LINES = [
  '1. Il ⟦part⟧. Il rame. Il chante.',
  { centered: '2' },
  'Il revient. Il dort.',
  { missing: 'Il manque ici une page.' },
  'Fin.',
];
const [leaves, rows, sings] = listLineSentences(LINES[0], 0);
const [returns, sleeps] = listLineSentences(LINES[2], 2);
const [end] = listLineSentences(LINES[4], 4);
const join = (...spans: readonly (typeof leaves)[]) =>
  joinPassages(
    LINES,
    spans.filter((span) => span !== undefined),
  );

describe('texte d’un passage', () => {
  it('les phrases voisines gardent le blanc du livre, quel que soit l’ordre où on les choisit', () => {
    expect(join(leaves)).toBe('Il part.');
    expect(join(rows, leaves)).toBe('Il part. Il rame.');
  });

  it('une phrase passée se voit', () => {
    expect(join(leaves, sings)).toBe('Il part. […] Il chante.');
    expect(join(rows, returns)).toBe('Il rame. […] Il revient.');
    expect(join(sings, sleeps)).toBe('Il chante. […] Il dort.');
  });

  it('d’un alinéa au suivant, une ligne neuve ; un numéro seul entre les deux n’est pas une phrase passée', () => {
    expect(join(sings, returns)).toBe('Il chante.\nIl revient.');
  });

  it('un passage que l’édition n’a pas, entre deux phrases, se voit aussi', () => {
    expect(join(sleeps, end)).toBe('Il dort. […] Fin.');
    expect(listLineSentences(LINES[3], 3)).toEqual([]);
  });
});

it('l’adresse d’une note se lit, dans l’ordre du livre', () => {
  const spans = [returns, leaves].filter((span) => span !== undefined);
  const { params } = linkToBookNote({ book: 'bateau', chapter: '1.1' }, spans);
  expect(params).toEqual({ livre: 'bateau', chapitre: '1.1', passages: '2.0.11,0.3.11' });
  expect(readSpansParam(params.passages)).toEqual([leaves, returns]);
  expect(readSpansParam('0.3.11,x')).toEqual([]);
  expect(readSpansParam(undefined)).toEqual([]);
  expect(readSpan('0.11.3')).toBeNull();
});

it('un passage qui dépasse le texte n’y est pas', () => {
  expect(areInText(LINES, [{ line: 4, start: 0, end: 4 }])).toBe(true);
  expect(areInText(LINES, [{ line: 4, start: 0, end: 5 }])).toBe(false);
  expect(areInText(LINES, [{ line: 3, start: 0, end: 2 }])).toBe(false);
  expect(areInText(LINES, [])).toBe(false);
});

describe('source d’un passage', () => {
  const book = readBook({ readDocument: readBookDocument }, 'bateau')!;

  it('dit l’auteur, le titre, le chapitre, le traducteur et la licence', () => {
    const source = describeSource(
      book,
      '1.2',
      'CC BY-SA 4.0 pour la copie (https://exemple.invalid/licence)',
    );
    expect(quotePassage('Il souffle.', source).split('\n')).toEqual([
      '« Il souffle. »',
      'Un marin, Le Bateau, Partie une, chapitre II',
      'Traduction : Une passagère',
      'CC BY-SA 4.0 pour la copie (https://exemple.invalid/licence)',
    ]);
    expect(describeCardCredit(source)).toBe(
      'Partie une, chapitre II. Traduction : Une passagère. CC BY-SA 4.0 pour la copie',
    );
  });

  it('sans traducteur ni licence à dire, rien ne se dit à leur place', () => {
    const source = describeSource({ ...book, translator: null }, '1.2', '');
    expect(quotePassage('Il souffle.', source)).toBe(
      '« Il souffle. »\nUn marin, Le Bateau, Partie une, chapitre II',
    );
    expect(describeCardCredit(source)).toBe('Partie une, chapitre II');
  });

  it.each([
    [
      'CC BY-SA 4.0 pour la copie (https://a.b) ; œuvre du domaine public. Changé ici : la forme',
      'CC BY-SA 4.0 pour la copie (https://a.b)',
    ],
    [
      'Livre I : CC BY-SA 4.0 pour la copie. Livre II : autre part. Œuvre du domaine public. Changé ici : la forme',
      'Livre I : CC BY-SA 4.0 pour la copie. Livre II : autre part',
    ],
    ['Domaine public. Changé ici : la forme', ''],
    [
      'Texte dit libre d’emploi, qui demande d’indiquer la provenance (https://a.b). Changé ici : la forme',
      'Bibliothek der Kirchenväter, université de Fribourg',
    ],
  ])('la mention vient de la fiche : %s', (license, credit) => {
    const sources = [{ id: 'x', license, documents: ['book/x'] }];
    expect(readBookCredit({ readDocument: (name) => (name === 'sources' ? sources : null) }, 'x')).toBe(
      credit,
    );
  });
});

it('l’empreinte change avec un seul signe, et reste courte', () => {
  expect(digestText('Il part.')).toBe(digestText('Il part.'));
  expect(digestText('Il part.')).not.toBe(digestText('Il part,'));
  expect(digestText('é'.repeat(9000))).toMatch(/^[a-z0-9]{1,11}$/u);
});
