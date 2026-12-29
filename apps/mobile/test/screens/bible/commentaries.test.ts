// Commentaires : qui l'icône ouvre, le verset qu'elle suit, le passage où un verset mène, et les mots qui le disent.
import { describe, expect, it } from 'vitest';
import { COMMENTATORS, type Commentator } from '../../../src/companion/diary.ts';
import type { Library } from '../../../src/library/library-types.ts';
import {
  describeMark,
  describeOtherNumbers,
  describePassage,
  describeSilence,
  listMarks,
} from '../../../src/screens/bible/comment-marks.ts';
import { layoutCitations } from '../../../src/screens/bible/commentary-text.ts';
import {
  chooseIntroducer,
  chooseOpened,
  findCommentaryChapter,
  findPassage,
  hasCommentaries,
  listCommentators,
  readCommentatorName,
} from '../../../src/screens/bible/commentators.ts';
import { createShelf, type ReadVerse } from '../../../src/screens/bible/shelf.ts';
import {
  createFantasyLibrary,
  createFantasyPsalter,
  describeVerse,
  type FantasyOptions,
} from './fantasy-bibles.ts';
import { FANTASY_COMMENTARIES, FATHERS_ON_JOHN, WITHOUT_FATHERS } from './fantasy-commentaries.ts';

const makeVerses = (numbers: readonly number[]): readonly ReadVerse[] =>
  numbers.map((number) => ({ number, text: `verset ${number}`, endsParagraph: false }));
const upTo = (last: number) => Array.from({ length: last }, (_, index) => index + 1);
const john = makeVerses(upTo(25));

describe('icônes d’un chapitre', () => {
  it('chez les Pères : après le dernier verset du passage, avec le nombre de citations nommées', () => {
    expect([...listMarks(FATHERS_ON_JOHN, 'peres', john)]).toEqual([
      // Trois alinéas, dont un sans nom : ce sont les mots du verset, pas une citation.
      [3, { first: 1, last: 3, count: 2 }],
      [4, { first: 4, last: 4, count: 1 }],
      [25, { first: 5, last: 25, count: 20 }],
    ]);
  });

  it('l’icône la plus proche après un verset est toujours celle de son passage', () => {
    const marks = [...listMarks(FATHERS_ON_JOHN, 'peres', john)];
    for (const { number } of john) {
      const [, nearest] = marks.find(([at]) => at >= number)!;
      const { first, last } = findPassage(FATHERS_ON_JOHN, 'peres', number, 25);
      expect([number, nearest]).toEqual([number, expect.objectContaining({ first, last })]);
    }
  });

  it('un verset que cette Bible n’a pas : le dernier du passage qu’elle a, sinon aucune icône', () => {
    const verses = makeVerses([1, 2, 5, 6]);
    expect([...listMarks(FATHERS_ON_JOHN, 'peres', verses).keys()]).toEqual([2, 6]);
  });

  it('les autres commentateurs n’ont pas de nombre ; une note de Crampon suit son seul verset', () => {
    const notes = { 3: [['', 'Une.']], 7: [['', 'Deux.']] } as const;
    expect([...listMarks(notes, 'crampon', john)]).toEqual([
      [3, { first: 3, last: 3, count: 0 }],
      [7, { first: 7, last: 7, count: 0 }],
    ]);
    expect([...listMarks(notes, 'fillion', john).keys()]).toEqual([6, 25]);
  });

  it('sans commentaire de ce chapitre, aucune', () => {
    expect(listMarks(null, 'peres', john).size).toBe(0);
  });
});

describe('passage où mène un verset', () => {
  it.each([
    [1, { first: 1, last: 3, at: 1, previous: null, next: 4 }],
    [2, { first: 1, last: 3, at: 1, previous: null, next: 4 }],
    [4, { first: 4, last: 4, at: 4, previous: 1, next: 5 }],
    [19, { first: 5, last: 25, at: 5, previous: 4, next: null }],
  ])('le verset %i, chez les Pères', (verse, passage) => {
    expect(findPassage(FATHERS_ON_JOHN, 'peres', verse, 25)).toEqual(passage);
  });

  it('un commentateur verset par verset : rien sur les autres, mais ses voisins', () => {
    const notes = { 3: [['', 'Une.']], 7: [['', 'Deux.']] } as const;
    expect(findPassage(notes, 'crampon', 5, 25)).toEqual({
      first: 5,
      last: 5,
      at: null,
      previous: 3,
      next: 7,
    });
  });

  it('sans aucune note, le verset seul, même chez un commentateur qui explique des passages', () => {
    expect(findPassage(null, 'fillion', 5, 25)).toEqual({
      ...{ first: 5, last: 5, at: null },
      ...{ previous: null, next: null },
    });
  });
});

