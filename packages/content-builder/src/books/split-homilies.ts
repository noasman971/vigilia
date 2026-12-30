/**
 * Un recueil d'homélies, dont la source numérote les passages : « 1. », « 2. »… Une homélie fait un chapitre, et le numéro de chaque passage
 * reste au milieu de la page, pour s'y retrouver. Le titre des homélies n'est pas dans leurs pages : le plan le dit, avec leur nombre de passages. Pur.
 */
import type { BookChapterEntry, BookLine } from '@vigilia/content-schema';
import { listSections, writeLines } from './page-sections.ts';
import { writeRoman } from './roman-numbers.ts';
import type { SplitBook } from './split-book.ts';
import type { SourceBlock } from './wikisource-html.ts';

export type HomiliesPlan = {
  /** Nom de la seule partie du livre. */
  readonly name: string;
  readonly homilies: readonly {
    readonly title: string;
    /** Nombre de passages numérotés. */
    readonly count: number;
  }[];
  /** Mots que la page imprimée coupe, entiers. */
  readonly cutWords: readonly string[];
};

/** @throws Un passage manque, est de trop, n'est pas à sa place, ou n'a pas de texte. */
export function splitHomilies(blocks: readonly SourceBlock[], plan: HomiliesPlan): SplitBook {
  const sections = listSections(blocks);
  const chapters: Record<string, readonly BookLine[]> = {};
  let read = 0;
  const entries = plan.homilies.map(({ title, count }, index): BookChapterEntry => {
    const id = `1.${index + 1}`;
    chapters[id] = sections.slice(read, read + count).flatMap(({ heading, blocks: passage }, rank) => {
      const number = String(rank + 1);
      if (heading !== `${number}.`) {
        throw new Error(`${title} : « ${heading} » à la place de « ${number}. ».`);
      }
      if (passage.length === 0) throw new Error(`${title}, ${number} : aucun texte.`);
      return [{ centered: number }, ...writeLines(id, passage, plan.cutWords)];
    });
    read += count;
    return { id, number: writeRoman(index + 1), title };
  });
  if (sections.length !== read) throw new Error(`${sections.length} passages, ${read} attendus.`);
  const misprints = sections.flatMap((section) => section.blocks.flatMap((block) => block.misprints ?? []));
  return { parts: [{ name: plan.name, title: '', unit: 'homily', chapters: entries }], chapters, misprints };
}
