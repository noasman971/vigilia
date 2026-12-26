/**
 * Recherche de mots dans une Bible, sans accents ni capitales. Un premier tri par la base (`listCandidates`), puis le tri
 * exact ici, par paquets de chapitres : l'écran rend la main au téléphone entre deux paquets. Pur ; rien n'est gardé.
 */
import type { BookId } from '../../library/library-types.ts';
import { normalizeForMatch } from '../../search/fold.ts';
import { listWords } from '../../search/query.ts';
import type { ChapterRange, Reading } from './shelf.ts';

/** Verset trouvé ; son texte se lit au moment de le montrer. */
export type VerseHit = { readonly book: BookId; readonly chapter: number; readonly verse: number };

/** Une seule lettre répondrait par presque toute la Bible. */
const MINIMUM_LETTERS = 2;
/** Un paragraphe collé par mégarde ne fait pas une recherche sans fin. */
const MAXIMUM_WORDS = 12;
/** Chapitres lus d'un coup : quelques centaines de versets. */
const CHAPTERS_PER_PACKET = 10;

/** Mots cherchés, repliés ; aucun s'il n'y a pas assez de lettres. */
export function readSearchedWords(typed: string): readonly string[] {
  const words = listWords(typed).slice(0, MAXIMUM_WORDS);
  return words.join('').length < MINIMUM_LETTERS ? [] : words;
}

/** Vrai si chaque mot cherché commence un mot du texte. */
function answers(text: string, words: readonly string[]): boolean {
  const folded = ` ${listWords(text).join(' ')}`;
  return words.every((word) => folded.includes(` ${word}`));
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
        .filter(({ text }) => answers(text, words))
        .map(({ chapter, verse }) => ({ book, chapter, verse }));
    }
  }
}

/** Morceau d'un verset trouvé. */
export type MarkedWords = { readonly text: string; readonly isMatch: boolean };

/** Texte coupé aux mots qui répondent à la recherche. */
export function markWords(text: string, words: readonly string[]): readonly MarkedWords[] {
  const marked: { text: string; isMatch: boolean }[] = [];
  for (const part of text.split(/([\p{L}\p{M}\p{N}]+)/u)) {
    if (part === '') continue;
    const folded = normalizeForMatch(part);
    const isMatch = words.some((word) => folded.startsWith(word));
    const last = marked.at(-1);
    if (last?.isMatch === isMatch) last.text += part;
    else marked.push({ text: part, isMatch });
  }
  return marked;
}
