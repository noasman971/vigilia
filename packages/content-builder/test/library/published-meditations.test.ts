// Les méditations du chapelet que le dépôt publie : rien que le titre, l'offrande et la méditation de chaque mystère. Les
// versets cités sont ceux de la Bible Glaire du dépôt ; deux citations sans auteur nommé restent dehors, « […] » à leur place.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '../../src/paths.ts';

type PublishedMystery = {
  readonly name: string;
  readonly fruit: string;
  readonly passage: readonly string[];
  readonly reference: string;
  readonly paragraphs: readonly string[];
};

const FILE = join(DEFAULT_CONTENT_PATHS.versionedLibraryTexts, 'meditations-chapelet', 'meditations.json');
const { parts } = JSON.parse(readFileSync(FILE, 'utf8')) as {
  parts: { rosaries: { mysteries: Record<string, PublishedMystery[]> } };
};
const all = Object.entries(parts.rosaries.mysteries).flatMap(([series, list]) =>
  list.map((mystery, rank) => ({ ...mystery, place: `${series} ${rank + 1}` })),
);

type VerseAddress = readonly [book: string, chapter: number, verse: number];

/** Les onze citations, dans l'ordre du fichier. `null` : pas un verset, et pas d'auteur nommé. */
const QUOTED_VERSES: readonly { readonly place: string; readonly verse: VerseAddress | null }[] = [
  { place: 'sorrowful 1', verse: ['49-lc', 22, 42] },
  { place: 'sorrowful 1', verse: ['49-lc', 22, 42] },
  { place: 'sorrowful 3', verse: ['50-jn', 18, 37] },
  { place: 'sorrowful 5', verse: ['49-lc', 23, 46] },
  { place: 'luminous 1', verse: ['47-mt', 3, 17] },
  { place: 'luminous 1', verse: ['47-mt', 3, 17] },
  { place: 'luminous 2', verse: ['50-jn', 2, 4] },
  { place: 'luminous 3', verse: ['48-mc', 1, 15] },
  { place: 'luminous 4', verse: null },
  { place: 'luminous 4', verse: ['49-lc', 9, 35] },
  { place: 'luminous 5', verse: null },
];

function readGlaireVerse([book, chapter, verse]: VerseAddress): string {
  const file = join(DEFAULT_CONTENT_PATHS.versionedLibraryTexts, 'bible-glaire', 'texte', `${book}.json`);
  const { verses } = JSON.parse(readFileSync(file, 'utf8')) as {
    verses: { chapters: Record<string, Record<string, string>> };
  };
  return (verses.chapters[chapter]?.[verse] ?? '').replace(/\s/gu, ' ');
}

describe('méditations publiées', () => {
  test('rien d’autre dans le fichier, et cinq mystères par série', () => {
    expect(Object.keys(parts)).toEqual(['rosaries']);
    expect(Object.keys(parts.rosaries)).toEqual(['mysteries']);
    const { joyful, sorrowful, glorious, luminous } = parts.rosaries.mysteries;
    expect([joyful, sorrowful, glorious, luminous].map((list) => list?.length)).toEqual([5, 5, 5, 5]);
    expect(all).toHaveLength(20);
  });

  test('aucun passage de l’Écriture, aucun fruit : ils viennent d’autres textes', () => {
    const given = all.filter(
      ({ passage, reference, fruit }) => passage.length > 0 || reference !== '' || fruit !== '',
    );
    expect(given.map(({ place }) => place)).toEqual([]);
  });

  test('chaque mystère : un titre, l’offrande, la méditation', () => {
    const faulty = all.filter(
      ({ name, paragraphs }) =>
        name === '' ||
        paragraphs.length !== 2 ||
        !paragraphs[0]?.startsWith('Je vous offre, ô Vierge Bienheureuse') ||
        !paragraphs[1]?.endsWith('Amen.'),
    );
    expect(faulty.map(({ place }) => place)).toEqual([]);
  });

  test('chaque citation est un verset de la Bible Glaire, mot pour mot, ou « […] »', () => {
    const quoted = all.flatMap(({ paragraphs, place }) =>
      [...paragraphs.join(' ').matchAll(/[«“"]([^»”"]*)[»”"]/gu)]
        .map(([, inner]) => inner?.trim() ?? '')
        .filter((inner) => inner.includes(' ') || inner === '[…]')
        .map((words) => ({ place, words })),
    );
    expect(quoted.map(({ place }) => place)).toEqual(QUOTED_VERSES.map(({ place }) => place));
    const faulty = quoted.filter(({ words }, rank) => {
      const verse = QUOTED_VERSES[rank]?.verse ?? null;
      return verse === null ? words !== '[…]' : !readGlaireVerse(verse).includes(words.replace(/\s/gu, ' '));
    });
    // Jean 2, 4 : « Mon heure n'est pas encore venue », au style indirect dans la phrase du propriétaire.
    expect(faulty).toEqual([{ place: 'luminous 2', words: 'son heure n’était pas encore venue' }]);
  });
});
