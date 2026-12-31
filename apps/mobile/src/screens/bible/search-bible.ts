/**
 * Recherche de mots dans une Bible, sans accents ni capitales. Un premier tri par la base (`listCandidates`), puis le tri
 * exact ici, par paquets de chapitres : l'écran rend la main au téléphone entre deux paquets. Pur ; rien n'est gardé.
 */
import type { BookId } from '../../library/library-types.ts';
import { answers } from '../../search/word-match.ts';
import type { ChapterRange, Reading } from './shelf.ts';

/** Verset trouvé ; son texte se lit au moment de le montrer. */
export type VerseHit = { readonly book: BookId; readonly chapter: number; readonly verse: number };

/** Chapitres lus d'un coup : quelques centaines de versets. */
const CHAPTERS_PER_PACKET = 10;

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
