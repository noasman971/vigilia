/**
 * Un recueil de discours, dont chacun a son nom (« PREMIÈRE CATÉCHÈSE »), son titre au milieu de la page, puis des alinéas numérotés « I. », « II. ».
 * Un discours fait un chapitre ; ses numéros restent au début des alinéas. Le plan dit combien il y en a dans chacun. Pur.
 */
import type { BookChapterEntry, BookLine, BookPart, BookUnit } from '@vigilia/content-schema';
import { listSections, writeLines, type PageSection } from './page-sections.ts';
import { writeRoman } from './roman-numbers.ts';
import type { SplitBook } from './split-book.ts';
import { listMisprints } from './split-passages.ts';
import type { SourceBlock } from './wikisource-html.ts';

export type DiscoursesPlan = {
  /** Nom de la seule partie du livre. */
  readonly name: string;
  readonly unit: BookUnit;
  /** Discours qui ouvre le recueil, sans numéro, et son nombre d'alinéas numérotés. */
  readonly opening: { readonly name: string; readonly count: number };
  /** Nombre d'alinéas numérotés de chaque discours. */
  readonly counts: readonly number[];
  /** Discours dont le livre n'imprime pas le premier numéro. */
  readonly withoutFirstNumber: readonly number[];
};

const NUMBER = /^([IVXLC]+)\. /u;

/** @throws Un alinéa numéroté manque, est en trop ou n'est pas à son rang. */
function checkNumbers(id: string, blocks: readonly SourceBlock[], count: number, first: number): void {
  const found = blocks.flatMap(({ kind, text }) => {
    const number = kind === 'paragraph' ? NUMBER.exec(text)?.[1] : undefined;
    return number === undefined ? [] : [number];
  });
  const expected = Array.from({ length: count - first + 1 }, (_, index) => writeRoman(first + index));
  const wrong = expected.findIndex((number, index) => number !== found[index]);
  if (wrong !== -1) throw new Error(`Chapitre ${id} : alinéa ${expected[wrong]} absent, ou pas à son rang.`);
  if (found.length > expected.length) {
    throw new Error(`Chapitre ${id} : alinéa ${found[expected.length]} après le dernier.`);
  }
}

/** @throws Un discours manque ou est en trop, n'a pas de titre, ou n'a pas tous ses alinéas. */
export function splitDiscourses(blocks: readonly SourceBlock[], plan: DiscoursesPlan): SplitBook {
  const { name, unit, opening, counts, withoutFirstNumber } = plan;
  const sections = listSections(blocks);
  if (sections.length !== counts.length + 1) {
    throw new Error(`${sections.length} discours, ${counts.length + 1} attendus.`);
  }
  const chapters: Record<string, readonly BookLine[]> = {};
  const readDiscourse = ({ heading, blocks: found }: PageSection, rank: number): BookChapterEntry => {
    const id = `1.${rank}`;
    const [title, ...text] = found;
    if (title?.kind !== 'centered') throw new Error(`« ${heading} » : aucun titre.`);
    const isOpening = rank === 0;
    const count = isOpening ? opening.count : (counts[rank - 1] ?? 0);
    checkNumbers(id, text, count, withoutFirstNumber.includes(rank) ? 2 : 1);
    chapters[id] = writeLines(id, isOpening ? found : text, []);
    return isOpening
      ? { id, number: null, title: opening.name }
      : { id, number: writeRoman(rank), title: title.text };
  };
  const part: BookPart = { name, title: '', unit, chapters: sections.map(readDiscourse) };
  return { parts: [part], chapters, misprints: listMisprints(blocks) };
}
