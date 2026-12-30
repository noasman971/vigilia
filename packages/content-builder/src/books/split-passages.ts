/**
 * Un livre que sa source coupe en courts passages, « 1. », « 2. »…, qui repartent de 1 à chaque partie. Un passage fait un chapitre : ses premiers mots
 * tiennent lieu de titre. Le plan dit combien il y en a par partie. Pur.
 */
import type { BookChapterEntry, BookLine, BookPart } from '@vigilia/content-schema';
import { listSections, readStart, writeLines, type PageSection } from './page-sections.ts';
import type { SplitBook } from './split-book.ts';
import type { SourceBlock } from './wikisource-html.ts';

export type PassagesPlan = {
  readonly parts: readonly {
    readonly name: string;
    /** Nombre de passages numérotés. */
    readonly count: number;
  }[];
  /** Mots que la page imprimée coupe, entiers. */
  readonly cutWords: readonly string[];
};

/**
 * Les passages de chaque partie, dans l'ordre : autant de listes que de nombres dans `parts`.
 * @throws Un passage manque, est de trop, n'est pas à sa place, ou n'a pas de texte.
 */
export function groupPassages(
  blocks: readonly SourceBlock[],
  parts: readonly { readonly name: string; readonly count: number }[],
): readonly (readonly PageSection[])[] {
  const sections = listSections(blocks);
  let read = 0;
  const groups = parts.map(({ name, count }) => {
    const group = sections.slice(read, read + count);
    group.forEach(({ heading, blocks: passage }, rank) => {
      const number = String(rank + 1);
      if (heading !== `${number}.`) throw new Error(`${name} : « ${heading} » à la place de « ${number}. ».`);
      if (passage.length === 0) throw new Error(`${name}, ${number} : aucun texte.`);
    });
    read += count;
    return group;
  });
  if (sections.length !== read) throw new Error(`${sections.length} passages, ${read} attendus.`);
  return groups;
}

export const listMisprints = (blocks: readonly SourceBlock[]): SplitBook['misprints'] =>
  blocks.flatMap(({ misprints }) => misprints ?? []);

/** @throws La source n'a pas les passages du plan. */
export function splitPassages(blocks: readonly SourceBlock[], { parts, cutWords }: PassagesPlan): SplitBook {
  const chapters: Record<string, readonly BookLine[]> = {};
  const groups = groupPassages(blocks, parts);
  return {
    parts: parts.map(({ name }, index): BookPart => {
      const entries = (groups[index] ?? []).map(({ blocks: passage }, rank): BookChapterEntry => {
        const id = `${index + 1}.${rank + 1}`;
        const lines = writeLines(id, passage, cutWords);
        chapters[id] = lines;
        return { id, number: String(rank + 1), title: '', start: readStart(lines[0]) };
      });
      return { name, title: '', chapters: entries };
    }),
    chapters,
    misprints: listMisprints(blocks),
  };
}
