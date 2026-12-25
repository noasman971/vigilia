/** Repères d'une page : où ils commencent, leur partie, leurs voisins. Fonctions pures. */
import type { ReadingBlock, ReadingMark, StepDirection } from './reading-types.ts';

/** Morceau continu de blocs, premier et dernier compris. */
export type BlockRange = { readonly first: number; readonly last: number };

/** Rang du bloc où commence chaque repère ; -1 si aucun bloc ne lui répond. */
export function findMarkBlocks(
  marks: readonly ReadingMark[],
  blocks: readonly ReadingBlock[],
): readonly number[] {
  return marks.map((mark) =>
    mark.parentId === null
      ? blocks.findIndex((block) => block.partId === mark.id)
      : blocks.findIndex((block) => block.id === mark.id),
  );
}

/** Rang du dernier repère qui commence au bloc de rang `place`, ou avant lui ; -1 : aucun. */
export const findReachedMark = (
  marks: readonly ReadingMark[],
  blocks: readonly ReadingBlock[],
  place: number,
): number => findMarkBlocks(marks, blocks).findLastIndex((index) => index >= 0 && index <= place);

/** Repère du bloc où la page s'ouvre : le dernier qui commence avant lui, ou le premier de la page. */
export function findMarkAt(
  { blocks, marks }: { readonly blocks: readonly ReadingBlock[]; readonly marks: readonly ReadingMark[] },
  blockId: string | undefined,
): string | null {
  const place = blocks.findIndex((block) => block.id === blockId);
  return (marks[findReachedMark(marks, blocks, place)] ?? marks[0])?.id ?? null;
}

/** Blocs de chaque partie qui a un repère. */
export function findPartRanges(
  marks: readonly ReadingMark[],
  blocks: readonly ReadingBlock[],
): ReadonlyMap<string, BlockRange> {
  const ranges = new Map<string, BlockRange>();
  const parts = new Set(marks.filter((mark) => mark.parentId === null).map((mark) => mark.id));
  blocks.forEach((block, index) => {
    if (!parts.has(block.partId)) return;
    ranges.set(block.partId, { first: ranges.get(block.partId)?.first ?? index, last: index });
  });
  return ranges;
}

/** Rang du dernier bloc du texte : ce qui suit la dernière partie (une touche) n'en est pas. -1 sans repère. */
export const findLastTextBlock = (marks: readonly ReadingMark[], blocks: readonly ReadingBlock[]): number =>
  Math.max(-1, ...[...findPartRanges(marks, blocks).values()].map(({ last }) => last));

/** Partie d'un repère : lui-même, ou son parent. */
export function findPartOf(
  marks: readonly ReadingMark[],
  mark: ReadingMark | undefined,
): ReadingMark | undefined {
  return mark?.parentId == null ? mark : marks.find((part) => part.id === mark.parentId);
}

/** Lieu lu. `part` : la partie longue qui le contient ; `null` si le lieu est une partie. */
export type ReadPlace = { readonly mark: ReadingMark; readonly part: ReadingMark | null };

/** Lieu d'un repère, ou `null` tant que la page n'a pas dit où l'on en est. */
export function findReadPlace(marks: readonly ReadingMark[], markId: string | null): ReadPlace | null {
  const mark = marks.find(({ id }) => id === markId);
  const part = findPartOf(marks, mark);
  if (mark === undefined || part === undefined) return null;
  return { mark, part: part === mark ? null : part };
}

/** Étape d'un repère : lui-même si les flèches s'y arrêtent (un psaume), sinon sa partie. */
export const findStepOf = (
  marks: readonly ReadingMark[],
  mark: ReadingMark | undefined,
): ReadingMark | undefined => (mark?.isStep === true ? mark : findPartOf(marks, mark));

/**
 * Étape voisine de celle du repère `markId`, ou `null` au bout de la page (la flèche se grise). Même ordre que la feuille
 * des parties : de partie en partie, et de psaume en psaume dans celle qui en a plusieurs.
 */
export function findNeighbourStep(
  marks: readonly ReadingMark[],
  markId: string,
  direction: StepDirection,
): ReadingMark | null {
  const steps = marks.filter(({ parentId, isStep }) => parentId === null || isStep === true);
  const current = findStepOf(
    marks,
    marks.find((mark) => mark.id === markId),
  );
  const index = steps.findIndex((step) => step.id === current?.id);
  return index < 0 ? null : (steps[index + direction] ?? null);
}
