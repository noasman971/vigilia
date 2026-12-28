/**
 * Page de lecture d'une heure, à plat : la tête, les encarts, le texte. Tout est un enfant direct du défilement : la place de lecture et le fil comptent ces blocs-là. Pur.
 */
import type { ReadingBlock, ReadingMark } from '../../reading/reading-types.ts';
import type { HourHeading } from './hour-heading.ts';
import type { HourPage, HourPageBlock } from './hour-page.ts';

type ScreenBlock =
  | { readonly kind: 'hourHeading'; readonly heading: HourHeading }
  /** Encart : les nouveaux textes n'ont pas pu être installés. */
  | { readonly kind: 'previousVersion' };

/** Bloc de l'écran d'une heure. */
export type HourScreenBlock = HourPageBlock | (ReadingBlock & ScreenBlock);

export type HourBlocks = {
  readonly blocks: readonly HourScreenBlock[];
  readonly marks: readonly ReadingMark[];
};

/** `partId` de ce qui précède le texte : sans repère, donc sans nappe ni nœud. */
const HEAD_PART = 'head';

const createBlock = (partId: string, content: ScreenBlock): HourScreenBlock => ({
  ...{ id: `${partId}-${content.kind}`, partId, isPartTitle: false },
  ...content,
});

export type HourBlocksOptions = {
  readonly heading: HourHeading;
  readonly page: HourPage;
  readonly keepsPreviousVersion: boolean;
};

/** Blocs de la tête. Les encarts viennent après elle : sa gravure touche le haut de l'écran. */
function listHeadBlocks({ heading, keepsPreviousVersion }: HourBlocksOptions): HourScreenBlock[] {
  const contents: (ScreenBlock | null)[] = [
    { kind: 'hourHeading', heading },
    keepsPreviousVersion ? { kind: 'previousVersion' } : null,
  ];
  return contents.filter((content) => content !== null).map((content) => createBlock(HEAD_PART, content));
}

/** Blocs et repères de l'écran : le texte seul, comme sur la maquette. */
export function buildHourBlocks(options: HourBlocksOptions): HourBlocks {
  const { page } = options;
  const blocks = page.parts.flatMap(({ id }) => page.blocks.filter(({ partId }) => partId === id));
  return { blocks: [...listHeadBlocks(options), ...blocks], marks: page.marks };
}
