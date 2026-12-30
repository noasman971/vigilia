/**
 * Un recueil de lettres, une par titre de la page, chacune précédée d'une introduction du traducteur, que l'app ne prend pas. Le plan dit le
 * nombre d'alinéas de chaque introduction : une lettre ne peut pas perdre ses premiers mots sans que tout s'arrête. Pur.
 */
import type { BookChapterEntry, BookLine, BookMisprint } from '@vigilia/content-schema';
import { foldWords, joinCutWords } from './book-words.ts';
import { listSections } from './page-sections.ts';
import type { SplitBook } from './split-book.ts';
import type { SourceBlock } from './wikisource-html.ts';

export type LettersPlan = {
  /** Nom de la seule partie du livre. */
  readonly name: string;
  readonly letters: readonly {
    readonly title: string;
    /** Nombre d'alinéas de l'introduction du traducteur. */
    readonly introduction: number;
  }[];
  /** Premiers mots de chaque lettre. */
  readonly start: RegExp;
  /** Mots que la page imprimée coupe, entiers. */
  readonly cutWords: readonly string[];
};

const countLetters = (count: number): string => (count > 1 ? `${count} lettres` : `${count} lettre`);

/** @throws Les pages n'ont pas les lettres du plan, dans son ordre. */
export function splitLetters(blocks: readonly SourceBlock[], plan: LettersPlan): SplitBook {
  const sections = listSections(blocks);
  if (sections.length !== plan.letters.length) {
    throw new Error(`${countLetters(sections.length)}, ${plan.letters.length} attendues.`);
  }
  const entries: BookChapterEntry[] = [];
  const chapters: Record<string, readonly BookLine[]> = {};
  const misprints: BookMisprint[] = [];
  for (const [index, { title, introduction }] of plan.letters.entries()) {
    const { heading, blocks: written } = sections[index] ?? { heading: '', blocks: [] };
    if (foldWords(heading) !== foldWords(title)) {
      throw new Error(`« ${heading} » à la place de « ${title} ».`);
    }
    const start = written.findIndex(({ text }) => plan.start.test(text));
    if (start === -1) throw new Error(`${title} : aucun début.`);
    if (start !== introduction) {
      throw new Error(`${title} : la lettre commence à l’alinéa ${start + 1}, ${introduction + 1} attendu.`);
    }
    const letter = written.slice(start);
    const id = `1.${index + 1}`;
    entries.push({ id, number: null, title });
    chapters[id] = letter.map(({ text }) => joinCutWords(id, text, plan.cutWords));
    misprints.push(...letter.flatMap((block) => block.misprints ?? []));
  }
  return { parts: [{ name: plan.name, title: '', unit: 'letter', chapters: entries }], chapters, misprints };
}
