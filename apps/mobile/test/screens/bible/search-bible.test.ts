// Recherche de mots : les mêmes versets qu'une lecture mot à mot, ni un de plus ni un de moins ; chaque livre lu une fois, et
// rien de lu en trop quand on l'abandonne.
import { describe, expect, it, vi } from 'vitest';
import type { BibleId } from '../../../src/library/library-types.ts';
import { openSearchedBible, prepareBible, searchBible } from '../../../src/screens/bible/search-bible.ts';
import { markWords, readSearchedWords } from '../../../src/search/word-match.ts';
import { createShelf, type Reading } from '../../../src/screens/bible/shelf.ts';
import { createFantasyLibrary, createFantasyPsalter, describeVerse } from './fantasy-bibles.ts';
import { createNaiveSearch } from './naive-search.ts';

/** Mots de fantaisie : accents, ligatures, élisions, majuscules, traits d'union, mots collés à un signe. */
const FRENCH = [
  'Noé vit son cœur s’émouvoir.',
  'L’œuvre d’Élie : « Lève-toi ! »',
  'La sœur aînée, naïve, reçoit l’âne.',
  'Ne coupe pas le coq ; ÉCOUTE.',
  'Il y a 144000 noix, et une ÎLE.',
  'Où êtes-vous, ô forêt ? Çà et là.',
  'Le Noël des noyers, à Noyon.',
  'Aïeul haï, œil et Œdipe, æther.',
] as const;
const LATIN = [
  'Mensæ magnæ in cælo : fœdera pœnæ.',
  'Cœli enárrant fábulam, et cæli gáudent.',
  'Juvénis ejus injúria majórum.',
  'Ísraël et Noë, aëris filii.',
  'Mensa posita est ; quæ mensas portat ?',
  'Ǽterna ætas, ÆSTAS et Œconomus.',
  'Rosa rosarum, coenaculum caeleste.',
  'Præ coena panis, prae cæna aqua.',
] as const;

const spread = (bible: BibleId, texts: readonly string[]) =>
  Object.fromEntries(
    // Un par chapitre de la Genèse, puis dans d'autres livres : les paquets de chapitres en ont tous.
    texts.map((text, index) => [
      describeVerse(bible, index < 4 ? 'gn' : 'jn', (index % 3) + 1, index + 1),
      text,
    ]),
  );

const library = createFantasyLibrary({
  texts: { ...spread('fillion', FRENCH), ...spread('vulgate', LATIN) },
});
const shelf = createShelf(createFantasyPsalter(), library);
function get(bible: BibleId): Reading {
  const reading = shelf.find(bible);
  if (reading === null) throw new Error(`Bible d'essai absente : ${bible}.`);
  return reading;
}
const naive = new Map(
  ['fillion', 'vulgate', 'psalter'].map((bible) => [bible, createNaiveSearch(get(bible))]),
);

const search = (bible: BibleId, typed: string): readonly string[] => {
  const reading = get(bible);
  const words = readSearchedWords(typed, reading.bible.language);
  // L'écran ne cherche rien sans mot (`useBibleSearch`).
  if (words.length === 0) return [];
  return [...searchBible(openSearchedBible(reading), words)]
    .flat()
    .map(({ book, chapter, verse }) => `${book} ${chapter}:${verse}`);
};

