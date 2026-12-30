/** Une copie lue à la machine garde des traces de la page imprimée : ici, les ôter sans changer un mot du livre. Pur. */
import type { SourceBlock } from './wikisource-html.ts';

/** « (247) » : trois chiffres seuls. Un renvoi à la Bible nomme toujours son livre. */
const PAGE_NUMBER = / ?\(\d{3}\)/gu;

export const dropPageNumbers = (blocks: readonly SourceBlock[]): readonly SourceBlock[] =>
  blocks.map((block) => ({ ...block, text: block.text.replace(PAGE_NUMBER, '') }));

/**
 * Les alinéas que la copie coupe au milieu d'une phrase ou d'une citation, là où le livre continue. Un « y est le rappel de la ligne ;
 * s'il ouvre une citation, le début donné le dit : « « Venez ».
 * @param starts Débuts des alinéas à recoudre au précédent, lus face à l'image de la page.
 * @throws Un début n'est pas une fois, et une seule, en tête d'un alinéa qui en suit un autre.
 */
export function joinParagraphs(
  blocks: readonly SourceBlock[],
  starts: readonly string[],
): readonly SourceBlock[] {
  const read = ({ text }: SourceBlock): string => text.replace(/^«\s*/u, '');
  return starts.reduce((all, start) => {
    const found = all.filter((block) => read(block).startsWith(read({ kind: 'paragraph', text: start })));
    const [block] = found;
    const index = block === undefined ? 0 : all.indexOf(block);
    const before = all[index - 1];
    if (block === undefined || found.length > 1 || before?.kind !== 'paragraph')
      throw new Error(`Alinéa « ${start} » : rien à recoudre, ou plusieurs.`);
    const kept = before.text.trimEnd();
    const joined = { ...before, text: `${kept} ${start.startsWith('«') ? block.text : read(block)}` };
    return [...all.slice(0, index - 1), joined, ...all.slice(index + 1)];
  }, blocks);
}
