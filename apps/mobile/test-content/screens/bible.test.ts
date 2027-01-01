// La Bible avec les vrais textes. Le psautier latin vient de la base publique (content/build/public.sqlite, exigée). Les
// Bibles viennent des bibliothèques privée et publique, que ni la CI ni un clone n'ont : chacune absente se saute, en le
// disant. Aucun texte n'est cité, même dans un échec : des places et des nombres seulement. Les mots cherchés sont
// tirés des textes au moment du test, et un échec ne montre que leur rang.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createOpenContent } from '../../src/content/open-content.ts';
import type { Library } from '../../src/library/library-types.ts';
import { createOpenLibrary } from '../../src/library/open-library.ts';
import { matchChapter } from '../../src/screens/bible/chapter-match.ts';
import { readReferenceRequest } from '../../src/screens/bible/reference-request.ts';
import { openSearchedBible, searchBible } from '../../src/screens/bible/search-bible.ts';
import { readSearchedWords } from '../../src/search/word-match.ts';
import { createShelf, type Reading, type Shelf } from '../../src/screens/bible/shelf.ts';
import { groupAnswers } from '../../src/screens/bible/verse-groups.ts';
import { createNodeConnection } from '../../test/node-connection.ts';
import { createNaiveSearch, listPlainWords } from '../../test/screens/bible/naive-search.ts';

const toPath = (relative: string) =>
  fileURLToPath(new URL(`../../../../content/${relative}`, import.meta.url));
const connect = (path: string) => createNodeConnection(new DatabaseSync(path, { readOnly: true }));
const PUBLIC_DATABASE_PATH = toPath('build/public.sqlite');
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancez d'abord : npm run contenu`);
}
const content = createOpenContent(connect(PUBLIC_DATABASE_PATH), 'public.sqlite');
afterAll(() => content.close());

/** Toute une Bible, ou deux, lues verset par verset. */
const LONG_READING = 180_000;

const range = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
const listChapters = (reading: Reading) =>
  reading.books.flatMap(({ id }) =>
    range(reading.countChapters(id)).map((chapter) => ({
      ...{ book: id, chapter, place: `${reading.bible.id} ${id} ${chapter}` },
      verses: reading.readChapter(id, chapter),
    })),
  );
const listPairs = (readings: readonly Reading[]) =>
  readings.flatMap((one) => readings.filter((other) => other !== one).map((other) => [one, other] as const));

/** Tirage qui se répète d'un lancement à l'autre. */
function createDraw(): (count: number) => number {
  let seed = 20261226;
  return (count) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % count;
  };
}

/** Mots à chercher : un pour chaque signe rare du texte, puis des mots entiers, des débuts, et des couples au hasard. */
function chooseSearches(reading: Reading): readonly string[] {
  const verses = listChapters(reading).flatMap((chapter) =>
    chapter.verses.map(({ text }) => listPlainWords(text)),
  );
  const words = [...new Set(verses.flat())].sort();
  const rare = new Map<string, string>();
  for (const word of words) for (const letter of word) if (!/[a-z]/.test(letter)) rare.set(letter, word);
  const draw = createDraw();
  const pick = <Item>(items: readonly Item[]): Item => items[draw(items.length)]!;
  const cut = (word: string) => word.slice(0, 2 + draw(Math.max(1, word.length - 1)));
  const drawn = range(10).flatMap(() => {
    const verse = pick(verses);
    return [pick(words), cut(pick(words)), `${pick(verse)} ${cut(pick(verse))}`];
  });
  return [...rare.values(), ...drawn];
}

/** Rang des recherches dont la réponse n'est pas celle d'une lecture mot à mot. */
function listWrongSearches(reading: Reading): readonly number[] {
  const naive = createNaiveSearch(reading);
  const bible = openSearchedBible(reading);
  return chooseSearches(reading).flatMap((typed, rank) => {
    const words = readSearchedWords(typed, reading.bible.language);
    if (words.length === 0) return [];
    const found = [...searchBible(bible, words)].flat();
    const keys = found.map(({ book, chapter, verse }) => `${book} ${chapter}:${verse}`);
    return keys.join() === naive(typed).join() ? [] : [rank];
  });
}

