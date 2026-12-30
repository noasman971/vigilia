/** Une page de livre, rangée sous ses titres. Pur. */
import type { BookLine } from '@vigilia/content-schema';
import { joinCutWords } from './book-words.ts';
import type { SourceBlock } from './wikisource-html.ts';

export type PageSection = { readonly heading: string; readonly blocks: readonly SourceBlock[] };

/** Ce qui suit chaque titre. @throws Un texte précède le premier titre : il se perdrait. */
export function listSections(blocks: readonly SourceBlock[]): readonly PageSection[] {
  const sections: { heading: string; blocks: SourceBlock[] }[] = [];
  for (const block of blocks) {
    const open = sections.at(-1);
    if (block.kind === 'heading') sections.push({ heading: block.text, blocks: [] });
    else if (open === undefined) throw new Error(`Texte avant le premier titre : ${block.text.slice(0, 60)}`);
    else open.blocks.push(block);
  }
  return sections;
}

/** Longueur des premiers mots, qui tiennent lieu de titre dans la table. */
const START_LENGTH = 50;

/** Premiers mots, sans couper un mot ni finir sur un signe. */
export function readStart(line: BookLine | undefined): string {
  const text = typeof line === 'string' ? line.replace(/[⟦⟧]/gu, '') : '';
  const cut = text.length > START_LENGTH ? text.slice(0, text.lastIndexOf(' ', START_LENGTH)) : text;
  return cut.replace(/[\s.,;:!?»]+$/u, '');
}

/** Lignes d'un chapitre, ses mots recollés. @throws Un mot coupé que `cutWords` ne nomme pas. */
export const writeLines = (
  id: string,
  blocks: readonly SourceBlock[],
  cutWords: readonly string[],
): BookLine[] =>
  blocks.map(({ kind, text }) => {
    const whole = joinCutWords(id, text, cutWords);
    return kind === 'centered' ? { centered: whole } : whole;
  });
