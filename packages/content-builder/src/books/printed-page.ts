/** Une copie lue à la machine garde des traces de la page imprimée : ici, les ôter sans changer un mot du livre. Pur. */
import type { SourceBlock } from './wikisource-html.ts';

/** « (247) » : trois chiffres seuls. Un renvoi à la Bible nomme toujours son livre. */
const PAGE_NUMBER = / ?\(\d{3}\)/gu;

export const dropPageNumbers = (blocks: readonly SourceBlock[]): readonly SourceBlock[] =>
  blocks.map((block) => ({ ...block, text: block.text.replace(PAGE_NUMBER, '') }));

/** Des pages qui se suivent dans un tome, et celles dont la copie n'a pas le numéro. */
export type PageRun = { readonly first: number; readonly last: number; readonly missing: readonly number[] };

const listPages = ({ first, last, missing }: PageRun): readonly number[] =>
  Array.from({ length: last - first + 1 }, (_, rank) => first + rank).filter(
    (page) => !missing.includes(page),
  );

/**
 * Comme `dropPageNumbers`, quand le livre écrit aussi des versets entre parenthèses, « (7) » : les numéros de page se reconnaissent à leur suite.
 * @throws Un numéro attendu ne se trouve pas après celui de la page d'avant.
 */
export function dropPageRuns(
  blocks: readonly SourceBlock[],
  runs: readonly PageRun[],
): readonly SourceBlock[] {
  const texts = blocks.map(({ text }) => text);
  let [at, from] = [0, 0];
  for (const page of runs.flatMap(listPages)) {
    const mark = `(${page})`;
    let place = texts[at]?.indexOf(mark, from) ?? -1;
    while (place === -1 && at < texts.length - 1) {
      at += 1;
      place = texts[at]?.indexOf(mark) ?? -1;
    }
    const text = texts[at];
    if (text === undefined || place === -1) throw new Error(`Page ${page} : son numéro manque.`);
    const before = text.slice(0, place).trimEnd();
    texts[at] = before + text.slice(place + mark.length);
    from = before.length;
  }
  return blocks.map((block, index) => ({ ...block, text: texts[index] ?? block.text }));
}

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
