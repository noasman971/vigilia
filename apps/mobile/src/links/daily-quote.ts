/**
 * Parole d'un Père pour un jour de l'année (`links/quotes`, dans la base des livres) : une adresse, dont le texte se lit dans le livre
 * même. Sans cette base, ou sans ce livre, il n'y en a pas. Pur.
 */
import type { BookDocument, DailyQuotesDocument } from '@vigilia/content-schema';
import type { BookPassage } from '../books/book-address.ts';
import { areInText, joinPassages } from '../books/book-passages.ts';
import { readBook, readChapterLines } from '../books/book-texts.ts';
import type { Library } from '../library/library-types.ts';
import { isRecord } from '../preferences/stored-json.ts';

export type DailyQuote = {
  readonly book: BookDocument;
  /** Où le livre s'ouvre. */
  readonly passage: BookPassage;
  /** Mot pour mot. */
  readonly text: string;
};

/** @param date « 2026-12-25 » : la même parole chaque année. */
export function readDailyQuote(
  library: Pick<Library, 'readDocument'> | null,
  date: string,
): DailyQuote | null {
  const quotes = library?.readDocument('links/quotes') ?? null;
  const place = isRecord(quotes) ? (quotes as DailyQuotesDocument)[date.slice('2026-'.length)] : undefined;
  if (place === undefined) return null;
  const [id, chapter, line, start, end] = place;
  const book = readBook(library, id);
  const lines = readChapterLines(library, id, chapter);
  const spans = [{ line, start, end }];
  if (book === null || lines === null || !areInText(lines, spans)) return null;
  return { book, passage: { book: id, chapter, line, start, end }, text: joinPassages(lines, spans) };
}
