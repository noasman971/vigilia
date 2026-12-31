// Renvois d'un chapitre de la Bible, aux numéros de la Bible qu'on lit. Bibles, livres et tables inventés.
import { describe, expect, it } from 'vitest';
import type { MassReading } from '@vigilia/content-schema';
import { listFathersOnChapter, listMassesOnChapter } from '../../src/links/chapter-links.ts';
import { listBooksOnGospel } from '../../src/links/gospel-books.ts';
import { noteMassDays, sortMasses, type MassDay } from '../../src/links/mass-days.ts';
import { readMassReference } from '../../src/links/mass-reference.ts';
import { createShelf } from '../../src/screens/bible/shelf.ts';
import { createFantasyLibrary, createFantasyPsalter } from '../screens/bible/fantasy-bibles.ts';

const shelf = createShelf(createFantasyPsalter(), createFantasyLibrary());
const open = (bible: string, book: string, chapter: number) => {
  const reading = shelf.find(bible);
  if (reading === null) throw new Error(`Bible d'essai absente : ${bible}.`);
  return { reading, book: { id: book }, chapter };
};
const createTables = (tables: Readonly<Record<string, unknown>>) => ({
  readDocument: (name: string) => tables[name] ?? null,
});

const PSALM = {
  comments: [],
  citations: [
    ['bateau', '1.2', 4, 30, 5, 6],
    ['bateau', '1.1', 0, 12, 2, 2],
  ],
};

describe('livres qui citent un chapitre', () => {
  const library = createTables({ 'links/bible/ps/22': PSALM, 'links/bible/ps/9': PSALM });
  const list = (bible: string, chapter: number) =>
    listFathersOnChapter(library, shelf, open(bible, 'ps', chapter));

  it('à la Vulgate, ses numéros, dans l’ordre des versets', () => {
    const { citations } = list('fillion', 22);
    expect(citations).toEqual([
      { book: 'bateau', chapter: '1.1', line: 0, start: 12, verses: [2] },
      { book: 'bateau', chapter: '1.2', line: 4, start: 30, verses: [5, 6] },
    ]);
  });

  it('dans une Bible aux numéros de l’hébreu, le psaume qui répond, et lui seul', () => {
    expect(list('crampon', 23).citations.map(({ chapter }) => chapter)).toEqual(['1.1', '1.2']);
    expect(list('crampon', 22).citations).toEqual([]);
  });

  it('un psaume coupé en deux : chaque passage est du côté où il se lit', () => {
    const places = [9, 10].flatMap((chapter) => list('crampon', chapter).citations);
    expect(places.map(({ chapter }) => chapter).sort()).toEqual(['1.1', '1.2']);
  });

  it('sans la base des livres, ou sans table : rien', () => {
    const nothing = { comments: [], citations: [] };
    expect(listFathersOnChapter(null, shelf, open('fillion', 'ps', 22))).toEqual(nothing);
    expect(list('fillion', 23)).toEqual(nothing);
  });
});

describe('messes d’un chapitre', () => {
  const readings: readonly MassReading[] = [
    ['Sancti/01-02', 'Introitus', 2, 2],
    ['Sancti/01-02', 'Introitus', 5, 5],
    ['Sancti/01-02', 'Evangelium', 1, 3],
    ['Tempora/Adv1-0', 'Graduale', 4, 4],
    ['Sancti/02-29', 'Lectio', null, null],
  ];
  const masses = listMassesOnChapter(
    createTables({ 'links/mass/mt/5': { readings } }),
    shelf,
    open('fillion', 'mt', 5),
  );

  it('une ligne par messe, ses versets ensemble', () => {
    expect(masses.map(({ file }) => file)).toEqual(['Sancti/01-02', 'Tempora/Adv1-0', 'Sancti/02-29']);
    expect(masses[0]?.parts).toEqual([
      { part: 'Introitus', verses: [2, 5] },
      { part: 'Evangelium', verses: [1, 2, 3] },
    ]);
    expect(masses[2]?.parts).toEqual([{ part: 'Lectio', verses: [] }]);
  });

  it('l’épître et l’évangile d’abord ; la plus proche en tête, celles sans jour à la fin', () => {
    const days = new Map<string, MassDay>();
    noteMassDays(days, '2027-01-02', [{ massNumber: 0, file: 'Sancti/01-02' }]);
    noteMassDays(days, '2027-01-03', [
      { massNumber: 1, file: 'Sancti/01-02' },
      { massNumber: 2, file: null },
    ]);
    const { readings: first, others } = sortMasses([...masses].reverse(), days);
    expect(first.map(({ file, day }) => [file, day?.date])).toEqual([
      ['Sancti/01-02', '2027-01-02'],
      ['Sancti/02-29', undefined],
    ]);
    expect(first[0]?.parts.map(({ part }) => part)).toEqual(['Evangelium', 'Introitus']);
    expect(others.map(({ file }) => file)).toEqual(['Tempora/Adv1-0']);
  });
});

describe('livres sur l’évangile du jour', () => {
  const comments = { book: 'mt', from: [5, 17], to: [5, 26] };
  const library = createTables({
    'links/bible/mt/5': {
      comments: [
        ['bateau', '1.1'],
        ['bateau', '1.2'],
      ],
      citations: [],
    },
    'links/book/bateau/1.1': { references: [], comments },
    'links/book/bateau/1.2': { references: [], comments: { ...comments, from: [5, 27], to: null } },
  });
  const list = (reference: string) =>
    listBooksOnGospel(library, { book: 'mt', reference }).map(({ chapter }) => chapter);

  it.each([
    ['Saint Matthieu 5, 20-24', ['1.1']],
    ['Saint Matthieu 5, 1-17', ['1.1']],
    ['Saint Matthieu 5, 1-16', []],
    ['Saint Matthieu 5, 25-30', ['1.1', '1.2']],
    ['Saint Matthieu 5, 28-30', []],
    ['Saint Matthieu 6, 1-3', []],
  ])('%s', (reference, chapters) => expect(list(reference)).toEqual(chapters));
});

it('la référence d’un texte de la messe : le premier passage, ou rien', () => {
  expect(readMassReference('Gal 4:1-7')).toMatchObject({ book: 'ga', chapter: 4, verse: 1, lastVerse: 7 });
  expect(readMassReference('Isa 60:6; 60:1')).toMatchObject({ book: 'is', chapter: 60, verse: 6 });
  expect(readMassReference('4 Esdr 2:34-35')).toBeNull();
  expect(readMassReference('Sedulius')).toBeNull();
});
