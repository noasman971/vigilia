/**
 * Un livre dont chaque chapitre n'a qu'un numéro pour titre : « Chapitre II ». Le plan dit leur nombre, et les numéros que la source écrit
 * autrement ; la table montre leurs premiers mots. Pur.
 */
import type { BookChapterEntry, BookLine } from '@vigilia/content-schema';
import { listSections, readStart, writeLines } from './page-sections.ts';
import { writeRoman } from './roman-numbers.ts';
import type { SplitBook } from './split-book.ts';
import type { SourceBlock } from './wikisource-html.ts';

export type HeadedPlan = {
  /** Nom de la seule partie du livre. */
  readonly name: string;
  /** Titre de ce qui ouvre le livre, sans numéro. */
  readonly opening: string;
  /** Numéro du dernier chapitre. */
  readonly count: number;
  /** Numéros que la source écrit autrement : le vrai, puis ce qu'on y lit. */
  readonly misnumbered?: Readonly<Record<number, string>>;
  /** Mots que la page imprimée coupe, entiers. */
  readonly cutWords: readonly string[];
};

/** @throws Un titre manque, est de trop, n'est pas à sa place, ou n'a pas de texte. */
export function splitHeaded(blocks: readonly SourceBlock[], plan: HeadedPlan): SplitBook {
  const { name, opening, count, misnumbered = {}, cutWords } = plan;
  const sections = listSections(blocks);
  const chapters: Record<string, readonly BookLine[]> = {};
  const entries = sections.map(({ heading, blocks: chapter }, rank): BookChapterEntry => {
    const expected = rank === 0 ? opening : `Chapitre ${misnumbered[rank] ?? writeRoman(rank)}`;
    if (rank <= count && heading !== expected) {
      throw new Error(`« ${heading} » à la place de « ${expected} ».`);
    }
    if (chapter.length === 0) throw new Error(`« ${heading} » : aucun texte.`);
    const id = `1.${rank}`;
    const lines = writeLines(id, chapter, cutWords);
    chapters[id] = lines;
    return rank === 0
      ? { id, number: null, title: opening }
      : { id, number: writeRoman(rank), title: '', start: readStart(lines[0]) };
  });
  if (entries.length !== count + 1) {
    throw new Error(`${entries.length} titres, ${count + 1} attendus.`);
  }
  const misprints = sections.flatMap((section) => section.blocks.flatMap((block) => block.misprints ?? []));
  return { parts: [{ name, title: '', chapters: entries }], chapters, misprints };
}
