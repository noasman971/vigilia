/**
 * Recherche de mots dans une Bible, sans accents ni capitales. Un premier tri par la base (`listCandidates`), puis le tri
 * exact ici, par paquets de chapitres : l'écran rend la main au téléphone entre deux paquets. Pur ; rien n'est gardé.
 */
import type { Bible, BookId } from '../../library/library-types.ts';
import type { ChapterRange, Reading } from './shelf.ts';

/** Verset trouvé ; son texte se lit au moment de le montrer. */
export type VerseHit = { readonly book: BookId; readonly chapter: number; readonly verse: number };

/** Une seule lettre répondrait par presque toute la Bible. */
const MINIMUM_LETTERS = 2;
/** Un paragraphe collé par mégarde ne fait pas une recherche sans fin. */
const MAXIMUM_WORDS = 12;
/** Chapitres lus d'un coup : quelques centaines de versets. */
const CHAPTERS_PER_PACKET = 10;

const UNFOLDED: Readonly<Record<string, string>> = { æ: 'ae', œ: 'oe', j: 'i' };

/**
 * Texte sans accents ni capitales, « j » en « i ». « œ » y vaut « oe » : le repli de la messe (`search/fold.ts`), qui en
 * fait « e », prendrait « Noé » pour « ne ». En latin, la Vulgate écrit « cæli » et la messe « cœli » : « ae » et « oe » n'y
 * font qu'un signe.
 */
function foldText(text: string, language: Bible['language']): string {
  const folded = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[æœj]/g, (letter) => UNFOLDED[letter] ?? letter);
  return language === 'la' ? folded.replace(/[ao]e/g, 'æ') : folded;
}

const listWords = (text: string, language: Bible['language']): readonly string[] =>
  foldText(text, language)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');

/** Mots cherchés, repliés ; aucun s'il n'y a pas assez de lettres. */
export function readSearchedWords(typed: string, language: Bible['language']): readonly string[] {
  const words = listWords(typed, language).slice(0, MAXIMUM_WORDS);
  // « ae » s'est tapé en deux lettres, même si le latin n'en fait qu'un signe.
  return words.join('').replaceAll('æ', 'ae').length < MINIMUM_LETTERS ? [] : words;
}

/**
 * Débuts d'un mot du texte auxquels un mot cherché répond. En latin, « mensa » commence aussi « mensæ » : taper la lettre
 * suivante ne doit jamais faire paraître un verset nouveau.
 */
const listBeginnings = (word: string, language: Bible['language']): readonly string[] =>
  language === 'la' && /[ao]$/.test(word) ? [word, `${word.slice(0, -1)}æ`] : [word];

/** Vrai si chaque mot cherché commence un mot du texte. */
function answers(text: string, words: readonly string[], language: Bible['language']): boolean {
  const folded = ` ${listWords(text, language).join(' ')}`;
  return words.every((word) =>
    listBeginnings(word, language).some((beginning) => folded.includes(` ${beginning}`)),
  );
}

const listPackets = (book: BookId, count: number): readonly ChapterRange[] =>
  Array.from({ length: Math.ceil(count / CHAPTERS_PER_PACKET) }, (_, index) => ({
    book,
    first: index * CHAPTERS_PER_PACKET + 1,
    last: Math.min(count, (index + 1) * CHAPTERS_PER_PACKET),
  }));

/** Versets trouvés, un paquet après l'autre, dans l'ordre des livres. Un paquet peut être vide. */
export function* searchBible(reading: Reading, words: readonly string[]): Generator<readonly VerseHit[]> {
  for (const { id: book } of reading.books) {
    for (const range of listPackets(book, reading.countChapters(book))) {
      yield reading
        .listCandidates(range, words)
        .filter(({ text }) => answers(text, words, reading.bible.language))
        .map(({ chapter, verse }) => ({ book, chapter, verse }));
    }
  }
}

/** Morceau d'un verset trouvé. */
export type MarkedWords = { readonly text: string; readonly isMatch: boolean };

/** Texte coupé aux mots qui répondent à la recherche. */
export function markWords(
  text: string,
  words: readonly string[],
  language: Bible['language'],
): readonly MarkedWords[] {
  const marked: { text: string; isMatch: boolean }[] = [];
  const beginnings = words.flatMap((word) => listBeginnings(word, language));
  for (const part of text.split(/([\p{L}\p{M}\p{N}]+)/u)) {
    if (part === '') continue;
    const folded = foldText(part, language);
    const isMatch = beginnings.some((beginning) => folded.startsWith(beginning));
    const last = marked.at(-1);
    if (last?.isMatch === isMatch) last.text += part;
    else marked.push({ text: part, isMatch });
  }
  return marked;
}
