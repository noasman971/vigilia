// D'une Bible à l'autre : psaumes de la Vulgate et de l'hébreu, Joël, Malachie. Deux versets ne se tiennent pour le même
// que si les deux chapitres se répondent d'un bout à l'autre : une marque ne va jamais à un autre verset.
import { describe, expect, it } from 'vitest';
import type { BibleId, BookId } from '../../../src/library/library-types.ts';
import {
  findAnswer,
  listAnsweringChapters,
  listSamePlaces,
  matchChapter,
} from '../../../src/screens/bible/chapter-match.ts';
import { createShelf, type Reading } from '../../../src/screens/bible/shelf.ts';
import { createFantasyLibrary, createFantasyPsalter } from './fantasy-bibles.ts';

const shelf = createShelf(createFantasyPsalter(), createFantasyLibrary({ missingBooks: ['tours si'] }));
function get(bible: BibleId): Reading {
  const reading = shelf.find(bible);
  if (reading === null) throw new Error(`Bible d'essai absente : ${bible}.`);
  return reading;
}
const listAnswers = (from: BibleId, to: BibleId, book: BookId, chapter: number) =>
  listAnsweringChapters(get(from).bible, get(to), book, chapter);
const listNumbers = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

/**
 * Table des deux numérotations, écrite à la main d'après l'usage reçu : la Vulgate réunit les psaumes 9 et 10, puis 114 et
 * 115 de l'hébreu, et coupe en deux les psaumes 116 et 147.
 */
function listHebrewPsalms(vulgate: number): readonly number[] {
  if (vulgate === 9) return [9, 10];
  if (vulgate === 113) return [114, 115];
  if (vulgate === 114 || vulgate === 115) return [116];
  if (vulgate === 146 || vulgate === 147) return [147];
  return [vulgate < 9 || vulgate > 147 ? vulgate : vulgate + 1];
}

describe('psaumes', () => {
  it('chacun des 150 psaumes de la Vulgate mène à celui de l’hébreu', () => {
    for (const psalm of listNumbers(150)) {
      expect([psalm, listAnswers('vulgate', 'crampon', 'ps', psalm)]).toEqual([
        psalm,
        listHebrewPsalms(psalm),
      ]);
    }
  });

  it('et chacun des 150 de l’hébreu, à celui ou ceux de la Vulgate', () => {
    for (const hebrew of listNumbers(150)) {
      const expected = listNumbers(150).filter((psalm) => listHebrewPsalms(psalm).includes(hebrew));
      expect([hebrew, listAnswers('crampon', 'vulgate', 'ps', hebrew)]).toEqual([hebrew, expected]);
    }
  });

  it('les Bibles de la Vulgate et le psautier latin ont les mêmes numéros', () => {
    for (const other of ['vulgate', 'tours', 'psalter']) {
      expect(listAnswers('fillion', other, 'ps', 113)).toEqual([113]);
    }
  });
});

describe('Joël et Malachie', () => {
  it.each([
    ['jl', [[1], [2, 3], [4]], [[1], [2], [2], [3]]],
    ['ml', [[1], [2], [3], [3]], [[1], [2], [3, 4]]],
  ] as const)('%s : aucun chapitre ne se perd, dans un sens ni dans l’autre', (book, toHebrew, toVulgate) => {
    expect(toHebrew.map((_, index) => listAnswers('fillion', 'crampon', book, index + 1))).toEqual(toHebrew);
    expect(toVulgate.map((_, index) => listAnswers('crampon', 'fillion', book, index + 1))).toEqual(
      toVulgate,
    );
  });

  it('un livre qu’une Bible n’a pas ne répond pas', () => {
    expect(listAnswers('fillion', 'tours', 'si', 1)).toEqual([]);
    expect(matchChapter(get('fillion'), get('tours'), 'si', 1).chapters).toEqual([]);
    expect(findAnswer(get('fillion'), get('tours'), 'si', 1, 4)).toBeNull();
  });
});

