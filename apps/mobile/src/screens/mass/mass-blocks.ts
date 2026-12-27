/**
 * Page de lecture de la messe, à plat : la tête, les encarts, le texte et ses gravures, les liens « Source », les
 * prières repliées. Tout est un enfant direct du défilement : la place de lecture et le fil comptent ces blocs-là. Pur.
 */
import type { MassWords } from '../../companion/mass-words.ts';
import { findMarkBlocks } from '../../reading/reading-marks.ts';
import type { ReadingBlock, ReadingMark } from '../../reading/reading-types.ts';
import { accompany, type AccompanySettings, type CompanionBlock } from './accompany.ts';
import { insertEngravings, type EngravingBlock } from './mass-engravings.ts';
import type { MassHeading } from './mass-heading.ts';
import type { MassPage, MassPageBlock, MassPagePart } from './mass-page.ts';

type ScreenBlock =
  /** Encart : les nouveaux textes n'ont pas pu être installés. */
  | { readonly kind: 'previousVersion' }
  /** `isBare` : le feuillet seul, comme sur la maquette. */
  | { readonly kind: 'massHeading'; readonly heading: MassHeading; readonly isBare: boolean }
  /** Vendredi saint : ce qui tient lieu de l'ordinaire. */
  | { readonly kind: 'liturgicalActionNote' }
  | { readonly kind: 'source'; readonly title: string }
  | { readonly kind: 'fold'; readonly isOpen: boolean };

/** Bloc de l'écran de la messe. */
export type MassScreenBlock = MassPageBlock | EngravingBlock | CompanionBlock | (ReadingBlock & ScreenBlock);

export type MassBlocks = {
  readonly blocks: readonly MassScreenBlock[];
  readonly marks: readonly ReadingMark[];
  /** Bloc montré à la place d'un bloc caché ; vide si la messe est en latin seul. */
  readonly standIns: ReadonlyMap<string, string>;
};

/** Partie repliée au départ : les prières de Léon XIII, après la messe basse. */
const FOLDED_PART: MassPagePart['key'] = 'leonine-prayers';
/** `partId` de ce qui précède le texte : sans repère, donc sans nappe ni nœud. */
const HEAD_PART = 'head';

const createHeadBlock = (content: ScreenBlock): MassScreenBlock => ({
  ...{ id: `${HEAD_PART}-${content.kind}`, partId: HEAD_PART, isPartTitle: false },
  ...content,
});

const createPartBlock = (partId: string, content: ScreenBlock): MassScreenBlock => ({
  ...{ id: `${partId}-${content.kind}`, partId, isPartTitle: false },
  ...content,
});

/** Vrai si ce bloc se cache quand sa partie est repliée : tout, sauf son titre et sa source. */
const isFoldable = ({ partId, isPartTitle }: ReadingBlock) => partId === FOLDED_PART && !isPartTitle;

/** Vrai si une place gardée est dans les prières repliées : elles s'ouvrent alors avec la page. */
export function isInsideFold(blocks: readonly ReadingBlock[], blockId: string | undefined): boolean {
  return blocks.some((block) => block.id === blockId && isFoldable(block));
}

function listHeadBlocks(options: MassBlocksOptions): MassScreenBlock[] {
  const { heading, keepsPreviousVersion } = options;
  const contents: (ScreenBlock | null)[] = [
    keepsPreviousVersion ? { kind: 'previousVersion' } : null,
    { kind: 'massHeading', heading, isBare: options.companion != null },
    heading.celebration === 'Action liturgique' ? { kind: 'liturgicalActionNote' } : null,
  ];
  return contents.filter((content) => content !== null).map(createHeadBlock);
}

function listPartBlocks(
  part: MassPagePart | undefined,
  texts: readonly MassPageBlock[],
  { heading, isFoldOpen, showEngravings = false }: MassBlocksOptions,
): MassScreenBlock[] {
  // Omise, ou dite plus loin (Gloria des Quatre-Temps de la Pentecôte) : une ligne, sans titre ni source.
  if (part === undefined || part.isOmitted) return [...texts];
  const { id, key, title, sources } = part;
  const isFolding = id === FOLDED_PART;
  const shown = showEngravings ? insertEngravings(key, texts, heading.lampColor) : texts;
  return [
    ...shown.filter((block) => block.isPartTitle),
    ...(isFolding ? [createPartBlock(id, { kind: 'fold', isOpen: isFoldOpen })] : []),
    ...(isFolding && !isFoldOpen ? [] : shown.filter((block) => !block.isPartTitle)),
    ...(sources.length > 0 ? [createPartBlock(id, { kind: 'source', title })] : []),
  ];
}

export type MassBlocksOptions = {
  readonly heading: MassHeading;
  readonly page: MassPage;
  readonly keepsPreviousVersion: boolean;
  readonly isFoldOpen: boolean;
  /** Vrai : les gravures se posent dans le texte. */
  readonly showEngravings?: boolean;
  /** Français, gestes et notes à poser dans la page. */
  readonly companion?: MassCompanion | null;
};

/** De quoi accompagner la messe : la page avec ses rubriques, les textes, les réglages. */
export type MassCompanion = {
  readonly anchors: MassPage['blocks'];
  readonly words: MassWords;
  readonly settings: Omit<AccompanySettings, 'showEngravings'>;
};

/** Messe accompagnée : rien ne s'y replie, ses gravures viennent avec les notes, et sa source s'ouvre d'un titre. */
function buildCompanionBlocks(options: MassBlocksOptions, companion: MassCompanion): MassBlocks {
  const { page, heading, showEngravings = false } = options;
  const { anchors, words, settings } = companion;
  const { blocks, standIns } = accompany(
    ...([anchors, page.blocks, words, { ...settings, showEngravings }, heading.lampColor] as const),
  );
  const shownIds = new Set(blocks.flatMap(({ id, partId }) => [id, partId]));
  const marks = page.marks
    .map((mark) => (mark.parentId === null ? mark : { ...mark, id: standIns.get(mark.id) ?? mark.id }))
    .filter(({ id }) => shownIds.has(id));
  return { blocks: [...listHeadBlocks(options), ...blocks], marks, standIns };
}

const NO_STAND_IN: ReadonlyMap<string, string> = new Map();

/** Blocs et repères de l'écran. Un repère dont le texte est replié est ôté : il n'aurait pas de place. */
export function buildMassBlocks(options: MassBlocksOptions): MassBlocks {
  const { page, companion } = options;
  if (companion != null) return buildCompanionBlocks(options, companion);
  const partIds = [...new Set(page.blocks.map(({ partId }) => partId))];
  const blocks = [
    ...listHeadBlocks(options),
    ...partIds.flatMap((partId) => {
      const texts = page.blocks.filter((block) => block.partId === partId);
      return listPartBlocks(
        page.parts.find(({ id }) => id === partId),
        texts,
        options,
      );
    }),
  ];
  const places = findMarkBlocks(page.marks, blocks);
  const marks = page.marks.filter((_mark, index) => places[index] !== -1);
  return { blocks, marks, standIns: NO_STAND_IN };
}
