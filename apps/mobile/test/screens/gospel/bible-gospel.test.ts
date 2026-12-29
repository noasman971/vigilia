// L'évangile du jour dans une Bible française : les bons versets, tous là, et la Bible qui les donne. Versets inventés.
import { describe, expect, it } from 'vitest';
import type { BibleVerse } from '../../../src/library/library-types.ts';
import { describeGospelPlace } from '../../../src/liturgy/gospel-name.ts';
import {
  findBibleGospel,
  findFirstVerse,
  listFrenchBibles,
  readVerseRanges,
} from '../../../src/screens/gospel/bible-gospel.ts';
import type { Reading } from '../../../src/screens/bible/shelf.ts';

type Chapters = Readonly<Record<string, readonly BibleVerse[]>>;

const listVerses = (count: number, ends: readonly number[] = []): readonly BibleVerse[] =>
  Array.from({ length: count }, (_, index) => ({
    ...{ number: index + 1, text: `v${index + 1}`, endsParagraph: ends.includes(index + 1) },
  }));

const createReading = (id: string, chapters: Chapters, language: 'fr' | 'la' = 'fr'): Reading => ({
  bible: { id, name: `Bible ${id}`, detail: '', language, psalmNumbering: 'vulgate', credit: '' },
  books: [],
  countChapters: () => 0,
  readChapter: (book, chapter) => chapters[`${book} ${chapter}`] ?? [],
  listCandidates: () => [],
});

const find = (latin: string, ...readings: readonly Reading[]) =>
  findBibleGospel(readings, describeGospelPlace(latin)!);

describe('readVerseRanges', () => {
  it.each([
    ['Luc 2:21', [[2, 21, 21]]],
    ['Joannes 21:1-14', [[21, 1, 14]]],
    ['Luc. 24, 36-47', [[24, 36, 47]]],
    ['Matt 5:43-48; 6:1-4', [[5, 43, 48], [6, 1, 4]]], // prettier-ignore
    ['Marc 14:32-72; 15, 1-46', [[14, 32, 72], [15, 1, 46]]], // prettier-ignore
  ] as const)('%s', (latin, expected) => {
    const ranges = readVerseRanges(describeGospelPlace(latin)!.reference);
    expect(ranges?.map(({ chapter, first, last }) => [chapter, first, last])).toEqual(expected);
  });

  it('une plage à l’envers, ou une forme inconnue, ne se devine pas', () => {
    expect(readVerseRanges('Saint Jean 21, 15-10')).toBeNull();
    expect(readVerseRanges('Saint Jean 21, 15 et suivants')).toBeNull();
  });
});

describe('findBibleGospel', () => {
  it('rend les versets demandés, en alinéas, et la Bible qui les donne', () => {
    const fillion = createReading('fillion', { 'mt 5': listVerses(48, [44]), 'mt 6': listVerses(34) });
    expect(find('Matt 5:43-48; 6:1-2', fillion)).toEqual({
      bible: fillion.bible,
      paragraphs: ['v43 v44', 'v45 v46 v47 v48', 'v1 v2'],
    });
  });

  it('un verset absent : cette Bible ne sert pas, la suivante si', () => {
    const torn = createReading('torn', { 'lc 2': listVerses(52).filter(({ number }) => number !== 35) });
    const whole = createReading('whole', { 'lc 2': listVerses(52) });
    expect(find('Luc 2:33-40', torn)).toBeNull();
    expect(find('Luc 2:33-40', torn, whole)?.bible.id).toBe('whole');
    expect(find('Luc 2:33-40')).toBeNull();
  });

  it('un chapitre coupé autrement que dans la Vulgate donnerait d’autres versets : il ne sert pas', () => {
    expect(find('Joannes 6:44-52', createReading('greek', { 'jn 6': listVerses(71) }))).toBeNull();
    expect(find('Joannes 6:44-52', createReading('latin', { 'jn 6': listVerses(72) }))).not.toBeNull();
  });
});

describe('findFirstVerse', () => {
  const findFirst = (latin: string, ...readings: readonly Reading[]) =>
    findFirstVerse(readings, describeGospelPlace(latin)!);

  it('le premier verset entier, sa référence et sa Bible', () => {
    const fillion = createReading('fillion', { 'mt 5': listVerses(48, [43]), 'mt 6': listVerses(34) });
    expect(findFirst('Matt 5:43-48; 6:1-4', fillion)).toEqual({
      ...{ bible: fillion.bible, reference: 'Saint Matthieu 5, 43', text: 'v43' },
    });
    expect(findFirst('Matt 5:43', fillion)?.reference).toBe('Saint Matthieu 5, 43');
  });

  it('la même Bible que l’évangile entier : un passage incomplet ne donne pas son premier verset', () => {
    const torn = createReading('torn', { 'lc 2': listVerses(52).filter(({ number }) => number !== 35) });
    const whole = createReading('whole', { 'lc 2': listVerses(52) });
    expect(findFirst('Luc 2:33-40', torn)).toBeNull();
    expect(findFirst('Luc 2:33-40', torn, whole)?.bible.id).toBe('whole');
    expect(findFirst('Luc 2:33-40')).toBeNull();
  });
});

it('la Bible française du lecteur passe d’abord ; une Bible latine ne sert jamais ici', () => {
  const [vulgate, fillion, tours] = [
    ...[createReading('vulgate', {}, 'la'), createReading('fillion', {}), createReading('tours', {})],
  ] as const;
  const list = (chosen: string | null) =>
    listFrenchBibles([vulgate!, fillion!, tours!], chosen).map(({ bible }) => bible.id);
  expect(list(null)).toEqual(['fillion', 'tours']);
  expect(list('tours')).toEqual(['tours', 'fillion']);
  expect(list('vulgate')).toEqual(['fillion', 'tours']);
});