describe('rend ce qu’une lecture mot à mot rend', () => {
  /** Chaque mot des textes, et chacun de ses débuts, tels que tapés sur un téléphone : sans accent, ou avec. */
  const listTyped = (texts: readonly string[]) => {
    const words = texts.flatMap((text) => text.match(/[\p{L}\p{N}]+/gu) ?? []);
    const beginnings = words.flatMap((word) => [...word].map((_, index) => word.slice(0, index + 1)));
    const plain = beginnings.map((word) => word.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase());
    const open = plain.map((word) => word.replaceAll('Æ', 'ae').replaceAll('Œ', 'oe'));
    return [...new Set([...beginnings, ...plain, ...open])].filter((word) => word.length > 1);
  };

  it.each([
    ['fillion', FRENCH],
    ['vulgate', LATIN],
  ] as const)(
    '%s : pour chaque mot, et chaque début de mot',
    (bible, texts) => {
      const typed = listTyped(texts);
      expect(typed.length).toBeGreaterThan(200);
      for (const word of typed) expect([word, search(bible, word)]).toEqual([word, naive.get(bible)!(word)]);
      // Des centaines de recherches : plus de 5 s sur un poste chargé.
    },
    30_000,
  );

  it.each([
    ['fillion', 'coeur noe'],
    ['fillion', 'il ile a'],
    ['fillion', 'verset 3 ps fillion'],
    ['fillion', 'verset absent'],
    ['vulgate', 'coeli caeli gaudent'],
    ['vulgate', 'quae mensa'],
    ['vulgate', 'pro coena'],
    ['psalter', 'magnae rosae'],
    ['psalter', 'sede hic donec'],
    ['psalter', 'versus octavi finis'],
    // Plus de mots que le premier tri n'en prend : les derniers comptent aussi.
    ['fillion', 'il y a 144000 noix et une ile'],
    ['fillion', 'il y a 144000 noix et une ile bleue'],
  ])('%s : « %s », tous les mots dans le même verset', (bible, typed) => {
    expect(search(bible, typed)).toEqual(naive.get(bible)!(typed));
  });

  it('les mots de fantaisie se trouvent vraiment, et là seulement', () => {
    expect(search('fillion', 'oeuvre elie')).toEqual(['gn 2:2']);
    expect(search('fillion', 'ne coupe pas')).toEqual(['gn 1:4']);
    expect(search('fillion', 'bleue')).toEqual([]);
    expect(search('vulgate', 'iuvenis eius')).toEqual(['gn 3:3']);
    expect(search('psalter', 'poenam')).toEqual(['ps 109:1']);
  });

  it('une rubrique du psautier latin n’est pas un mot du psaume', () => {
    expect(search('psalter', 'reverentia')).toEqual([]);
  });

  it('« Noé » n’est pas « ne », « cœur » n’est pas « ce »', () => {
    expect(search('fillion', 'ne coeur')).toEqual([]);
    expect(search('fillion', 'noe coeur')).toEqual(['gn 1:1']);
  });

  it('dans l’ordre des livres, sans répéter un verset', () => {
    const found = search('fillion', 'verset');
    expect(found).toEqual(naive.get('fillion')!('verset'));
    expect(new Set(found).size).toBe(found.length);
    expect(found[0]).toBe('gn 1:2');
  });
});

describe('en latin', () => {
  it.each([
    ['mensa', 'mensae'],
    ['magna', 'magnae'],
    ['co', 'coe'],
    ['ca', 'cae'],
    ['po', 'poe'],
  ])('taper la lettre suivante (« %s », puis « %s ») n’ajoute jamais un verset', (shorter, longer) => {
    const [before, after] = [search('vulgate', shorter), search('vulgate', longer)];
    expect(after).not.toEqual([]);
    expect(after.filter((verse) => !before.includes(verse))).toEqual([]);
  });

  it('« caeli » trouve « cœli », et « coeli » trouve « cæli »', () => {
    expect(search('vulgate', 'caeli gaudent')).toEqual(['gn 2:2']);
    expect(search('vulgate', 'coeli gaudent')).toEqual(['gn 2:2']);
  });
});

describe('mots cherchés', () => {
  it('une seule lettre ne cherche rien : elle répondrait par toute la Bible', () => {
    expect(readSearchedWords('a', 'fr')).toEqual([]);
    expect(readSearchedWords(' , ; ', 'fr')).toEqual([]);
    expect(readSearchedWords('', 'la')).toEqual([]);
  });

  it('un paragraphe collé par mégarde ne fait pas une recherche sans fin', () => {
    expect(readSearchedWords('mot '.repeat(500), 'fr').length).toBeLessThan(20);
  });

  it('un signe de recherche SQL ne cherche rien d’autre que des mots', () => {
    expect(search('fillion', '%%')).toEqual([]);
    expect(readSearchedWords("%' OR 1=1 --", 'fr')).toEqual(['or', '1', '1']);
  });
});

