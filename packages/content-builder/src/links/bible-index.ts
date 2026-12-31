/** Bible à laquelle on confronte une référence : quels chapitres et versets existent, et leurs mots. Numéros de la Vulgate. Pur. */
import type { FileBible, FileVerses } from '../library/library-files.ts';

type Verse = {
  readonly book: string;
  readonly chapter: number;
  readonly verse: number;
  readonly words: Set<string>;
};

/** Mots rares et leur poids : plus un mot est rare, plus il désigne un passage. */
export type RareWords = ReadonlyMap<string, number>;

export type BibleIndex = {
  /** Vrai si ce chapitre existe, et ce verset s'il y en a un. */
  readonly has: (book: string, chapter: number, verse: number | null) => boolean;
  /** Mots rares d'un texte que la Bible a quelque part ; un mot de tous les jours ne dit rien. */
  readonly pickRareWords: (text: string) => RareWords;
  /** Part de ces mots, entre 0 et 1, que ces versets ont. */
  readonly measureHere: (words: RareWords, place: VerseRange) => number;
  /** Même part, dans les deux versets de la Bible qui en ont le plus. */
  readonly measureBest: (words: RareWords) => number;
};

/** `first` et `last` à `null` : le chapitre entier. */
export type VerseRange = {
  readonly book: string;
  readonly chapter: number;
  readonly first: number | null;
  readonly last: number | null;
};

/** Un mot est rare s'il est dans moins d'un verset sur cinquante. */
const RARE = 1 / 50;

/** Mots d'un texte, assez pour en reconnaître un autre traduit autrement : sans accents, quatre lettres au moins, le début seul. */
export const listStems = (text: string): ReadonlySet<string> =>
  new Set(
    (
      text
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/œ/gu, 'oe')
        .replace(/æ/gu, 'ae')
        .match(/[a-z]{4,}/gu) ?? []
    ).map((word) => word.slice(0, 5)),
  );

type LoadedFile = { readonly bible?: FileBible | undefined; readonly verses?: FileVerses | undefined };

/** Versets de ces Bibles, chacun avec les mots de toutes ses traductions. */
function readVerses(files: readonly LoadedFile[]): ReadonlyMap<string, Verse> {
  const usable = new Set(
    files.flatMap(({ bible }) =>
      bible?.language === 'fr' && bible.psalmNumbering === 'vulgate' ? [bible.id] : [],
    ),
  );
  const found = new Map<string, Verse>();
  for (const { verses } of files) {
    if (verses === undefined || !usable.has(verses.bible)) continue;
    for (const [chapter, texts] of Object.entries(verses.chapters)) {
      for (const [verse, text] of Object.entries(texts)) {
        const key = `${verses.book} ${chapter} ${verse}`;
        const place = { book: verses.book, chapter: Number(chapter), verse: Number(verse) };
        const known = found.get(key) ?? { ...place, words: new Set<string>() };
        found.set(key, known);
        for (const word of listStems(text)) known.words.add(word);
      }
    }
  }
  return found;
}

function groupBy(verses: Iterable<Verse>, readKeys: (verse: Verse) => Iterable<string>) {
  const groups = new Map<string, Verse[]>();
  for (const verse of verses) {
    for (const key of readKeys(verse)) {
      const group = groups.get(key);
      if (group === undefined) groups.set(key, [verse]);
      else group.push(verse);
    }
  }
  return groups;
}

const sumWeights = (words: RareWords, isKept: (word: string) => boolean): number =>
  [...words].reduce((sum, [word, weight]) => (isKept(word) ? sum + weight : sum), 0);

/** @param files Bibles et leurs livres. Seules comptent celles en français, aux numéros de la Vulgate. */
export function createBibleIndex(files: readonly LoadedFile[]): BibleIndex {
  const verses = readVerses(files);
  const byChapter = groupBy(verses.values(), ({ book, chapter }) => [`${book} ${chapter}`]);
  const byWord = groupBy(verses.values(), ({ words }) => words);
  const measure = (words: RareWords, places: readonly Verse[]): number =>
    sumWeights(words, (word) => places.some((place) => place.words.has(word))) /
    sumWeights(words, () => true);
  return {
    has: (book, chapter, verse) =>
      verse === null ? byChapter.has(`${book} ${chapter}`) : verses.has(`${book} ${chapter} ${verse}`),
    pickRareWords: (text) =>
      new Map(
        [...listStems(text)].flatMap((word) => {
          const share = (byWord.get(word)?.length ?? 0) / verses.size;
          return share > 0 && share < RARE ? [[word, -Math.log(share)] as const] : [];
        }),
      ),
    measureHere: (words, { book, chapter, first, last }) =>
      measure(
        words,
        (byChapter.get(`${book} ${chapter}`) ?? []).filter(
          ({ verse }) => (first === null || verse >= first) && (last === null || verse <= last),
        ),
      ),
    measureBest: (words) => {
      const candidates = new Set([...words.keys()].flatMap((word) => byWord.get(word) ?? []));
      return Math.max(
        0,
        ...[...candidates].map((place) => {
          const next = verses.get(`${place.book} ${place.chapter} ${place.verse + 1}`);
          return measure(words, next === undefined ? [place] : [place, next]);
        }),
      );
    },
  };
}
