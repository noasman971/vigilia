/**
 * Un livre dont le titre de chaque chapitre suit son numéro : « LIVRE PREMIER. », « CHAPITRE PREMIER. », une ligne au milieu de la page, puis le texte.
 * Le plan ne dit que le nom des parties, leur nombre de chapitres et ceux qui n'ont pas de titre. Pur.
 */
import type { BookChapterEntry, BookLine, BookMisprint, BookPart } from '@vigilia/content-schema';
import { addGaps, checkGaps, type BookGap } from './book-gaps.ts';
import { listSections, readStart, writeLines, type PageSection } from './page-sections.ts';
import { writeRoman } from './roman-numbers.ts';
import type { SplitBook } from './split-book.ts';
import { readTitle } from './split-titled.ts';
import type { SourceBlock } from './wikisource-html.ts';

export type ChapteredPart = {
  /** Son titre dans la page : « LIVRE PREMIER. » ; absent si la source, qui met chaque chapitre à part, ne le donne pas. */
  readonly heading?: string;
  readonly name: string;
  /** Titre de son avant-propos ou de sa préface dans la page, ou la phrase qui dit qu'il manque à l'édition ; absent : l'œuvre n'en a pas. */
  readonly opening?: string | { readonly missing: string };
  /** Nombre de chapitres. */
  readonly count: number;
  /** Chapitres à qui le livre ne donne pas de titre. */
  readonly untitled?: readonly number[];
};

/** Une partie que l'édition n'a pas : la table la montre à sa place. */
export type AbsentPart = {
  readonly name: string;
  /** Ce que l'app dit à la place du texte : une phrase écrite pour elle. */
  readonly absent: string;
};

export type ChapterPlan = {
  readonly parts: readonly (ChapteredPart | AbsentPart)[];
  readonly gaps: readonly BookGap[];
  /** Mots que la page imprimée coupe, entiers. */
  readonly cutWords: readonly string[];
};

/** Ce qui peut ouvrir une partie, et son nom dans la table ; toute autre ouverture est un avant-propos. */
const OPENINGS: Readonly<Record<string, string>> = { 'PRÉFACE.': 'Préface', 'PROLOGUE.': 'Prologue' };

const END: PageSection = { heading: 'fin du texte', blocks: [] };

/** Ce que le découpage a déjà lu : il prend les titres dans l'ordre et garde chaque chapitre. */
type Reader = {
  /** @throws Le titre suivant n'est pas celui que l'on attend. */
  readonly take: (expected: string, where?: string) => readonly SourceBlock[];
  /** @throws Le chapitre n'a pas de texte. */
  readonly keep: (id: string, text: readonly SourceBlock[]) => readonly BookLine[];
  readonly chapters: Record<string, readonly BookLine[]>;
  readonly misprints: BookMisprint[];
  /** @throws Il reste un titre que le plan n'attend pas. */
  readonly close: () => void;
};

function openReader(blocks: readonly SourceBlock[], { gaps, cutWords }: ChapterPlan): Reader {
  const sections = [...listSections(blocks)];
  const chapters: Record<string, readonly BookLine[]> = {};
  const misprints: BookMisprint[] = [];
  return {
    chapters,
    misprints,
    take: (expected, where = '') => {
      const { heading, blocks: found } = sections.shift() ?? END;
      if (heading !== expected) throw new Error(`${where}« ${heading} » à la place de « ${expected} ».`);
      misprints.push(...found.flatMap((block) => block.misprints ?? []));
      return found;
    },
    keep: (id, text) => {
      if (text.length === 0) throw new Error(`Chapitre ${id} : aucun texte.`);
      const lines = writeLines(id, text, cutWords);
      chapters[id] = addGaps(id, lines, gaps);
      return lines;
    },
    close: () => {
      const [extra] = sections;
      if (extra !== undefined) throw new Error(`« ${extra.heading} » à la place de la fin du livre.`);
    },
  };
}

function readChapter(
  { take, keep }: Reader,
  id: string,
  rank: number,
  { name, untitled = [] }: ChapteredPart,
): BookChapterEntry {
  const number = writeRoman(rank);
  const [first, ...rest] = take(`CHAPITRE ${rank === 1 ? 'PREMIER' : number}.`, `${name} : `);
  const hasTitle = first?.kind === 'centered';
  if (untitled.includes(rank)) {
    if (hasTitle) throw new Error(`Chapitre ${id} : un titre, alors que le plan n’en attend pas.`);
    const [line] = keep(id, first === undefined ? [] : [first, ...rest]);
    return { id, number, title: '', start: readStart(line) };
  }
  if (!hasTitle) throw new Error(`Chapitre ${id} : aucun titre sous son numéro.`);
  keep(id, rest);
  return { id, number, title: readTitle(first.text) };
}

function readOpening(
  { take, keep, chapters }: Reader,
  id: string,
  { name, opening }: ChapteredPart,
): readonly BookChapterEntry[] {
  if (opening === undefined) return [];
  if (typeof opening === 'string') keep(id, take(opening, `${name} : `));
  else chapters[id] = [opening];
  const title = typeof opening === 'string' ? OPENINGS[opening] : undefined;
  return [{ id, number: null, title: title ?? 'Avant-propos' }];
}

/** @throws La page n'a pas les parties et les chapitres du plan, dans l'ordre. */
export function splitChapters(blocks: readonly SourceBlock[], plan: ChapterPlan): SplitBook {
  const reader = openReader(blocks, plan);
  const parts = plan.parts.map((part, index): BookPart => {
    if ('absent' in part) {
      const id = `${index + 1}.0`;
      reader.chapters[id] = [{ missing: part.absent }];
      return {
        name: part.name,
        title: '',
        chapters: [{ id, number: null, title: 'Absent de cette édition' }],
      };
    }
    if (part.heading !== undefined && reader.take(part.heading).length > 0) {
      throw new Error(`${part.name} : un texte suit son titre, et se perdrait.`);
    }
    const opening = readOpening(reader, `${index + 1}.0`, part);
    const ranks = Array.from({ length: part.count }, (_, rank) => rank + 1);
    const chapters = ranks.map((rank) => readChapter(reader, `${index + 1}.${rank}`, rank, part));
    return { name: part.name, title: '', chapters: [...opening, ...chapters] };
  });
  reader.close();
  checkGaps(plan.gaps, reader.chapters);
  return { parts, chapters: reader.chapters, misprints: reader.misprints };
}