describe('chapitre d’un commentaire, d’une Bible à l’autre', () => {
  const makeShelf = (options?: FantasyOptions) =>
    createShelf(createFantasyPsalter(), createFantasyLibrary(options));
  const shelf = makeShelf();
  const find = (bible: string, book: string, chapter: number, commentator: Commentator = 'fillion') =>
    findCommentaryChapter(shelf, commentator, { bible, book, chapter });

  it.each([
    ['le psaume 23 de l’hébreu est commenté au psaume 22', 'crampon', 'ps', 23, 22],
    ['et le psaume 110, au psaume 109', 'crampon', 'ps', 110, 109],
    ['Joël 4 de l’hébreu, à Joël 3', 'crampon', 'jl', 4, 3],
    ['un chapitre au même numéro partout', 'crampon', 'jn', 2, 2],
    ['une Bible aux numéros de la Vulgate garde le sien', 'vulgate', 'ps', 22, 22],
  ])('%s', (_name, bible, book, chapter, expected) => {
    expect(find(bible, book, chapter)).toBe(expected);
  });

  it.each([
    ['un psaume que l’hébreu coupe en deux', 'ps', 10],
    ['un psaume qui en réunit deux', 'ps', 147],
    ['un chapitre fait de la fin d’un autre', 'jl', 3],
    ['un chapitre qui en réunit deux', 'ml', 3],
  ])('%s : aucun, plutôt qu’un faux', (_name, book, chapter) => {
    expect(find('crampon', book, chapter)).toBeNull();
  });

  it('un chapitre qu’une Bible coupe autrement que celle du commentaire : aucun ; dans la sienne, toujours le sien', () => {
    const cut = makeShelf({ texts: { [describeVerse('tours', 'jn', 2, 25)]: null } });
    const inTours = { bible: 'tours', book: 'jn', chapter: 2 };
    expect(findCommentaryChapter(cut, 'fillion', inTours)).toBeNull();
    expect(findCommentaryChapter(cut, 'peres', inTours)).toBeNull();
    expect(findCommentaryChapter(cut, 'tours', inTours)).toBe(2);
  });

  it('la Bible du commentaire manque : la première aux numéros de la Vulgate en tient lieu', () => {
    const hebrew = { bible: 'crampon', book: 'jl', chapter: 4 };
    expect(findCommentaryChapter(makeShelf({ bibles: ['tours', 'crampon'] }), 'fillion', hebrew)).toBe(3);
    // Aucune : rien ne dit quel verset répond.
    expect(findCommentaryChapter(makeShelf({ bibles: ['crampon'] }), 'fillion', hebrew)).toBeNull();
  });

  it('sans Bible nommée, les numéros sont ceux de la Vulgate', () => {
    expect(findCommentaryChapter(shelf, 'peres', { book: 'jn', chapter: 2 })).toBe(2);
    expect(findCommentaryChapter(null, 'peres', { bible: 'crampon', book: 'ps', chapter: 23 })).toBe(23);
  });
});

describe('commentateur', () => {
  const whole = createFantasyLibrary({ documents: FANTASY_COMMENTARIES });
  const withoutFathers = createFantasyLibrary({ documents: WITHOUT_FATHERS });
  const bare = createFantasyLibrary();
  const CHOICES: readonly (Commentator | null)[] = [...COMMENTATORS, null];

  it('dans un évangile, l’icône ouvre les Pères, quel que soit le réglage', () => {
    expect(CHOICES.map((chosen) => chooseOpened(whole, chosen, 'jn'))).toEqual(CHOICES.map(() => 'peres'));
  });

  it.each<[string, Library | null, Commentator | null, string, Commentator | null]>([
    ['ailleurs, celui du réglage', whole, 'crampon', 'ps', 'crampon'],
    ['les Pères ne parlent pas des psaumes', whole, 'peres', 'ps', 'fillion'],
    ['un commentateur que la bibliothèque n’a pas', whole, 'vigouroux', 'ps', 'fillion'],
    ['un évangile sans les Pères', withoutFathers, 'fillion', 'jn', 'fillion'],
    ['un livre sans commentaire', whole, 'fillion', 'gn', null],
    ['une bibliothèque sans commentaire', bare, 'fillion', 'jn', null],
    ['sans bibliothèque', null, 'fillion', 'jn', null],
  ])('%s', (_name, library, chosen, book, expected) => {
    expect(chooseOpened(library, chosen, book)).toBe(expected);
  });

  it('la feuille ne propose que ceux qui parlent du livre, les Pères d’abord', () => {
    expect(listCommentators(whole, 'jn')).toEqual(['peres', 'fillion', 'crampon']);
    expect(listCommentators(whole, 'ps')).toEqual(['fillion', 'crampon']);
    expect(listCommentators(bare, 'jn')).toEqual([]);
  });

  it('l’introduction est celle du réglage, s’il en a écrit une', () => {
    expect(chooseIntroducer(whole, 'fillion', 'jn')).toBe('fillion');
    expect(chooseIntroducer(whole, 'peres', 'jn')).toBe('peres');
    // Crampon n'en a pas ici : celle des Pères, que l'icône ouvre.
    expect(chooseIntroducer(whole, 'crampon', 'jn')).toBe('peres');
    expect(chooseIntroducer(whole, 'crampon', 'ps')).toBeNull();
    expect(chooseIntroducer(bare, 'fillion', 'jn')).toBeNull();
  });

  it('les seuls Pères suffisent pour que la Bible ait des commentaires', () => {
    const fathers = Object.entries(FANTASY_COMMENTARIES).filter(([name]) => name.includes('/peres/'));
    expect(hasCommentaries(createFantasyLibrary({ documents: Object.fromEntries(fathers) }))).toBe(true);
    expect(hasCommentaries(bare)).toBe(false);
  });

  it('un nom d’adresse inconnu n’en est pas un', () => {
    expect(['peres', 'inconnu', undefined].map(readCommentatorName)).toEqual(['peres', null, null]);
  });
});

