/** Une page de livre, rangée sous ses titres. Pur. */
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
