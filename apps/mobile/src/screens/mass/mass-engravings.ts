/**
 * Gravures de la messe : où elles se posent dans une partie. Chacune est un bloc de plus, à côté du texte : aucun bloc
 * du texte ne change de nom, et les repères restent sur les prières. Pur.
 */
import type { LiturgicalColor, MassPartKey } from '@vigilia/liturgy-engine';
import { findGospelGravure } from '../../gravures/choose-gravure.ts';
import type { GravureName } from '../../gravures/gravure-names.ts';
import { joinRuns } from '../../prayer-text/line-breaker.ts';
import type { ReadingBlock } from '../../reading/reading-types.ts';
import type { CompanionBlock } from './accompany.ts';
import type { MassPageBlock } from './mass-page.ts';

/** Gravure entre deux blocs du texte. */
export type EngravingBlock = ReadingBlock & {
  readonly kind: 'engraving';
  readonly gravure: GravureName;
  /** Couleur de la messe : celle de l'encre. */
  readonly color: LiturgicalColor;
  /** Blanc avant la gravure, en corps du texte prié. */
  readonly spaceBefore: number;
};

/** Un bloc du texte, latin ou français. */
type TextBlock = MassPageBlock | CompanionBlock;
/** La partie, en latin seul : les prières se trouvent à leurs premiers mots, même si leur français est seul à l'écran. */
type LatinBlocks = readonly MassPageBlock[];

type EngravingRule = {
  readonly findGravure: (blocks: readonly TextBlock[]) => GravureName | null;
  /** Rang du bloc devant lequel la gravure se pose ; -1 : pas de gravure. */
  readonly findPlace: (blocks: readonly TextBlock[], latin: LatinBlocks) => number;
};

/** Blanc avant une gravure, en corps du texte : sous un titre, ailleurs. */
const SPACE_EM = { underTitle: 0.3, inText: 0.9 } as const;

const startsWith = (block: MassPageBlock, opening: RegExp): boolean =>
  (block.kind === 'text' || block.kind === 'dropCap') && opening.test(joinRuns(block.runs));

/** Sous le titre de la partie. */
const underTitle = (blocks: readonly TextBlock[]): number =>
  blocks.findIndex(({ isPartTitle }) => !isPartTitle);

/**
 * Vrai si un bloc annonce la prière qui le suit : le mot « propre », ou une rubrique finie par deux points (« Tunc, detecto
 * Calice, dicit: »). Une autre rubrique est de la prière d'avant : l'adoration de l'Hostie, après ses paroles.
 */
const isAnnouncement = (block: TextBlock | undefined): boolean =>
  block?.kind === 'nature' || (block?.kind === 'rubric' && /:\s*$/.test(joinRuns(block.runs)));

/** Devant une prière, et devant ce qui l'annonce. */
const beforePrayer = (opening: RegExp) => (blocks: readonly TextBlock[], latin: LatinBlocks) => {
  const prayerId = latin.find((block) => startsWith(block, opening))?.id;
  let place = blocks.findIndex(({ id }) => id === prayerId || id === `${prayerId}-fr`);
  while (isAnnouncement(blocks[place - 1])) place -= 1;
  return place;
};

/** Sous la ligne qui nomme la communion des fidèles. */
const underCommunionLine = (blocks: readonly TextBlock[]): number =>
  blocks.findIndex(
    (_block, rank) => blocks[rank - 1]?.id.endsWith('-omission-communion-of-the-faithful') === true,
  );

/** Évangéliste nommé par la première référence de la partie. */
const findEvangelist = (blocks: readonly TextBlock[]): GravureName | null =>
  blocks
    .map((block) => (block.kind === 'reference' ? findGospelGravure(block.text) : null))
    .find((gravure) => gravure !== null) ?? null;

const place = (gravure: GravureName, findPlace: EngravingRule['findPlace']): EngravingRule => ({
  findGravure: () => gravure,
  findPlace,
});

/** Places de la maquette. Les premiers mots servent à trouver la prière : ils ne sont jamais montrés. */
const ENGRAVING_RULES: Partial<Readonly<Record<MassPartKey, readonly EngravingRule[]>>> = {
  incensation: [place('f-michel', underTitle)],
  gloria: [place('m-nativite', underTitle)],
  gospel: [{ findGravure: findEvangelist, findPlace: underTitle }],
  canon: [
    place('m-crucifiement', underTitle),
    place('f-toussaint', beforePrayer(/^Communicántes/)),
    place('calice', beforePrayer(/^Símili modo/)),
    place('defunts', beforePrayer(/^Meménto étiam/)),
  ],
  'communion-preparation': [place('f-dieu', underCommunionLine)],
  'last-gospel': [{ findGravure: (blocks) => findEvangelist(blocks) ?? 'ev-jn', findPlace: underTitle }],
};

/**
 * Texte d'une partie, avec ses gravures.
 * @param latin La même partie, en latin seul.
 */
export function insertEngravings(
  key: MassPartKey,
  texts: readonly TextBlock[],
  latin: LatinBlocks,
  color: LiturgicalColor,
): readonly (TextBlock | EngravingBlock)[] {
  const engravings = new Map<number, EngravingBlock>();
  for (const { findGravure, findPlace } of ENGRAVING_RULES[key] ?? []) {
    const gravure = findGravure(texts);
    const rank = findPlace(texts, latin);
    const before = texts[rank - 1];
    const next = texts[rank];
    if (gravure === null || before === undefined || next === undefined) continue;
    const spaceBefore = before.isPartTitle
      ? SPACE_EM.underTitle
      : Math.max(next.spaceBefore, SPACE_EM.inText);
    engravings.set(rank, {
      ...{ id: `${next.partId}-engraving-${gravure}`, partId: next.partId, isPartTitle: false },
      ...{ kind: 'engraving', gravure, color, spaceBefore },
    });
  }
  return texts.flatMap((block, rank) => {
    const engraving = engravings.get(rank);
    // Le blanc du bloc passe avant la gravure, qui a le sien dessous.
    return engraving === undefined ? [block] : [engraving, { ...block, spaceBefore: 0 }];
  });
}
