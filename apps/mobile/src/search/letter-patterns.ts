/**
 * Premier tri d'une recherche, laissé à SQLite ou à une expression régulière : le mot replié, dans un texte tel qu'il est. Toujours
 * plus large que la vraie réponse, jamais plus étroit : `answers` (`word-match.ts`) tranche ensuite. Pur.
 */

/**
 * Motif `LIKE` d'un mot replié. SQLite ne replie que les capitales sans accent : une lettre qui peut en porter un devient
 * « _ » ; « ae » et « oe », qui sont aussi « æ » et « œ », deviennent « _% ».
 */
export const describeLikePattern = (word: string): string =>
  `%${word.replace(/[ao]e|æ/g, '_%').replace(/[aceiosuy]|[^%a-z0-9]/g, '_')}%`;

/** « ae », « oe », « æ » ou « œ » : en latin, le repli n'en fait qu'un signe (`word-match.ts`). */
const LIGATURE = '(?:[aàáâãäoòóôõö]\\p{M}*[eèéêë]|[æǽœ])';

/** Début de ce signe : un mot cherché peut s'arrêter à son « a » ou à son « o ». */
const LIGATURE_START = '[æǽœ]|[aàáâãäoòóôõö](?=\\p{M}*[eèéêë])';

/** Lettres du texte que le repli confond : « j » se cherche par « i ». « ś » et « ī » viennent des sources. */
const FOLDED_LETTERS: Readonly<Record<string, string>> = {
  ae: LIGATURE,
  oe: LIGATURE,
  æ: LIGATURE,
  a: `(?:[aàáâãä]|${LIGATURE_START})`,
  c: '[cç]',
  e: '[eèéêë]',
  i: '[ijìíîïī]',
  n: '[nñ]',
  o: `(?:[oòóôõö]|${LIGATURE_START})`,
  s: '[sś]',
  u: '[uùúûü]',
  y: '[yýÿ]',
};

/** Motif d'un mot replié dans le texte tel qu'il est : bien moins long que de replier chaque verset. */
export const describeWordPattern = (word: string): RegExp =>
  new RegExp(
    word.replace(/[ao]e|./gu, (letters) => `${FOLDED_LETTERS[letters] ?? letters}\\p{M}*`),
    'iu',
  );

/** Lettres d'un texte français que le repli confond, pour `GLOB`, qui distingue les capitales. */
const GLOB_LETTERS: Readonly<Record<string, string>> = {
  a: 'aàáâãäæ',
  c: 'cç',
  e: 'eèéêë',
  i: 'ijìíîïī',
  n: 'nñ',
  o: 'oòóôõöœ',
  s: 'sś',
  u: 'uùúûü',
  y: 'yýÿ',
};

const describeGlobLetter = (letter: string): string => {
  const letters = GLOB_LETTERS[letter] ?? letter;
  return `[${letters}${letters.toUpperCase()}]`;
};

/** Tout ce qui n'est ni une lettre latine ni un chiffre : là commence un mot. */
const GLOB_WORD_START = '[^a-zA-ZÀ-ÖØ-öø-ɏ0-9]';

/**
 * Motif `GLOB` d'un début de mot replié, pour un long texte : bien plus juste que `LIKE`, donc moins de textes à relire. « oe » peut
 * n'être qu'un signe, « œ » : sa seconde lettre devient « * ». Suppose un texte aux accents composés, comme ceux des livres ; un
 * mot qui n'est pas en lettres latines ne trie rien.
 */
export const describeGlobPattern = (word: string): string =>
  /^[a-z0-9]+$/.test(word)
    ? `*${GLOB_WORD_START}${word.replace(/([ao])e|./g, (letters, first?: string) =>
        first === undefined ? describeGlobLetter(letters) : `${describeGlobLetter(first)}*`,
      )}*`
    : '*';