describe('verset à verset, ou chapitre entier', () => {
  const isVerseByVerse = (from: BibleId, to: BibleId, book: BookId, chapter: number) =>
    matchChapter(get(from), get(to), book, chapter).isVerseByVerse;

  it('un chapitre de même longueur se lit verset à verset, même quand son numéro change', () => {
    expect(isVerseByVerse('fillion', 'crampon', 'jn', 3)).toBe(true);
    expect(isVerseByVerse('fillion', 'crampon', 'ps', 109)).toBe(true);
    expect(isVerseByVerse('crampon', 'fillion', 'ps', 110)).toBe(true);
    expect(isVerseByVerse('fillion', 'crampon', 'jl', 3)).toBe(true);
  });

  it('un psaume ou un chapitre coupé en deux, ou réuni à un autre, jamais', () => {
    const psalms = [9, 113, 114, 115, 146, 147].map((psalm) => ['ps', psalm] as const);
    const cut = [...psalms, ['jl', 2], ['ml', 3], ['ml', 4]] as const;
    for (const [book, chapter] of cut) {
      expect([book, chapter, isVerseByVerse('vulgate', 'crampon', book, chapter)]).toEqual([
        book,
        chapter,
        false,
      ]);
    }
  });

  it('même quand la moitié a, par hasard, la longueur du tout', () => {
    // Ps 114 de la Vulgate : 9 versets ; ici, le 116 de l'hébreu n'en a que 9 lui aussi.
    const texts = Object.fromEntries(listNumbers(10).map((verse) => [`crampon ps 116:${verse + 9}`, null]));
    const odd = createShelf(createFantasyPsalter(), createFantasyLibrary({ texts }));
    const [from, to] = [odd.find('vulgate')!, odd.find('crampon')!];
    expect(to.readChapter('ps', 116)).toHaveLength(9);
    expect(matchChapter(from, to, 'ps', 114)).toEqual({ chapters: [116], isVerseByVerse: false });
  });

  it('un chapitre plus court d’un verset, jamais : on ne sait pas lequel manque', () => {
    const odd = createShelf(
      createFantasyPsalter(),
      createFantasyLibrary({ texts: { 'tours jn 3:36': null } }),
    );
    const match = matchChapter(odd.find('fillion')!, odd.find('tours')!, 'jn', 3);
    expect(match).toEqual({ chapters: [3], isVerseByVerse: false });
  });

  it('un chapitre de même longueur, mais coupé autrement au milieu, jamais non plus, dans les deux sens', () => {
    expect(isVerseByVerse('fillion', 'crampon', 'ct', 6)).toBe(false);
    expect(isVerseByVerse('crampon', 'tours', 'ct', 6)).toBe(false);
    // Ps 129 de la Vulgate, 130 de l'hébreu.
    expect(isVerseByVerse('vulgate', 'crampon', 'ps', 129)).toBe(false);
    expect(isVerseByVerse('crampon', 'vulgate', 'ps', 130)).toBe(false);
    expect(isVerseByVerse('fillion', 'tours', 'ac', 8)).toBe(false);
    expect(isVerseByVerse('tours', 'crampon', 'ac', 8)).toBe(false);
    // Entre Bibles qui le coupent de même, rien ne change.
    expect(isVerseByVerse('fillion', 'tours', 'ct', 6)).toBe(true);
    expect(isVerseByVerse('fillion', 'crampon', 'ac', 8)).toBe(true);
  });
});

describe('reprendre la lecture au même verset', () => {
  /** Chapitres coupés autrement, et leurs versets, dans l'ordre : ceux de la Vulgate, puis ceux de l'hébreu. */
  it.each([
    ['le psaume 9', 'ps', [9], [9, 10]],
    ['le psaume 113', 'ps', [113], [114, 115]],
    ['les psaumes 114 et 115', 'ps', [114, 115], [116]],
    ['les psaumes 146 et 147', 'ps', [146, 147], [147]],
    ['Joël 2', 'jl', [2], [2, 3]],
    ['Malachie 3 et 4', 'ml', [3, 4], [3]],
    ['le Miserere', 'ps', [50], [51]],
  ] as const)(
    '%s : chaque verset retrouve le sien, à l’aller comme au retour',
    (_name, book, vulgate, hebrew) => {
      const list = (bible: BibleId, chapters: readonly number[]) =>
        chapters.flatMap((chapter) =>
          get(bible)
            .readChapter(book, chapter)
            .map(({ number }) => ({ chapter, verse: number })),
        );
      const [here, there] = [list('fillion', vulgate), list('crampon', hebrew)];
      expect(here).toHaveLength(there.length);
      const follow = (from: BibleId, to: BibleId, { chapter, verse }: (typeof here)[number]) => {
        const answer = findAnswer(get(from), get(to), book, chapter, verse);
        return answer && { chapter: answer.chapter, verse: answer.verse ?? 1 };
      };
      expect(here.map((place) => follow('fillion', 'crampon', place))).toEqual(there);
      expect(there.map((place) => follow('crampon', 'fillion', place))).toEqual(here);
    },
  );

  it('en haut d’une page, on reste en haut', () => {
    expect(findAnswer(get('fillion'), get('crampon'), 'ps', 9, null)).toEqual({ chapter: 9, verse: null });
    expect(findAnswer(get('fillion'), get('tours'), 'jn', 3, null)).toEqual({ chapter: 3, verse: null });
  });
});

describe('endroits où une marque vaut', () => {
  const list = (bible: BibleId, book: BookId, chapter: number, marked: readonly BibleId[]) => {
    const { verses, chapter: whole } = listSamePlaces(shelf, get(bible), book, chapter, new Set(marked));
    const name = (places: typeof verses) => places.map((place) => `${place.bible} ${place.chapter}`);
    return { verses: name(verses), chapter: name(whole) };
  };

  it('le chapitre qu’on lit vient toujours en tête, même sans marque', () => {
    expect(list('tours', 'jn', 3, [])).toEqual({ verses: ['tours 3'], chapter: ['tours 3'] });
  });

  it('une marque de Fillion vaut dans la Crampon, au bon numéro', () => {
    expect(list('crampon', 'ps', 110, ['fillion'])).toEqual({
      ...{ verses: ['crampon 110', 'fillion 109'], chapter: ['crampon 110', 'fillion 109'] },
    });
  });

  it('un chapitre coupé autrement garde ses signets, pas ses surlignages', () => {
    expect(list('crampon', 'ct', 6, ['fillion'])).toEqual({
      ...{ verses: ['crampon 6'], chapter: ['crampon 6', 'fillion 6'] },
    });
  });

  it('un psaume que l’autre Bible coupe en deux n’en reçoit ni l’un ni l’autre', () => {
    expect(list('fillion', 'ps', 9, ['crampon'])).toEqual({ verses: ['fillion 9'], chapter: ['fillion 9'] });
  });

  it('une marque du psautier latin vaut dans la Vulgate, si le psaume finit au même verset', () => {
    expect(list('vulgate', 'ps', 109, ['psalter']).verses).toEqual(['vulgate 109', 'psalter 109']);
    // Le psautier de fantaisie n'a que trois versets au psaume 22 : la Vulgate en a six.
    expect(list('vulgate', 'ps', 22, ['psalter']).verses).toEqual(['vulgate 22']);
  });
});
