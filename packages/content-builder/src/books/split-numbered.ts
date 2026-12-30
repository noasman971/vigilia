/**
 * Un livre dont les chapitres n'ont qu'un numéro, au début de leur premier alinéa : « II. L'homme… ». Les numéros se suivent, et le dernier
 * est dans le plan, avec ceux que le livre imprimé passe ou écrit mal : un chapitre ne peut ni manquer ni en cacher un autre. Pur.
 */
import type { BookChapterEntry, BookLine, BookMisprint, BookPart } from '@vigilia/content-schema';
import { foldWords } from './book-words.ts';
import { listSections, writeLines, type PageSection } from './page-sections.ts';
import { writeRoman } from './roman-numbers.ts';
import type { SplitBook } from './split-book.ts';
import type { SourceBlock } from './wikisource-html.ts';

export type NumberedPart = {
  readonly name: string;
  /** Son titre dans la page, avec ses minuscules ; absent : son nom. */
  readonly heading?: string;
  /** Numéro du dernier chapitre. */
  readonly count: number;
  /** Le livre imprimé n'écrit pas « I. » en tête du premier chapitre. */
  readonly startsUnnumbered?: boolean;
  /** Numéros que le livre imprimé passe : leur texte suit celui du chapitre d'avant. */
  readonly skipped?: readonly number[];
  /** Numéros que le livre imprimé écrit mal : le vrai, puis ce qu'on y lit. */
  readonly misnumbered?: Readonly<Record<number, string>>;
};

export type NumberedPlan = {
  readonly parts: readonly NumberedPart[];
  /** Mots que la page imprimée coupe, entiers. */
  readonly cutWords: readonly string[];
};

const NUMBER = /^([IVXLC]+)\.\s*/u;
/** Longueur des premiers mots, qui tiennent lieu de titre dans la table. */
const START_LENGTH = 50;

/** Premiers mots, sans couper un mot ni finir sur un signe. */
function readStart(line: BookLine | undefined): string {
  const text = typeof line === 'string' ? line.replace(/[⟦⟧]/gu, '') : '';
  const cut = text.length > START_LENGTH ? text.slice(0, text.lastIndexOf(' ', START_LENGTH)) : text;
  return cut.replace(/[\s.,;:!?»]+$/u, '');
}

const count = (number: number, word: string): string => `${number} ${word}${number > 1 ? 's' : ''}`;

type NumberedChapter = { readonly rank: number; readonly blocks: readonly SourceBlock[] };

function groupChapters({ blocks }: PageSection, part: NumberedPart): NumberedChapter[] {
  const { name, count: last, startsUnnumbered = false, skipped = [], misnumbered = {} } = part;
  const ranks = Array.from({ length: last }, (_, index) => index + 1).filter(
    (rank) => !skipped.includes(rank),
  );
  const chapters: SourceBlock[][] = [];
  for (const [index, block] of blocks.entries()) {
    const number = NUMBER.exec(block.text)?.[1];
    if (startsUnnumbered && index === 0 && number === undefined) {
      chapters.push([block]);
      continue;
    }
    if (number === undefined) {
      const open = chapters.at(-1);
      if (open === undefined) throw new Error(`${name} : texte avant le chapitre I.`);
      open.push(block);
      continue;
    }
    const rank = ranks[chapters.length] ?? last + 1;
    const next = misnumbered[rank] ?? writeRoman(rank);
    if (number !== next)
      throw new Error(`${name} : chapitre « ${number} » à la place de « ${writeRoman(rank)} ».`);
    chapters.push([{ ...block, text: block.text.replace(NUMBER, '') }]);
  }
  if (chapters.length !== ranks.length) {
    throw new Error(`${name} : ${count(chapters.length, 'chapitre')}, ${ranks.length} attendus.`);
  }
  return ranks.map((rank, index) => ({ rank, blocks: chapters[index] ?? [] }));
}

/** @throws Les pages n'ont pas les parties et les chapitres du plan. */
export function splitNumbered(blocks: readonly SourceBlock[], plan: NumberedPlan): SplitBook {
  const sections = listSections(blocks);
  if (sections.length !== plan.parts.length) {
    throw new Error(`${count(sections.length, 'partie')}, ${plan.parts.length} attendues.`);
  }
  const chapters: Record<string, readonly BookLine[]> = {};
  const misprints: BookMisprint[] = [];
  const parts = plan.parts.map((part, index): BookPart => {
    const section = sections[index] ?? { heading: '', blocks: [] };
    const expected = part.heading ?? part.name;
    if (foldWords(section.heading) !== foldWords(expected)) {
      throw new Error(`« ${section.heading} » à la place de « ${expected} ».`);
    }
    const entries = groupChapters(section, part).map(({ rank, blocks: chapter }): BookChapterEntry => {
      const id = `${index + 1}.${rank}`;
      const lines = writeLines(id, chapter, plan.cutWords);
      chapters[id] = lines;
      misprints.push(...chapter.flatMap((block) => block.misprints ?? []));
      return { id, number: writeRoman(rank), title: '', start: readStart(lines[0]) };
    });
    return { name: part.name, title: '', chapters: entries };
  });
  return { parts, chapters, misprints };
}