describe('abandon', () => {
  it('ne lit plus rien dès qu’on cesse de demander', () => {
    const bible = openSearchedBible(get('fillion'));
    const read = vi.spyOn(library.rows, 'all');
    const packets = searchBible(bible, ['verset']);
    expect(packets.next().value).not.toEqual([]);
    const count = read.mock.calls.length;
    packets.return(undefined);
    expect(packets.next()).toEqual({ done: true, value: undefined });
    expect(read.mock.calls.length).toBe(count);
    read.mockRestore();
  });

  it('rend la main souvent : jamais plus d’un livre d’un coup', () => {
    const packets = [...searchBible(openSearchedBible(get('fillion')), ['verset'])];
    for (const packet of packets) expect(new Set(packet.map(({ book }) => book)).size).toBeLessThanOrEqual(1);
    expect(packets).toHaveLength(library.books.length);
  });
});

describe('chaque livre se lit une fois', () => {
  const countReads = (run: () => void): number => {
    const read = vi.spyOn(library.rows, 'all');
    run();
    const count = read.mock.calls.length;
    read.mockRestore();
    return count;
  };

  it('préparée avant le premier mot, la Bible répond sans rien relire', () => {
    const bible = openSearchedBible(get('fillion'));
    expect(countReads(() => void [...prepareBible(bible)])).toBe(library.books.length);
    expect(countReads(() => void [...searchBible(bible, ['verset'])])).toBe(0);
    expect(countReads(() => void [...searchBible(bible, ['noe'])])).toBe(0);
  });

  it('un mot tapé avant la fin de la préparation lit le reste, et rien deux fois', () => {
    const bible = openSearchedBible(get('fillion'));
    const preparing = prepareBible(bible);
    preparing.next();
    expect(countReads(() => void [...searchBible(bible, ['verset'])])).toBe(library.books.length - 1);
    expect(countReads(() => void [...preparing])).toBe(0);
  });

  it('un chapitre sans verset ne décale pas les autres ; une ligne de trop arrête tout', () => {
    const inMemory = (lines: string): Reading => ({
      ...get('fillion'),
      books: library.books.slice(0, 1),
      readTexts: () => [
        { chapter: 1, verses: [1, 2], lines },
        { chapter: 2, verses: [], lines: '' },
        { chapter: 3, verses: [7], lines: 'la mer' },
      ],
    });
    const find = (lines: string) => [...searchBible(openSearchedBible(inMemory(lines)), ['mer'])].flat();
    expect(find('le vent\nla mer').map(({ chapter, verse }) => [chapter, verse])).toEqual([
      [1, 2],
      [3, 7],
    ]);
    expect(() => find('le vent\nla\nmer')).toThrow('4 lignes pour 3 versets');
  });
});

describe('mots montrés en gras', () => {
  it.each([
    ['fr', 'L’œuvre d’Élie', 'oeu el', ['œuvre', 'Élie']],
    ['fr', 'Noé, noyé', 'noe', ['Noé']],
    ['la', 'Mensæ, mensas, immensa', 'mensa', ['Mensæ', 'mensas']],
    ['la', 'cæli cœli cælo', 'coeli', ['cæli', 'cœli']],
    ['la', 'Juvénis ejus', 'iuv', ['Juvénis']],
  ] as const)('%s, « %s », cherché « %s »', (language, text, typed, matches) => {
    const words = readSearchedWords(typed, language);
    const marked = markWords(text, words, language);
    expect(marked.map((part) => part.text).join('')).toBe(text);
    expect(marked.filter(({ isMatch }) => isMatch).map((part) => part.text)).toEqual(matches);
  });
});
