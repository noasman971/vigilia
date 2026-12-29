/** Lignes que l'app pose entre deux blocs de texte : ce qui ne se dit pas, ce qui manque. Pur. */
import type { ReadingBlock } from '../reading/reading-types.ts';
import {
  buildDisplayBlocks,
  describeMissingPassage,
  type DisplayBlockOf,
  type DisplaySettings,
  type PrayerPart,
} from './display-blocks.ts';

/** Ligne courte à la place de ce qui ne se dit pas. */
export type OmissionBlock = ReadingBlock & {
  readonly kind: 'omission';
  /** Blanc avant la ligne, en corps du texte prié. */
  readonly spaceBefore: number;
  readonly text: string;
  readonly spoken: string;
};

/** Blancs avant une ligne, en corps du texte : celle qui remplace une partie, celle qui est dedans. */
export const LINE_SPACE_EM = { omittedPart: 2, line: 0.7 } as const;

/**
 * Ligne à la place d'un texte que la base n'a pas.
 * @param name Ce qui manque, si le titre de la partie ne suffit pas à le dire.
 */
export const createMissingBlock = (id: string, partId: string, name?: string): DisplayBlockOf<'missing'> => ({
  ...{ id, partId, isPartTitle: false, kind: 'missing', spaceBefore: LINE_SPACE_EM.line },
  ...(name === undefined ? {} : { name }),
  spoken: describeMissingPassage(name),
});

/** Vrai si une partie n'a que son titre : jamais montrée ainsi, elle s'efface ou se dit manquante. */
export const hasOnlyTitle = (blocks: readonly ReadingBlock[]): boolean =>
  blocks.every(({ isPartTitle }) => isPartTitle);

/** Vrai si les réglages masquent tout ce qu'une partie montrerait : rien ne manque, elle s'efface. */
export const isHiddenBySettings = (part: PrayerPart, settings: DisplaySettings): boolean =>
  !hasOnlyTitle(buildDisplayBlocks(part, { ...settings, showRubrics: true, showVerseNumbers: true }));

/** Rang du texte d'où vient un bloc (`canon-12`, `canon-12-nature`) ; -1 pour un titre ou une omission. */
export const readRank = ({ id, partId }: ReadingBlock): number =>
  Number(/^-(\d+)(?:-(?:nature|voices))?$/.exec(id.slice(partId.length))?.[1] ?? -1);

/** Place, parmi les blocs montrés, du texte de rang `rank`, ou de ce qui le suit s'il est masqué. */
export function findPlace(blocks: readonly ReadingBlock[], rank: number): number {
  const place = blocks.findIndex((block) => readRank(block) >= rank);
  return place < 0 ? blocks.length : place;
}

/** Pose une ligne de l'app entre deux blocs. Le premier bloc d'une partie n'a pas de blanc avant lui. */
export function insertLine<Placed extends ReadingBlock & { readonly spaceBefore: number }>(
  blocks: Placed[],
  place: number,
  line: Placed,
): void {
  const next = blocks[place];
  const isFirst = blocks[place - 1]?.isPartTitle ?? true;
  if (next !== undefined)
    blocks.splice(place, 1, { ...next, spaceBefore: Math.max(next.spaceBefore, LINE_SPACE_EM.line) });
  blocks.splice(place, 0, isFirst ? { ...line, spaceBefore: 0 } : line);
}
