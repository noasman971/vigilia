// Recherche naïve, écrite à part de celle de l'app : lente, sans tri par la base, et facile à relire. L'app doit rendre
// exactement les mêmes versets, dans le même ordre.
import type { Reading } from '../../../src/screens/bible/shelf.ts';

const LIGATURES: Readonly<Record<string, string>> = { æ: 'ae', œ: 'oe' };

/** Lettres nues, en minuscules : ni accent, ni ligature ; « j » s'écrit « i ». */
const stripWord = (word: string): string =>
  [...word.normalize('NFD').toLowerCase()]
    .filter((letter) => !/\p{M}/u.test(letter))
    .map((letter) => LIGATURES[letter] ?? (letter === 'j' ? 'i' : letter))
    .join('');

/** Mots d'un texte, tels qu'écrits. */
export const listPlainWords = (text: string): readonly string[] => text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

/** En latin, « ae » et « oe » s'écrivent l'un pour l'autre (« cæli », « cœli ») : toutes les façons d'écrire ce mot. */
function listSpellings(word: string, isLatin: boolean): readonly string[] {
  const letters = stripWord(word);
  if (!isLatin) return [letters];
  const parts = letters.split(/([ao]e)/);
  return parts.reduce<readonly string[]>(
    (spellings, part) =>
      spellings.flatMap((start) =>
        part === 'ae' || part === 'oe' ? [`${start}ae`, `${start}oe`] : [start + part],
      ),
    [''],
  );
}

/** Versets qu'une lecture mot à mot trouve : chaque mot tapé commence un mot du verset. « jn 3:16 ». */
export function createNaiveSearch(reading: Reading): (typed: string) => readonly string[] {
  const isLatin = reading.bible.language === 'la';
  const verses = reading.books.flatMap(({ id }) =>
    Array.from({ length: reading.countChapters(id) }, (_, index) => index + 1).flatMap((chapter) =>
      reading.readChapter(id, chapter).map(({ number, text }) => ({
        key: `${id} ${chapter}:${number}`,
        words: listPlainWords(text).flatMap((word) => listSpellings(word, isLatin)),
      })),
    ),
  );
  return (typed) => {
    const wanted = listPlainWords(typed).map(stripWord);
    return verses
      .filter(({ words }) => wanted.every((start) => words.some((word) => word.startsWith(start))))
      .map(({ key }) => key);
  };
}
