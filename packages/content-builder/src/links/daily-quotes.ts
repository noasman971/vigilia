/**
 * Paroles des Pères, une par jour de l'année : `packages/content-builder/daily-quotes.json`. Le fichier ne porte aucune phrase, mais
 * une adresse et une empreinte ; la construction relit chaque passage dans le livre, et s'arrête s'il n'est plus celui qu'on a choisi.
 *
 * Un jour : `"12-25": ["cite-de-dieu", "20.29", 2, 640, 760, "<empreinte>"]`, soit le livre, le chapitre, l'alinéa, le début, la fin,
 * et les 32 premiers chiffres du SHA-256 du passage.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { BookChapterDocument, DailyQuotesDocument, QuotedPassage } from '@vigilia/content-schema';
import * as z from 'zod';
import { readShownText } from './shown-text.ts';

const DAILY_QUOTES_PATH = fileURLToPath(new URL('../../daily-quotes.json', import.meta.url));
export const DAILY_QUOTES_DOCUMENT = 'links/quotes';

const DIGEST_LENGTH = 32;
const rank = z.number().int().nonnegative();
const listSchema = z.record(
  z.string().regex(/^\d\d-\d\d$/u),
  z.tuple([z.string(), z.string(), rank, rank, rank, z.string().length(DIGEST_LENGTH)]),
);

/** Passages choisis, par jour, « 02-29 » compris : l'adresse, puis l'empreinte. */
export type DailyQuotes = Readonly<Record<string, readonly [...QuotedPassage, digest: string]>>;

/** @throws Fichier absent, ou d'une autre forme. */
export const readDailyQuotes = (path = DAILY_QUOTES_PATH): DailyQuotes =>
  listSchema.parse(JSON.parse(readFileSync(path, 'utf8')));

export const digestQuote = (text: string): string =>
  createHash('sha256').update(text).digest('hex').slice(0, DIGEST_LENGTH);

export type PlacedQuotes = {
  /** Jours dont le livre est dans cette base. */
  readonly document: DailyQuotesDocument;
  /** Livres nommés qui n'y sont pas : leurs jours n'ont pas de parole. */
  readonly missingBooks: readonly string[];
};

/**
 * @param books Documents de la base des livres.
 * @throws Le livre est là, et le passage n'est plus celui qui a été choisi : rien n'entre dans l'app sans qu'on l'ait relu.
 */
export function placeDailyQuotes(quotes: DailyQuotes, books: ReadonlyMap<string, unknown>): PlacedQuotes {
  const document: Record<string, QuotedPassage> = {};
  const missingBooks = new Set<string>();
  for (const [day, [book, chapter, line, start, end, digest]] of Object.entries(quotes)) {
    if (!books.has(`book/${book}`)) {
      missingBooks.add(book);
      continue;
    }
    const stored = books.get(`book/${book}/${chapter}`) as BookChapterDocument | undefined;
    const text = readShownText(stored?.lines[line])?.slice(start, end) ?? '';
    if (digestQuote(text) !== digest) {
      const place = `${book}, ${chapter}, alinéa ${line}`;
      throw new Error(
        `Parole du ${day} : le passage a changé (${place}). Relis-le, puis refais son empreinte.`,
      );
    }
    document[day] = [book, chapter, line, start, end];
  }
  return { document, missingBooks: [...missingBooks] };
}

/** Ligne du compte rendu. */
export function describeQuotes({ document, missingBooks }: PlacedQuotes): string {
  const count = Object.keys(document).length;
  const missing = missingBooks.length === 0 ? '' : ` ; livres absents : ${missingBooks.join(', ')}`;
  return `Paroles des Pères : ${count} ${count > 1 ? 'jours' : 'jour'}${missing}.`;
}
