/**
 * Un recueil d'homélies, dont la source numérote les passages : « 1. », « 2. »… Une homélie fait un chapitre, et le numéro de chaque passage
 * reste au milieu de la page, pour s'y retrouver. Le titre des homélies n'est pas dans leurs pages : le plan le dit, avec leur nombre de passages. Pur.
 */
import type { BookChapterEntry, BookLine } from '@vigilia/content-schema';
import { readStart, writeLines } from './page-sections.ts';
import { writeRoman } from './roman-numbers.ts';
import type { SplitBook } from './split-book.ts';
import { groupPassages, listMisprints } from './split-passages.ts';
import type { SourceBlock } from './wikisource-html.ts';

export type HomiliesPlan = {
  /** Nom de la seule partie du livre. */
  readonly name: string;
  readonly homilies: readonly {
    /** Vide : la table montre alors les premiers mots de l'homélie. */
    readonly title: string;
    /** Le verset expliqué, que le livre met en tête. */
    readonly verse?: string | undefined;
    /** Nombre de passages numérotés. */
    readonly count: number;
  }[];
  /** Mots que la page imprimée coupe, entiers. */
  readonly cutWords: readonly string[];
};

/** @throws Un passage manque, est de trop, n'est pas à sa place, ou n'a pas de texte. */
export function splitHomilies(blocks: readonly SourceBlock[], plan: HomiliesPlan): SplitBook {
  const chapters: Record<string, readonly BookLine[]> = {};
  const groups = groupPassages(
    blocks,
    plan.homilies.map(({ title, count }) => ({ name: title, count })),
  );
  const entries = plan.homilies.map(({ title, verse }, index): BookChapterEntry => {
    const id = `1.${index + 1}`;
    const passages = (groups[index] ?? []).map(({ blocks: passage }) =>
      writeLines(id, passage, plan.cutWords),
    );
    chapters[id] = [
      ...(verse === undefined ? [] : [verse]),
      ...passages.flatMap((lines, rank) => [{ centered: String(rank + 1) }, ...lines]),
    ];
    const start = title === '' && { start: readStart(passages[0]?.[0]) };
    return { id, number: writeRoman(index + 1), title, ...start };
  });
  return {
    parts: [{ name: plan.name, title: '', unit: 'homily', chapters: entries }],
    chapters,
    misprints: listMisprints(blocks),
  };
}
