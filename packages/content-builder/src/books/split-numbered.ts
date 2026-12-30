/**
 * Un livre dont les chapitres n'ont qu'un numéro, au début de leur premier alinéa : « II. L'homme… ». Les numéros se suivent, et leur nombre
 * est dans le plan : un chapitre ne peut ni manquer ni en cacher un autre. Pur.
 */
import type { BookChapterEntry, BookLine, BookMisprint, BookPart } from '@vigilia/content-schema';
import { foldWords } from './book-words.ts';
import { listSections, writeLines, type PageSection } from './page-sections.ts';
import { writeRoman } from './roman-numbers.ts';
import type { SplitBook } from './split-book.ts';
import type { SourceBlock } from './wikisource-html.ts';

export type NumberedPart = {
  /** Son titre dans la page, avec ses minuscules. */
  readonly name: string;
  /** Nombre de chapitres. */
  readonly count: number;
};

export type NumberedPlan = {
  readonly parts: readonly NumberedPart[];
  /** Mots que la page imprimée coupe, entiers. */
  readonly cutWords: readonly string[];
};

const NUMBER = /^([IVXLC]+)\. /u;
/** Longueur des premiers mots, qui tiennent lieu de titre dans la table. */
const START_LENGTH = 50;

/** Premiers mots, sans couper un mot ni finir sur un signe. */
function readStart(line: BookLine | undefined): string {
  const text = typeof line === 'string' ? line.replace(/[⟦⟧]/gu, '') : '';
  const cut = text.length > START_LENGTH ? text.slice(0, text.lastIndexOf(' ', START_LENGTH)) : text;
  return cut.replace(/[\s.,;:!?»]+$/u, '');
}

const count = (number: number, word: string): string => `${number} ${word}${number > 1 ? 's' : ''}`;

function groupChapters({ blocks }: PageSection, { name, count: expected }: NumberedPart): SourceBlock[][] {
  const chapters: SourceBlock[][] = [];
  for (const block of blocks) {
    const number = NUMBER.exec(block.text)?.[1];
    if (number === undefined) {
      const open = chapters.at(-1);
      if (open === undefined) throw new Error(`${name} : texte avant le chapitre I.`);
      open.push(block);
      continue;
    }
    const next = writeRoman(chapters.length + 1);
    if (number !== next) throw new Error(`${name} : chapitre « ${number} » à la place de « ${next} ».`);
    chapters.push([{ ...block, text: block.text.replace(NUMBER, '') }]);
  }
  if (chapters.length !== expected) {
    throw new Error(`${name} : ${count(chapters.length, 'chapitre')}, ${expected} attendus.`);
  }
  return chapters;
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
    if (foldWords(section.heading) !== foldWords(part.name)) {
      throw new Error(`« ${section.heading} » à la place de « ${part.name} ».`);
    }
    const entries = groupChapters(section, part).map((chapter, rank): BookChapterEntry => {
      const id = `${index + 1}.${rank + 1}`;
      const lines = writeLines(id, chapter, plan.cutWords);
      chapters[id] = lines;
      misprints.push(...chapter.flatMap((block) => block.misprints ?? []));
      return { id, number: writeRoman(rank + 1), title: '', start: readStart(lines[0]) };
    });
    return { name: part.name, title: '', chapters: entries };
  });
  return { parts, chapters, misprints };
}
