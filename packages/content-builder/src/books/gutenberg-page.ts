/**
 * Un livre de Project Gutenberg : une seule page le porte en entier. Le site laisse prendre et changer un livre du domaine public, à condition d'en
 * ôter son nom (licence jointe à chaque livre, 1.C, lue le 30 décembre 2026) : la recette nomme donc celui qui a transcrit le livre, et la fiche dit
 * d'où vient le fichier. Pur.
 */
import { readBlocks, type SourceBlock } from './wikisource-html.ts';

export type GutenbergPage = {
  /** Son numéro dans la collection. */
  readonly ebook: number;
  /** Titre où le texte commence. */
  readonly first: string;
  /** Titre qui suit la fin du texte. */
  readonly after: string;
};

export const describeGutenbergUrl = ({ ebook }: GutenbergPage): string =>
  `https://www.gutenberg.org/cache/epub/${ebook}/pg${ebook}-images.html`;

/** Place d'un titre. @throws Il n'est pas une fois, et une seule, dans la page. */
function findHeading(html: string, heading: string, ebook: number): number {
  const places = [...html.matchAll(/<h2[^>]*>([^<]*)<\/h2>/gu)].filter(
    ([, text]) => text?.trim() === heading,
  );
  if (places.length === 1) return places[0]!.index;
  throw new Error(`Livre ${ebook} : « ${heading} » ${places.length} fois en titre, 1 attendue.`);
}

/** @throws Page d'une autre forme. */
export function readGutenbergPage(
  answer: unknown,
  { ebook, first, after }: GutenbergPage,
): readonly SourceBlock[] {
  if (typeof answer !== 'string') throw new Error(`Livre ${ebook} : réponse illisible.`);
  return readBlocks(answer.slice(findHeading(answer, first, ebook), findHeading(answer, after, ebook)));
}
