import { describe, expect, it } from 'vitest';
import {
  describeMisprint,
  findChapter,
  isSummaryTitle,
  listBooks,
  listFathers,
  nameChapter,
  nameChapterButton,
  nameHands,
  nameInBook,
  nameNeighbour,
  readBook,
  readBookRights,
  readChapterLines,
  readLineText,
} from '../../src/books/book-texts.ts';
import { FATHER_DOCUMENTS, readBookDocument } from './fantasy-book.ts';

const library = { readDocument: readBookDocument };
const fathers = { readDocument: (name: string) => FATHER_DOCUMENTS[name] ?? null };
const empty = { readDocument: () => null };

describe('livres de la bibliothèque', () => {
  it('liste ceux qui y sont ; aucun sans bibliothèque, ou dans une plus ancienne', () => {
    expect(listBooks(library)).toEqual([
      { id: 'bateau', title: 'Le Bateau', author: 'Un marin', translator: 'Une passagère' },
    ]);
    expect(listBooks(empty)).toEqual([]);
    expect(listBooks(null)).toEqual([]);
  });

  it('nomme l’auteur, et le traducteur s’il y en a un', () => {
    const summary = { title: 'Le Bateau', author: 'Un marin' };
    expect(nameHands({ ...summary, translator: 'Une passagère' })).toBe(
      'Un marin, traduit par Une passagère',
    );
    expect(nameHands({ ...summary, translator: null })).toBe('Un marin');
  });

  it('un livre ou un chapitre absent est dit absent', () => {
    expect(readBook(library, 'bateau')?.parts).toHaveLength(2);
    expect(readBook(library, 'autre')).toBeNull();
    expect(readBook(null, 'bateau')).toBeNull();
    expect(readChapterLines(library, 'bateau', '1.1')).toHaveLength(3);
    expect(readChapterLines(library, 'bateau', '9.9')).toBeNull();
  });
});

describe('Pères de l’Église', () => {
  it('range leurs livres par auteur, du plus ancien au plus récent, sans les autres livres', () => {
    expect(
      listFathers(listBooks(fathers)).map(({ name, books }) => [name, books.map(({ title }) => title)]),
    ).toEqual([
      ['Saint Ancien', ['De l’île']],
      ['Saint Timon du Phare', ['Lettre au port', 'Le Phare']],
    ]);
    expect(listFathers(listBooks(library))).toEqual([]);
  });
});

describe('droits d’un livre', () => {
  it('ce que dit la fiche de sa source : la licence, et ce qui reste à vérifier', () => {
    expect(readBookRights(library, 'bateau')).toEqual({
      license: 'Licence inventée',
      toProve: 'Le nom du port.',
    });
    expect(readBookRights(library, 'autre')).toBeNull();
    expect(readBookRights(empty, 'bateau')).toBeNull();
  });
});

