/**
 * Page de lecture d'une heure, à plat : la tête, les encarts, le texte, les liens « Source », l'heure suivante. Tout est un
 * enfant direct du défilement : la place de lecture et le fil comptent ces blocs-là. Pur.
 */
import type { AppSettings, TranslationChoice } from '../../preferences/settings.ts';
import type { ReadingBlock, ReadingMark } from '../../reading/reading-types.ts';
import type { HourHeading } from './hour-heading.ts';
import type { HourPage, HourPageBlock } from './hour-page.ts';
import type { HourAddress } from './hour-place.ts';
import { findNextHour } from './hours.ts';

type ScreenBlock =
  /** Encart : les nouveaux textes n'ont pas pu être installés. */
  | { readonly kind: 'previousVersion' }
  | { readonly kind: 'hourHeading'; readonly heading: HourHeading }
  /** Traduction demandée, mais pas encore écrite : dit une fois, en tête. */
  | { readonly kind: 'translationNote'; readonly language: TranslationChoice }
  | { readonly kind: 'source'; readonly title: string }
  /** Au bout de la page : l'heure suivante du même jour. */
  | { readonly kind: 'nextHour'; readonly address: HourAddress };

/** Bloc de l'écran d'une heure. */
export type HourScreenBlock = HourPageBlock | (ReadingBlock & ScreenBlock);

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
  readonly language: AppSettings['language'];
  readonly keepsPreviousVersion: boolean;
};

/** Blocs de la tête. */
function listHeadBlocks(options: Omit<HourBlocksOptions, 'page'>): HourScreenBlock[] {
  const { heading, language, keepsPreviousVersion } = options;
  const contents: (ScreenBlock | null)[] = [
    keepsPreviousVersion ? { kind: 'previousVersion' } : null,
    { kind: 'hourHeading', heading },
    language === 'latin' ? null : { kind: 'translationNote', language },
  ];
  return contents.filter((content) => content !== null).map((content) => createBlock(HEAD_PART, content));
}

/** Touche au bout de la page. Après Complies, aucune : le jour ne change jamais de lui-même. */
function listEndBlocks({ date, hour }: HourAddress): HourScreenBlock[] {
  const next = findNextHour(hour);
  return next === null ? [] : [createBlock(END_PART, { kind: 'nextHour', address: { date, hour: next } })];
}

/** Blocs et repères de l'écran. Une partie omise n'a que sa ligne, sans source. */
export function buildHourBlocks({ page, ...head }: HourBlocksOptions): HourBlocks {
  const blocks = page.parts.flatMap(({ id, title, sources }) => [
    ...page.blocks.filter(({ partId }) => partId === id),
    ...(sources.length === 0 ? [] : [createBlock(id, { kind: 'source', title })]),
  ]);
  return {
    blocks: [...listHeadBlocks(head), ...blocks, ...listEndBlocks(head.heading)],
    marks: page.marks,
  };
}
