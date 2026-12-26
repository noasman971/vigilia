/**
 * Page de lecture d'une heure, à plat : la tête, l'encart, le texte et ses gravures, l'heure suivante. Tout est un enfant
 * direct du défilement : la place de lecture et le fil comptent ces blocs-là. Pur.
 */
import type { ReadingBlock, ReadingMark } from '../../reading/reading-types.ts';
import { addEngravings, type EngravingBlock } from './hour-engravings.ts';
import type { HourHeading } from './hour-heading.ts';
import type { HourPage, HourPageBlock } from './hour-page.ts';
import type { HourAddress } from './hour-place.ts';
import { findNextHour } from './hours.ts';

type ScreenBlock =
  | { readonly kind: 'hourHeading'; readonly heading: HourHeading }
  /** Encart : les nouveaux textes n'ont pas pu être installés. */
  | { readonly kind: 'previousVersion' }
  /** Au bout de la page : l'heure suivante du même jour. */
  | { readonly kind: 'nextHour'; readonly address: HourAddress };

/** Bloc de l'écran d'une heure. */
export type HourScreenBlock = HourPageBlock | EngravingBlock | (ReadingBlock & ScreenBlock);

export type HourBlocks = {
  readonly blocks: readonly HourScreenBlock[];
  readonly marks: readonly ReadingMark[];
};

/** `partId` de ce qui précède le texte : sans repère, donc sans nappe ni nœud. */
const HEAD_PART = 'head';
/** `partId` de ce qui suit le texte : sans repère non plus. */
const END_PART = 'end';

const createBlock = (partId: string, content: ScreenBlock): HourScreenBlock => ({
  ...{ id: `${partId}-${content.kind}`, partId, isPartTitle: false },
  ...content,
});

export type HourBlocksOptions = {
  readonly heading: HourHeading;
  readonly page: HourPage;
  readonly showEngravings: boolean;
  readonly keepsPreviousVersion: boolean;
};

/** Touche au bout de la page. Après Complies, aucune : le jour ne change jamais de lui-même. */
function listEndBlocks({ date, hour }: HourAddress): HourScreenBlock[] {
  const next = findNextHour(hour);
  return next === null ? [] : [createBlock(END_PART, { kind: 'nextHour', address: { date, hour: next } })];
}

/** Blocs et repères de l'écran. Les repères restent sur le texte : une gravure n'en porte pas. */
export function buildHourBlocks(options: HourBlocksOptions): HourBlocks {
  const { heading, page, showEngravings, keepsPreviousVersion } = options;
  const color = heading.office?.colorLine?.color ?? null;
  return {
    blocks: [
      createBlock(HEAD_PART, { kind: 'hourHeading', heading }),
      ...(keepsPreviousVersion ? [createBlock(HEAD_PART, { kind: 'previousVersion' })] : []),
      ...(showEngravings ? addEngravings(page.blocks, { hour: heading.hour, color }) : page.blocks),
      ...listEndBlocks(heading),
    ],
    marks: page.marks,
  };
}