describe('place d’un chapitre dans son livre', () => {
  const book = readBook(library, 'bateau');
  if (book === null) throw new Error('Livre inventé absent.');

  it('le suivant et le précédent passent d’une partie à l’autre', () => {
    expect(findChapter(book, '1.2')).toMatchObject({
      part: { name: 'Partie une' },
      entry: { title: 'Du vent.' },
      previous: '1.1',
      next: '2.0',
    });
    expect(findChapter(book, '1.1')?.previous).toBeNull();
    expect(findChapter(book, '2.1')?.next).toBeNull();
    expect(findChapter(book, '7.1')).toBeNull();
  });

  it('se nomme par sa partie et son numéro, ou par son titre s’il n’a pas de numéro', () => {
    expect(nameChapter(book, '1.2')).toBe('Partie une, chapitre II');
    expect(nameChapter(book, '2.0')).toBe('Partie deux, Appel à la terre');
    expect(nameChapter(book, '7.1')).toBeNull();
  });

  it('une section se dit « partie », et une lettre qui s’ouvre sur son nom ne le dit pas deux fois', () => {
    const letter = readBook(fathers, 'lettre');
    if (letter === null) throw new Error('Lettre inventée absente.');
    expect(nameChapter(letter, '1.1')).toBe('Lettre au port, partie 1');
    expect(nameChapter(letter, '1.0')).toBe('Lettre au port');
    expect(nameNeighbour(letter.parts[0], 'next')).toBe('Partie suivante');
    expect(nameNeighbour(letter.parts[0], 'previous')).toBe('Partie précédente');
    expect(nameNeighbour(book.parts[1], 'next')).toBe('Chapitre suivant');
  });

  it('dans un recueil, une lettre se nomme par son titre', () => {
    const letters = readBook(fathers, 'lettres');
    if (letters === null) throw new Error('Recueil inventé absent.');
    expect(nameChapter(letters, '1.2')).toBe('Lettre au large');
    expect(nameNeighbour(letters.parts[0], 'next')).toBe('Lettre suivante');
  });

  it('un titre long comme un résumé ne tient pas sur une touche : elle dit le numéro', () => {
    const long = `Où l’on voit ${'la mer et encore '.repeat(12)}le vent`;
    const chapters = [
      { id: '1.1', number: 'I', title: 'Du sable' },
      { id: '1.2', number: 'II', title: long },
      { id: '1.3', number: null, title: long },
    ];
    const parts = [{ name: 'La mer', title: '', chapters }];
    expect(isSummaryTitle('Du sable')).toBe(false);
    expect(isSummaryTitle(long)).toBe(true);
    expect(nameChapterButton({ ...book, parts }, '1.1')).toBe('Du sable');
    expect(nameChapterButton({ ...book, parts }, '1.2')).toBe('La mer, chapitre II');
    expect(nameChapterButton({ ...book, parts }, '1.3')).toBe(long);
    expect(nameChapterButton({ ...book, parts }, '1.9')).toBeNull();
  });

  it('une homélie se nomme par son numéro', () => {
    const chapters = [{ id: '1.3', number: 'III', title: 'Sur le vent' }];
    const parts = [{ name: 'La mer', title: '', unit: 'homily' as const, chapters }];
    expect(nameChapter({ ...book, parts }, '1.3')).toBe('La mer, homélie III');
    expect(nameNeighbour(parts[0], 'next')).toBe('Homélie suivante');
    expect(nameNeighbour(parts[0], 'previous')).toBe('Homélie précédente');
  });

  it('une catéchèse aussi', () => {
    const chapters = [{ id: '1.3', number: 'III', title: 'Sur le vent' }];
    const parts = [{ name: 'Les Discours', title: '', unit: 'catechesis' as const, chapters }];
    expect(nameChapter({ ...book, parts }, '1.3')).toBe('Les Discours, catéchèse III');
    expect(nameNeighbour(parts[0], 'next')).toBe('Catéchèse suivante');
  });
});

describe('faute d’impression corrigée par la source', () => {
  it('dit les mots imprimés et les mots corrigés', () => {
    expect(describeMisprint({ printed: 'vant', shown: 'vent' })).toBe('« vant », corrigé en « vent »');
  });

  it('dit ce que la source ajoute ou ôte, et nomme un guillemet', () => {
    expect(describeMisprint({ printed: '', shown: 'XII.' })).toBe('« XII. », ajouté');
    expect(describeMisprint({ printed: 'or,', shown: '' })).toBe('« or, », ôté');
    expect(describeMisprint({ printed: '', shown: '\u00a0»' })).toBe('Un guillemet fermant, ajouté');
    expect(describeMisprint({ printed: '«', shown: ' ' })).toBe('Un guillemet ouvrant, ôté');
  });
});

describe('un passage, loin de son livre', () => {
  const name = (id: string, chapter: string) => {
    const book = readBook(fathers, id);
    return book === null ? null : nameInBook(book, chapter);
  };

  it('dit le livre, la partie et le chapitre', () => {
    expect(name('bateau', '1.2')).toBe('Le Bateau, Partie une, chapitre II');
    expect(name('bateau', '2.0')).toBe('Le Bateau, Partie deux, Appel à la terre');
  });

  it('un livre d’une seule partie ne se dit pas deux fois', () => {
    expect(name('lettre', '1.1')).toBe('Lettre au port, partie 1');
    expect(name('lettre', '1.0')).toBe('Lettre au port');
    expect(name('lettres', '1.2')).toBe('Lettres, Lettre au large');
  });

  it('sans ce chapitre, le livre seul', () => {
    expect(name('bateau', '9.9')).toBe('Le Bateau');
  });

  it('le texte d’un alinéa se lit sans ses marques ; une phrase de Vigilia n’en est pas un', () => {
    expect(readLineText('1. Le bateau est ⟦petit⟧.')).toBe('1. Le bateau est petit.');
    expect(readLineText({ centered: '⟦Voix du phare.⟧' })).toBe('Voix du phare.');
    expect(readLineText({ missing: 'Il manque une page.' })).toBeNull();
    expect(readLineText(undefined)).toBeNull();
  });
});
