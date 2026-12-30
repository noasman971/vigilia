/**
 * Un livre sans table imprimée, découpé par les titres de sa page. Le plan dit leur forme, leur nombre et leurs numéros, jamais leurs mots : le
 * dépôt est public. L'empreinte de la recette garde les mots. Ce qui manque au livre imprimé se dit à sa place. Pur.
 */
import type { BookChapterEntry, BookLine, BookMisprint, BookPart, BookUnit } from '@vigilia/content-schema';
import { addGaps, checkGaps, type BookGap } from './book-gaps.ts';
import { foldWords } from './book-words.ts';
import { listSections, writeLines } from './page-sections.ts';
import type { SplitBook } from './split-book.ts';
import type { SourceBlock } from './wikisource-html.ts';

export type PlannedPart = {
  readonly name: string;
  readonly title: string;
  readonly unit?: BookUnit;
  /** Nom de ce qui ouvre la partie, sans numéro. */
  readonly opening: string;
  /** Nombre de sections numérotées, à partir de 1. */
  readonly count: number;
};

export type SectionPlan = {
  readonly parts: readonly PlannedPart[];
  /** Titre numéroté de la page : son numéro, puis ses mots. */
  readonly numbered: RegExp;
  readonly gaps: readonly BookGap[];
  /** Mots que la page imprimée coupe, entiers. */
  readonly cutWords: readonly string[];
};

/** Numéro et titre de la section attendue. @throws La page a autre chose à sa place. */
function readHeading(heading: string, expected: number, { name, opening }: PlannedPart, numbered: RegExp) {
  const [, number, title] = numbered.exec(heading) ?? [];
  if (expected === 0) {
    if (foldWords(heading) === foldWords(opening)) return { number: null, title: opening };
    throw new Error(`${name} : « ${heading} » à la place de « ${opening} ».`);
  }
  if (number === String(expected) && title !== undefined) return { number, title };
  throw new Error(`${name} : « ${heading} » à la place du titre ${expected}.`);
}

function readLines(id: string, blocks: readonly SourceBlock[], { gaps, cutWords }: SectionPlan) {
  if (!blocks.some(({ kind }) => kind === 'paragraph')) throw new Error(`Chapitre ${id} : aucun texte.`);
  return addGaps(id, writeLines(id, blocks, cutWords), gaps);
}

/** @throws Le livre n'est pas celui que le plan décrit. */
export function splitSections(blocks: readonly SourceBlock[], plan: SectionPlan): SplitBook {
  const found = [...listSections(blocks)];
  const chapters: Record<string, readonly BookLine[]> = {};
  const misprints: BookMisprint[] = [];
  const parts = plan.parts.map((part, index): BookPart => {
    const entries = Array.from({ length: part.count + 1 }, (_, expected): BookChapterEntry => {
      const section = found.shift();
      if (section === undefined) throw new Error(`${part.name} : la page finit avant le titre ${expected}.`);
      const id = `${index + 1}.${expected}`;
      const heading = readHeading(section.heading, expected, part, plan.numbered);
      chapters[id] = readLines(id, section.blocks, plan);
      misprints.push(...section.blocks.flatMap((block) => block.misprints ?? []));
      return { id, ...heading };
    });
    const { name, title, unit } = part;
    return { name, title, ...(unit && { unit }), chapters: entries };
  });
  const [extra] = found;
  if (extra !== undefined) throw new Error(`« ${extra.heading} » à la place de la fin du livre.`);
  checkGaps(plan.gaps, chapters);
  return { parts, chapters, misprints };
}
