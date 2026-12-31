/** Des réponses d'un site aux documents d'un livre (`book/<id>`, `book/<id>/<chapitre>`). Pur. */
import { createHash } from 'node:crypto';
import type { BookChapterDocument, BookCorrection, BookDocument, BookSummary } from '@vigilia/content-schema';
import { readPage, type BookPage } from './book-page.ts';
import type { SplitBook } from './split-book.ts';
import type { SourceBlock } from './wikisource-html.ts';

/** Mots du livre imprimé que l'app ne montre pas : un renvoi à des notes qu'elle n'a pas. */
export type BookRemoval = {
  /** Mots qui le précèdent : ils disent lequel c'est. */
  readonly after: string;
  readonly removed: string;
  /** Page du livre imprimé. */
  readonly page: number;
};

export type BookRecipe = {
  /** Sa source : sa fiche, et son dossier dans la bibliothèque. */
  readonly source: string;
  /** Son nom dans les documents, et dans l'adresse de l'écran. */
  readonly id: string;
  /** Pages qui portent le livre, dans l'ordre du texte : une demande chacune. */
  readonly pages: readonly BookPage[];
  /** Renvois ôtés, un par un ; `about.leftOut` le dit au lecteur. */
  readonly removed?: readonly BookRemoval[];
  /** Fautes de copie vues sur l'image de la page. */
  readonly corrections?: readonly BookCorrection[];
  /** Empreinte du texte contrôlé : un site se modifie, et rien n'entre dans l'app sans qu'on l'ait vu. */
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

const countPages = (count: number): string => (count > 1 ? `${count} pages reçues` : `${count} page reçue`);

/** @throws Le passage n'est pas une fois, et une seule, dans le texte. */
function replaceOnce(blocks: readonly SourceBlock[], copied: string, shown: string): readonly SourceBlock[] {
  const count = blocks.reduce((sum, { text }) => sum + text.split(copied).length - 1, 0);
  if (count !== 1) throw new Error(`« ${copied} » : ${count} fois dans le texte, une seule attendue.`);
  return blocks.map((block) => ({ ...block, text: block.text.split(copied).join(shown) }));
}

const correct = (blocks: readonly SourceBlock[], { copied, shown }: BookCorrection) =>
  replaceOnce(blocks, copied, shown);
const remove = (blocks: readonly SourceBlock[], { after, removed }: BookRemoval) =>
  replaceOnce(blocks, `${after}${removed}`, after);

/**
 * @param answers Réponses du site, dans l'ordre des pages de la recette.
 * @param date Jour de la demande, « 2026-12-29 ».
 * @throws Page absente, illisible ou non validée, livre qui n'est pas celui que la recette décrit.
 */
export function buildBook(answers: readonly unknown[], recipe: BookRecipe, date: string): BuiltBook {
  const { id, pages, about, removed = [], corrections = [], split } = recipe;
  if (answers.length !== pages.length) {
    throw new Error(`${countPages(answers.length)}, ${pages.length} attendues.`);
  }
  const blocks = pages.flatMap((page, index) => readPage(answers[index], page));
  const { parts, chapters, misprints } = split(corrections.reduce(correct, removed.reduce(remove, blocks)));
  const name = `book/${id}`;
  const { title, author, translator, father, ancient } = about;
  return {
    parts: {
      books: { [id]: { title, author, translator, ...(father && { father }), ...(ancient && { ancient }) } },
    },
    documents: {
      [name]: { ...about, date, misprints, ...(corrections.length > 0 && { corrections }), parts },
      ...Object.fromEntries(
        Object.entries(chapters).map(([chapter, lines]) => [`${name}/${chapter}`, { lines }]),
      ),
    },
    digest: createHash('sha256').update(JSON.stringify({ parts, chapters })).digest('hex'),
  };
}
