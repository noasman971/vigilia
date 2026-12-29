// Les Bibles à lire : celles de la bibliothèque, ou le psautier latin tant qu'elle manque.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Library } from '../../../src/library/library-types.ts';
import { createShelf, selectReading } from '../../../src/screens/bible/shelf.ts';
import { nameVersion, nameVersions } from '../../../src/screens/bible/version-name.ts';
import { createFantasyLibrary, createFantasyPsalter } from './fantasy-bibles.ts';

const psalter = createFantasyPsalter();
const listOffered = (library: Library | null) =>
  createShelf(psalter, library).offered.map(({ bible }) => bible.id);

describe('versions à choisir', () => {
  it('les quatre Bibles, dans l’ordre de la bibliothèque ; le psautier latin n’est plus une version', () => {
    expect(listOffered(createFantasyLibrary())).toEqual(['fillion', 'vulgate', 'tours', 'crampon']);
  });

  it('la bibliothèque publique n’a que la Crampon', () => {
    expect(listOffered(createFantasyLibrary({ bibles: ['crampon'] }))).toEqual(['crampon']);
  });

  it('sans bibliothèque, le psautier latin seul', () => {
    expect(listOffered(null)).toEqual(['psalter']);
  });

  it('une marque posée au psautier latin s’ouvre encore quand les Bibles sont là', () => {
    const shelf = createShelf(psalter, createFantasyLibrary());
    expect(shelf.find('psalter')?.bible.name).toBe('Psautier latin');
    expect(shelf.find(null)).toBeNull();
    expect(shelf.find('inconnue')).toBeNull();
  });
});

describe('Bible lue', () => {
  const choose = (library: Library | null, chosen: string | null) =>
    selectReading(createShelf(psalter, library), chosen).bible.id;

  it('celle du lecteur ; sans choix, la Bible Fillion ; sans elle, la première', () => {
    expect(choose(createFantasyLibrary(), 'tours')).toBe('tours');
    expect(choose(createFantasyLibrary(), null)).toBe('fillion');
    expect(choose(createFantasyLibrary({ bibles: ['tours', 'crampon'] }), null)).toBe('tours');
  });

  it('sa Bible n’est plus là : la suivante, jamais une page vide', () => {
    expect(choose(createFantasyLibrary({ bibles: ['crampon'] }), 'fillion')).toBe('crampon');
    expect(choose(createFantasyLibrary(), 'psalter')).toBe('fillion');
    expect(choose(null, 'fillion')).toBe('psalter');
  });
});

describe('noms courts', () => {
  it('« Bible » ne se répète pas ; les deux noms restent d’un seul tenant', () => {
    const { offered } = createShelf(psalter, createFantasyLibrary());
    expect(offered.map(({ bible }) => nameVersion(bible))).toEqual([
      'Fillion',
      'Vulgate',
      'Tours',
      'Crampon',
    ]);
    expect(nameVersions(offered[0].bible, null)).toBe('Fillion');
    const both = nameVersions(offered[0].bible, offered[1]!.bible);
    expect(both.normalize('NFKC')).toBe('Fillion et Vulgate');
    expect(both).not.toContain(' ');
  });
});

describe('alinéas', () => {
  const ends = ['vulgate jn 3:15', 'vulgate jn 3:21', 'vulgate jl 2:10', 'vulgate lc 1:4', 'tours lc 1:9'];
  const shelf = createShelf(psalter, createFantasyLibrary({ paragraphEnds: ends }));
  const listEnds = (bible: string, book: string, chapter: number) =>
    shelf
      .find(bible)!
      .readChapter(book, chapter)
      .filter(({ endsParagraph }) => endsParagraph)
      .map(({ number }) => number);

  it('une Bible française sans alinéa prend ceux de l’édition latine', () => {
    expect(listEnds('fillion', 'jn', 3)).toEqual([15, 21]);
    expect(listEnds('crampon', 'jn', 3)).toEqual([15, 21]);
  });

  it('garde les siens si elle en a, et n’en prend pas d’un chapitre coupé autrement', () => {
    expect(listEnds('tours', 'lc', 1)).toEqual([9]);
    expect(listEnds('fillion', 'jl', 2)).toEqual([10]);
    expect(listEnds('crampon', 'jl', 2)).toEqual([]);
  });

  it('n’y change aucun verset', () => {
    const texts = shelf
      .find('fillion')!
      .readChapter('jn', 3)
      .map(({ number, text }) => `${number} ${text}`);
    expect(texts).toHaveLength(36);
    expect(texts[15]).toBe('16 Verset 16 de jn 3, fillion.');
  });
});

describe('une base abîmée', () => {
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  it('un chapitre illisible se lit vide : l’app ne s’arrête pas', () => {
    const library = createFantasyLibrary();
    const broken: Library = {
      ...library,
      readChapter: () => {
        throw new Error('page abîmée');
      },
    };
    const reading = selectReading(createShelf(psalter, broken), null);
    expect(reading.readChapter('jn', 3)).toEqual([]);
    expect(reading.countChapters('jn')).toBe(3);
  });
});