describe('psautier latin de la base publique, sans bibliothèque', () => {
  const [psalter] = createShelf(content.texts, null).offered;

  test('les 150 psaumes se lisent, leurs versets dans l’ordre, sans rien qui reste de la base', () => {
    const faults = listChapters(psalter).flatMap(({ place, verses }) => {
      const isOrdered = verses.every(({ number }, index) => number > (verses[index - 1]?.number ?? 0));
      const isClean = verses.every(
        ({ text, spoken = '' }) => /^\p{L}/u.test(text) && !/[$&@~\d]/.test(text + spoken),
      );
      return verses.length > 0 && isOrdered && isClean ? [] : [place];
    });
    expect(faults).toEqual([]);
    expect(listChapters(psalter)).toHaveLength(150);
  });

  test('la recherche rend ce qu’une lecture mot à mot rend', { timeout: LONG_READING }, () => {
    expect(listWrongSearches(psalter)).toEqual([]);
  });
});

describe.each([
  ['privée', 'private/bibliotheque.sqlite', 'npm run contenu:bibliotheque -- --prive'],
  ['publique', 'build/bibliotheque.sqlite', 'npm run contenu:bibliotheque'],
] as const)('bibliothèque %s', (label, file, command) => {
  const path = toPath(file);
  const isMissing = !existsSync(path);
  if (isMissing) console.warn(`Bibliothèque ${label} absente (${command}) : tests de la Bible sautés.`);

  describe.skipIf(isMissing)('ouverte', () => {
    let library: Library;
    let shelf: Shelf;
    beforeAll(() => {
      library = createOpenLibrary(connect(path), file);
      shelf = createShelf(content.texts, library);
    });
    afterAll(() => library.close());

    test('côte à côte, aucun verset d’aucune des deux Bibles ne se perd', { timeout: LONG_READING }, () => {
      const faults: string[] = [];
      for (const [first, second] of listPairs(shelf.offered)) {
        const shown = new Set<string>();
        for (const { book, chapter, place, verses } of listChapters(first)) {
          const match = matchChapter(first, second, book, chapter);
          if (match.chapters.length === 0) faults.push(`${place} : rien dans ${second.bible.id}`);
          for (const answering of match.chapters) {
            const others = second.readChapter(book, answering);
            const { before, under } = groupAnswers(verses, others);
            const written = match.isVerseByVerse
              ? [...before, ...verses.flatMap(({ number }) => under.get(number) ?? [])]
              : others;
            if (written.length !== others.length) faults.push(`${place} : ${second.bible.id} incomplet`);
            shown.add(`${book} ${answering}`);
          }
        }
        for (const { book, chapter, place } of listChapters(second)) {
          if (!shown.has(`${book} ${chapter}`)) faults.push(`${place} : jamais sous ${first.bible.id}`);
        }
      }
      expect(faults).toEqual([]);
    });

    test('verset à verset, les deux Bibles disent bien la même chose', { timeout: LONG_READING }, () => {
      // Trois versets de suite qui se répondent mieux avec le même décalage : le chapitre est coupé autrement, et une
      // marque irait au verset voisin.
      const faults = listPairs(shelf.all)
        .filter(([first, second]) => (first.bible.language === 'la') === (second.bible.language === 'la'))
        .flatMap(([first, second]) => listShiftedChapters(first, second));
      expect(faults).toEqual([]);
    });

    test('la recherche rend ce qu’une lecture mot à mot rend', { timeout: LONG_READING }, () => {
      const wrong = shelf.offered.map((reading) => [reading.bible.id, listWrongSearches(reading)]);
      expect(wrong).toEqual(shelf.offered.map(({ bible }) => [bible.id, []]));
    });

    test('chaque livre se trouve par sa clé, son nom et son nom latin', () => {
      const faults = shelf.offered.flatMap((reading) =>
        reading.books.flatMap(({ id, name, latinName }) =>
          [id, name.replace(/ \(.*/, ''), name.toUpperCase().replace(/ \(.*/, ''), latinName].filter(
            (typed) => readReferenceRequest(`${typed} 1`, reading).passages[0]?.book.id !== id,
          ),
        ),
      );
      expect(faults).toEqual([]);
    });
  });
});

/** Débuts des mots un peu longs : d'une traduction à l'autre, les noms propres et les racines restent. */
const listRoots = (text: string): ReadonlySet<string> =>
  new Set(
    listPlainWords(
      text
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[æœ]|ae|oe/g, 'e'),
    )
      .filter((word) => word.length > 3)
      .map((word) => word.replaceAll('j', 'i').slice(0, 6)),
  );

/** Un verset trop court ne dit rien de sa place. */
const MINIMUM_ROOTS = 4;
/** Écart de ressemblance qui ne doit rien au hasard. */
const CLEARLY = 0.12;
/** Versets de suite, au même décalage, qui font une coupe et non un hasard. */
const SHIFTED_RUN = 3;
/** Comparé à l'œil le 26 décembre 2026 : ses versets se répondent, mais la même description y revient trois fois. */
const REPEATED_CHAPTERS: ReadonlySet<string> = new Set(['ex 38']);

function listShiftedChapters(first: Reading, second: Reading): readonly string[] {
  const counts = new Map<string, number>();
  const chapters = listChapters(first).map((chapter) => ({
    ...chapter,
    roots: chapter.verses.map(({ number, text }) => ({ number, roots: listRoots(text) })),
  }));
  for (const { roots } of chapters.flatMap((chapter) => chapter.roots))
    for (const root of roots) counts.set(root, (counts.get(root) ?? 0) + 1);
  const total = chapters.reduce((sum, { verses }) => sum + verses.length, 0);
  /** Un mot rare pèse plus qu'un mot de chaque ligne. */
  const weigh = (roots: Iterable<string>) =>
    [...roots].reduce((sum, root) => sum + Math.log(1 + total / (1 + (counts.get(root) ?? 0))), 0);
  const compare = (one: ReadonlySet<string>, other: ReadonlySet<string> = new Set()) =>
    (2 * weigh([...one].filter((root) => other.has(root)))) / (weigh(one) + weigh(other) || 1);

  return chapters.flatMap(({ book, chapter, place, roots }) => {
    const match = matchChapter(first, second, book, chapter);
    const [answering] = match.chapters;
    if (!match.isVerseByVerse || answering === undefined) return [];
    const others = new Map(
      second.readChapter(book, answering).map(({ number, text }) => [number, listRoots(text)]),
    );
    let run = { shift: 0, length: 0 };
    let longest = 0;
    for (const verse of roots) {
      if (verse.roots.size < MINIMUM_ROOTS) continue;
      const here = compare(verse.roots, others.get(verse.number));
      const [best] = [-2, -1, 1, 2]
        .map((shift) => ({ shift, likeness: compare(verse.roots, others.get(verse.number + shift)) }))
        .sort((one, other) => other.likeness - one.likeness);
      const shift = best !== undefined && best.likeness > here + CLEARLY ? best.shift : 0;
      run = { shift, length: shift !== 0 && shift === run.shift ? run.length + 1 : 1 };
      if (shift !== 0) longest = Math.max(longest, run.length);
    }
    return longest < SHIFTED_RUN || REPEATED_CHAPTERS.has(`${book} ${chapter}`)
      ? []
      : [`${place} : ${longest} versets décalés dans ${second.bible.id}`];
  });
}
