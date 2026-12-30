/**
 * Un livre dont chaque partie et chaque chapitre porte son titre : « LIVRE PREMIER », un sommaire, puis « I », le titre du chapitre et son texte. Le plan
 * ne dit que le nom des parties et leur nombre de chapitres : les titres viennent de la page, et l'empreinte de la recette les garde. Pur.
 */
import type { BookChapterEntry, BookLine, BookMisprint, BookPart } from '@vigilia/content-schema';
import { listSections, writeLines, type PageSection } from './page-sections.ts';
import { writeRoman } from './roman-numbers.ts';
import type { SplitBook } from './split-book.ts';
import type { SourceBlock } from './wikisource-html.ts';

export type TitledPart = {
  /** Son titre dans la page : « LIVRE PREMIER ». */
  readonly heading: string;
  readonly name: string;
  /** Nombre de chapitres. */
  readonly count: number;
};

export type TitledPlan = {
  readonly parts: readonly TitledPart[];
  /** Mots que la page imprimée coupe, entiers. */
  readonly cutWords: readonly string[];
};

const END: PageSection = { heading: 'fin du texte', blocks: [] };

/** Un titre, sans son point final ni ses italiques. */
export const readTitle = (text: string): string => text.replace(/[⟦⟧]|\.$/gu, '');

/** Le sommaire de la partie, seul entre son titre et le premier chapitre. */
function readSummary({ name }: TitledPart, blocks: readonly SourceBlock[]): string {
  const [summary] = blocks;
  if (summary !== undefined && blocks.length === 1) return readTitle(summary.text);
  const count = `${blocks.length} alinéa${blocks.length > 1 ? 's' : ''}`;
  throw new Error(`${name} : ${count} avant le chapitre I, 1 attendu.`);
}

/** @throws La page n'a pas les parties et les chapitres du plan, dans l'ordre. */
export function splitTitled(blocks: readonly SourceBlock[], { parts, cutWords }: TitledPlan): SplitBook {
  const sections = [...listSections(blocks)];
  const next = (): PageSection => sections.shift() ?? END;
  const chapters: Record<string, readonly BookLine[]> = {};
  const misprints: BookMisprint[] = [];

  const readChapter = (id: string, number: string, name: string): BookChapterEntry => {
    const { heading, blocks: text } = next();
    if (!heading.startsWith(`${number} `)) {
      throw new Error(`${name} : « ${heading} » à la place du chapitre ${number}.`);
    }
    if (text.length === 0) throw new Error(`Chapitre ${id} : aucun texte.`);
    chapters[id] = writeLines(id, text, cutWords);
    misprints.push(...text.flatMap((block) => block.misprints ?? []));
    return { id, number, title: readTitle(heading.slice(number.length + 1)) };
  };

  const split = parts.map((part, index): BookPart => {
    const { heading, blocks: opening } = next();
    if (heading !== part.heading) throw new Error(`« ${heading} » à la place de « ${part.heading} ».`);
    const title = readSummary(part, opening);
    const entries = Array.from({ length: part.count }, (_, rank) =>
      readChapter(`${index + 1}.${rank + 1}`, writeRoman(rank + 1), part.name),
    );
    return { name: part.name, title, chapters: entries };
  });
  const [extra] = sections;
  if (extra !== undefined) throw new Error(`« ${extra.heading} » à la place de la fin du livre.`);
  return { parts: split, chapters, misprints };
}
