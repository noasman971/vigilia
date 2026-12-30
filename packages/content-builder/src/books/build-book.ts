/** D'une réponse de Wikisource aux documents d'un livre (`book/<id>`, `book/<id>/<chapitre>`). Pur. */
import { createHash } from 'node:crypto';
import type { BookChapterDocument, BookCorrection, BookDocument, BookSummary } from '@vigilia/content-schema';
import * as z from 'zod';
import type { SplitBook } from './split-book.ts';
import { readBlocks, type SourceBlock } from './wikisource-html.ts';

export type BookPage = {
  readonly page: string;
  /** Ancre du titre où le texte commence. */
  readonly start: string;
  /** « C » : la page est dite « corrigée », pas encore « validée ». Absent : validée. */
  readonly progress?: 'C' | 'V';
};

export type BookRecipe = {
  /** Sa source : sa fiche, et son dossier dans la bibliothèque. */
  readonly source: string;
  /** Son nom dans les documents, et dans l'adresse de l'écran. */
  readonly id: string;
  /** Pages de Wikisource qui portent le livre, dans l'ordre du texte : une demande chacune. */
  readonly pages: readonly BookPage[];
  /** Fautes de copie vues sur l'image de la page. */
  readonly corrections?: readonly BookCorrection[];
  /** Empreinte du texte contrôlé : Wikisource se modifie, et rien n'entre dans l'app sans qu'on l'ait vu. */
  readonly digest: string;
  readonly about: Omit<BookDocument, 'date' | 'misprints' | 'corrections' | 'parts'>;
  /** Découpe les pages, mises bout à bout, en parties et en chapitres. @throws Ce n'est pas le livre attendu. */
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
const PROGRESS = /class="ws-progress">(\w+)</u;

const countPages = (count: number): string => (count > 1 ? `${count} pages reçues` : `${count} page reçue`);

/** @throws Réponse d'une autre forme, ou page non validée. */
function readPage(answer: unknown, { page, start, progress = 'V' }: BookPage): readonly SourceBlock[] {
  const read = answerSchema.safeParse(answer);
  if (!read.success) throw new Error(`${page} : réponse de Wikisource illisible.`);
  const { text } = read.data.parse;
  const found = PROGRESS.exec(text)?.[1] ?? '?';
  if (found !== progress) {
    throw new Error(`${page} : cette page de Wikisource est notée « ${found} », « ${progress} » attendu.`);
  }
  return readBlocks(text, start);
}

/** @throws Le passage n'est pas une fois, et une seule, dans le texte. */
function correct(blocks: readonly SourceBlock[], { copied, shown }: BookCorrection): readonly SourceBlock[] {
  const count = blocks.reduce((sum, { text }) => sum + text.split(copied).length - 1, 0);
  if (count !== 1) throw new Error(`« ${copied} » : ${count} fois dans le texte, une seule attendue.`);
  return blocks.map((block) => ({ ...block, text: block.text.split(copied).join(shown) }));
}

/**
 * @param answers Réponses de Wikisource, dans l'ordre des pages de la recette.
 * @param date Jour de la demande, « 2026-12-29 ».
 * @throws Page absente, illisible ou non validée, livre qui n'est pas celui que la recette décrit.
 */
export function buildBook(answers: readonly unknown[], recipe: BookRecipe, date: string): BuiltBook {
  const { id, pages, about, corrections = [], split } = recipe;
  if (answers.length !== pages.length) {
    throw new Error(`${countPages(answers.length)}, ${pages.length} attendues.`);
  }
  const blocks = pages.flatMap((page, index) => readPage(answers[index], page));
  const { parts, chapters, misprints } = split(corrections.reduce(correct, blocks));
  const name = `book/${id}`;
  const { title, author, translator, father } = about;
  return {
    parts: { books: { [id]: { title, author, translator, ...(father && { father }) } } },
    documents: {
      [name]: { ...about, date, misprints, ...(corrections.length > 0 && { corrections }), parts },
      ...Object.fromEntries(
        Object.entries(chapters).map(([chapter, lines]) => [`${name}/${chapter}`, { lines }]),
      ),
    },
    digest: createHash('sha256').update(JSON.stringify({ parts, chapters })).digest('hex'),
  };
}
