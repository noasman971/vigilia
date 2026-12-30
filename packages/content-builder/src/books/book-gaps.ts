/** Passages que l'édition d'un livre n'a pas : l'app le dit à leur place. Pur. */
import type { BookLine } from '@vigilia/content-schema';

export type BookGap = {
  /** Chapitre où il manque : « 1.5 ». */
  readonly chapter: string;
  /** Derniers mots de l'alinéa qui le précède : les plus courts qui suffisent ; `null` : au début du chapitre. */
  readonly after: string | null;
  /** Ce que l'app dit à cette place : une phrase écrite pour elle, jamais un texte du livre. */
  readonly note: string;
};

function addGap(lines: readonly BookLine[], { chapter, after, note }: BookGap): readonly BookLine[] {
  if (after === null) return [{ missing: note }, ...lines];
  const places = lines.flatMap((line, index) =>
    typeof line === 'string' && line.endsWith(after) ? [index] : [],
  );
  const [place] = places;
  if (place === undefined || places.length > 1) {
    throw new Error(`Chapitre ${chapter} : « ${after} » finit ${places.length} alinéa, un seul attendu.`);
  }
  return lines.toSpliced(place + 1, 0, { missing: note });
}

/** @throws L'alinéa qui précède une lacune ne se trouve pas une seule fois. */
export const addGaps = (id: string, lines: readonly BookLine[], gaps: readonly BookGap[]) =>
  gaps.filter(({ chapter }) => chapter === id).reduce<readonly BookLine[]>(addGap, lines);

/** @throws Une lacune désigne un chapitre que le livre n'a pas. */
export function checkGaps(gaps: readonly BookGap[], chapters: Readonly<Record<string, unknown>>): void {
  const lost = gaps.find(({ chapter }) => chapters[chapter] === undefined);
  if (lost !== undefined) throw new Error(`Lacune dans un chapitre absent : ${lost.chapter}.`);
}