describe('mots', () => {
  it.each([
    [{ first: 1, last: 3, count: 28 }, 'Versets 1 à 3 : 28 citations des Pères'],
    [{ first: 4, last: 4, count: 1 }, 'Verset 4 : une citation des Pères'],
    [{ first: 4, last: 4, count: 0 }, 'Commentaire du verset 4'],
    [{ first: 5, last: 9, count: 0 }, 'Commentaire des versets 5 à 9'],
  ])('icône %j', (mark, words) => {
    expect(describeMark(mark)).toBe(words);
  });

  it('un passage de plusieurs versets se dit commenté d’un coup', () => {
    expect(describePassage('peres', { first: 1, last: 3 }, 28)).toBe(
      'La Chaîne d’or commente ensemble les versets 1 à 3 : 28 citations.',
    );
    expect(describePassage('peres', { first: 4, last: 4 }, 1)).toBe(
      'La Chaîne d’or commente le verset 4 : une citation.',
    );
    expect(describePassage('tours', { first: 4, last: 4 }, 0)).toBe(
      'Bourassé et Janvier commentent le verset 4.',
    );
  });

  it('deux auteurs se taisent au pluriel', () => {
    expect(describeSilence('crampon')).toBe('Le chanoine Crampon ne dit rien sur ce verset.');
    expect(describeSilence('tours')).toBe('Bourassé et Janvier ne disent rien sur ce verset.');
  });

  it('un chapitre aux autres numéros se dit, sans prétendre que rien n’est écrit', () => {
    expect(describeOtherNumbers('peres')).toBe(
      'La Chaîne d’or suit d’autres numéros de versets dans ce chapitre.',
    );
    expect(describeOtherNumbers('tours')).toBe(
      'Bourassé et Janvier suivent d’autres numéros de versets dans ce chapitre.',
    );
  });
});

describe('citations', () => {
  it('chacune garde son nom et son ouvrage ; sans nom, rien n’est deviné', () => {
    const citations = layoutCitations([
      ['Père Aîné', 'Livre inventé', 'Parole ⟦inventée⟧.'],
      ['Père Aîné', '', 'Autre parole.'],
      ['', '', 'Sans nom.'],
    ]);
    expect(citations.map(({ author, work }) => [author, work])).toEqual([
      ['Père Aîné', 'Livre inventé'],
      ['Père Aîné', ''],
      ['', ''],
    ]);
    expect(citations[0]?.paragraphs).toEqual([
      [
        { kind: 'text', text: 'Parole ' },
        { kind: 'italic', text: 'inventée' },
        { kind: 'text', text: '.' },
      ],
    ]);
  });

  /** Nom et alinéas de chaque citation. */
  const listCards = (notes: Parameters<typeof layoutCitations>[0]) =>
    layoutCitations(notes).map(({ author, paragraphs }) => [
      author,
      ...paragraphs.map((pieces) => pieces.map(({ text }) => text).join('')),
    ]);

  it('un alinéa sans nom qui suit une phrase coupée reste dans la carte de son auteur, et ainsi de suite', () => {
    expect(
      listCards([
        ['Père Aîné', '', 'Une phrase coupée,'],
        ['', '', 'Sa suite, ⟦coupée aussi⟧'],
        ['', '', 'Puis sa fin.'],
        ['', '', 'Un alinéa à part.'],
        ['Père Cadet', '', 'Autre parole coupée ;'],
        ['Père Aîné', '', 'Un autre nom.'],
      ]),
    ).toEqual([
      ['Père Aîné', 'Une phrase coupée,', 'Sa suite, coupée aussi', 'Puis sa fin.'],
      ['', 'Un alinéa à part.'],
      ['Père Cadet', 'Autre parole coupée\u00a0;'],
      ['Père Aîné', 'Un autre nom.'],
    ]);
  });

  it.each([
    ['une phrase finie', 'Une phrase finie !', 'Un alinéa.'],
    ['une référence entre parenthèses', 'Une phrase (Livre inventé, 3)', 'Un alinéa.'],
    ['deux points', 'Il est écrit :', 'Un alinéa.'],
    ['les mots de l’Évangile, entre guillemets', 'Une phrase coupée,', '« Mots inventés du verset. »'],
  ])('dans le doute, rien ne se rattache : %s', (_name, before, after) => {
    expect(
      layoutCitations([
        ['Père Aîné', '', before],
        ['', '', after],
      ]),
    ).toHaveLength(2);
  });
});
