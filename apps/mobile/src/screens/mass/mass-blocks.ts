/**
 * Page de lecture de la messe, à plat : la tête, les encarts, le texte, les liens « Source », les prières
 * repliées. Tout est un enfant direct du défilement : la place de lecture et le fil comptent ces blocs-là. Pur.
 */
import type { AppSettings } from '../../preferences/settings.ts';
import { findMarkBlocks } from '../../reading/reading-marks.ts';
import type { ReadingBlock, ReadingMark } from '../../reading/reading-types.ts';
import type { MassHeading } from './mass-heading.ts';
import type { MassPage, MassPageBlock, MassPagePart } from './mass-page.ts';

/** Texte demandé en français, seul ou à côté du latin. */
export type TranslationChoice = Exclude<AppSettings['language'], 'latin'>;

type ScreenBlock =
  /** Encart : les nouveaux textes n'ont pas pu être installés. */
  | { readonly kind: 'previousVersion' }
  | { readonly kind: 'massHeading'; readonly heading: MassHeading }
  /** Traduction demandée, mais pas encore écrite : dit une fois, en tête. */
  | { readonly kind: 'translationNote'; readonly language: TranslationChoice }
  /** Vendredi saint : ce qui tient lieu de l'ordinaire. */
  | { readonly kind: 'liturgicalActionNote' }
  | { readonly kind: 'source'; readonly title: string }
  | { readonly kind: 'fold'; readonly isOpen: boolean };

/** Bloc de l'écran de la messe. */
export type MassScreenBlock = MassPageBlock | (ReadingBlock & ScreenBlock);

export type MassBlocks = {
  readonly blocks: readonly MassScreenBlock[];
  readonly marks: readonly ReadingMark[];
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
  const { heading, language, keepsPreviousVersion } = options;
  const contents: (ScreenBlock | null)[] = [
    keepsPreviousVersion ? { kind: 'previousVersion' } : null,
    { kind: 'massHeading', heading },
    language === 'latin' ? null : { kind: 'translationNote', language },
    heading.celebration === 'Action liturgique' ? { kind: 'liturgicalActionNote' } : null,
  ];
  return contents.filter((content) => content !== null).map(createHeadBlock);
}

function listPartBlocks(
  part: MassPagePart | undefined,
  texts: readonly MassPageBlock[],
  isFoldOpen: boolean,
): MassScreenBlock[] {
  // Omise, ou dite plus loin (Gloria des Quatre-Temps de la Pentecôte) : une ligne, sans titre ni source.
  if (part === undefined || part.isOmitted) return [...texts];
  const { id, title, sources } = part;
  const isFolding = id === FOLDED_PART;
  return [
    ...texts.filter((block) => block.isPartTitle),
    ...(isFolding ? [createPartBlock(id, { kind: 'fold', isOpen: isFoldOpen })] : []),
    ...(isFolding && !isFoldOpen ? [] : texts.filter((block) => !block.isPartTitle)),
    ...(sources.length > 0 ? [createPartBlock(id, { kind: 'source', title })] : []),
  ];
}

export type MassBlocksOptions = {
  readonly heading: MassHeading;
  readonly page: MassPage;
  readonly language: AppSettings['language'];
  readonly keepsPreviousVersion: boolean;
  readonly isFoldOpen: boolean;
};

/** Blocs et repères de l'écran. Un repère dont le texte est replié est ôté : il n'aurait pas de place. */
export function buildMassBlocks(options: MassBlocksOptions): MassBlocks {
  const { page, isFoldOpen } = options;
  const partIds = [...new Set(page.blocks.map(({ partId }) => partId))];
  const blocks = [
    ...listHeadBlocks(options),
    ...partIds.flatMap((partId) => {
      const texts = page.blocks.filter((block) => block.partId === partId);
      return listPartBlocks(
        page.parts.find(({ id }) => id === partId),
        texts,
        isFoldOpen,
      );
    }),
  ];
  const places = findMarkBlocks(page.marks, blocks);
  return { blocks, marks: page.marks.filter((_mark, index) => places[index] !== -1) };
}

/** Repère du bloc où la page s'ouvre : le dernier qui commence avant lui, ou le premier de la page. */
export function findMarkAt({ blocks, marks }: MassBlocks, blockId: string | undefined): string | null {
  const place = blocks.findIndex((block) => block.id === blockId);
  const reached = findMarkBlocks(marks, blocks).findLastIndex((index) => index <= place);
  return (marks[reached] ?? marks[0])?.id ?? null;
}
