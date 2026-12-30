/** D'une réponse de Wikisource aux documents d'un livre (`book/<id>`, `book/<id>/<chapitre>`). Pur. */
import { createHash } from 'node:crypto';
import type { BookChapterDocument, BookDocument, BookSummary } from '@vigilia/content-schema';
import * as z from 'zod';
import type { SplitBook } from './split-book.ts';
import { readBlocks, type SourceBlock } from './wikisource-html.ts';

export type BookRecipe = {
  /** Sa source : sa fiche, et son dossier dans la bibliothèque. */
  readonly source: string;
  /** Son nom dans les documents, et dans l'adresse de l'écran. */
  readonly id: string;
  /** Page de Wikisource qui porte tout le livre : une seule demande. */
  readonly page: string;
  /** Ancre du titre où le texte commence. */
  readonly start: string;
  /** Empreinte du texte contrôlé : Wikisource se modifie, et rien n'entre dans l'app sans qu'on l'ait vu. */
  readonly digest: string;
  readonly about: Omit<BookDocument, 'date' | 'misprints' | 'parts'>;
  /** Découpe la page en parties et en chapitres. @throws Ce n'est pas le livre attendu. */
  readonly split: (blocks: readonly SourceBlock[]) => SplitBook;
};

export type BuiltBook = {
  /** Sa ligne dans la liste `books`, que tous les livres font ensemble. */
  readonly parts: { readonly books: Readonly<Record<string, BookSummary>> };
  readonly documents: Readonly<Record<string, BookDocument | BookChapterDocument>>;
  readonly digest: string;
};

const answerSchema = z.object({ parse: z.object({ text: z.string() }) });

/** « V » : le livre est dit validé. Ses pages, elles, n'ont parfois eu qu'un relecteur : le lire sur chacune (docs/livres.md). */
const VALIDATED = /class="ws-progress">V</u;

/**
 * @param date Jour de la demande, « 2026-12-29 ».
 * @throws Réponse d'une autre forme, page non validée, livre qui n'est pas celui que la recette décrit.
 */
export function buildBook(answer: unknown, { id, start, about, split }: BookRecipe, date: string): BuiltBook {
  const read = answerSchema.safeParse(answer);
  if (!read.success) throw new Error('Réponse de Wikisource illisible.');
  const { text } = read.data.parse;
  if (!VALIDATED.test(text)) throw new Error('Cette page de Wikisource n’est pas validée.');
  const { parts, chapters, misprints } = split(readBlocks(text, start));
  const name = `book/${id}`;
  const { title, author, translator, father } = about;
  return {
    parts: { books: { [id]: { title, author, translator, ...(father && { father }) } } },
    documents: {
      [name]: { ...about, date, misprints, parts },
      ...Object.fromEntries(
        Object.entries(chapters).map(([chapter, lines]) => [`${name}/${chapter}`, { lines }]),
      ),
    },
    digest: createHash('sha256').update(JSON.stringify({ parts, chapters })).digest('hex'),
  };
}
