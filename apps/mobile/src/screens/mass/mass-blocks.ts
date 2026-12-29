/**
 * Page de lecture de la messe, à plat : la tête, les encarts, le texte et ses gravures. Tout est un enfant direct du défilement : la place de lecture et le fil comptent ces blocs-là. Pur.
 */
import { hasNotesOfKind, type MassWords } from '../../companion/mass-words.ts';
import type { ReadingBlock, ReadingMark } from '../../reading/reading-types.ts';
import { accompany, type AccompanySettings, type CompanionBlock } from './accompany.ts';
import { insertEngravings, type EngravingBlock } from './mass-engravings.ts';
import type { MassHeading } from './mass-heading.ts';
import type { MassPage, MassPageBlock } from './mass-page.ts';

type ScreenBlock =
  /** Encart : les nouveaux textes n'ont pas pu être installés. */
  | { readonly kind: 'previousVersion' }
  | { readonly kind: 'massHeading'; readonly heading: MassHeading }
  /** Vendredi saint : ce qui tient lieu de l'ordinaire. */
  | { readonly kind: 'liturgicalActionNote' };

/** Bloc de l'écran de la messe. */
export type MassScreenBlock = MassPageBlock | EngravingBlock | CompanionBlock | (ReadingBlock & ScreenBlock);

export type MassBlocks = {
  readonly blocks: readonly MassScreenBlock[];
  readonly marks: readonly ReadingMark[];
  /** Bloc montré à la place d'un bloc caché. */
  readonly standIns: ReadonlyMap<string, string>;
};

/** `partId` de ce qui précède le texte : sans repère, donc sans nappe ni nœud. */
const HEAD_PART = 'head';

const createHeadBlock = (content: ScreenBlock): MassScreenBlock => ({
  ...{ id: `${HEAD_PART}-${content.kind}`, partId: HEAD_PART, isPartTitle: false },
  ...content,
});

function listHeadBlocks(options: MassBlocksOptions): MassScreenBlock[] {
  const { heading, keepsPreviousVersion } = options;
  const contents: (ScreenBlock | null)[] = [
    keepsPreviousVersion ? { kind: 'previousVersion' } : null,
    { kind: 'massHeading', heading },
    heading.celebration === 'Action liturgique' ? { kind: 'liturgicalActionNote' } : null,
  ];
  return contents.filter((content) => content !== null).map(createHeadBlock);
}

export type MassBlocksOptions = {
  readonly heading: MassHeading;
  readonly page: MassPage;
  readonly keepsPreviousVersion: boolean;
  /** Vrai : les gravures se posent dans le texte. */
  readonly showEngravings?: boolean;
  /** Français, gestes et notes à poser dans la page. */
  readonly companion: MassCompanion;
};

/** De quoi accompagner la messe : la page avec ses rubriques, les textes, les réglages. */
export type MassCompanion = {
  readonly anchors: MassPage['blocks'];
  readonly words: MassWords;
  readonly settings: Omit<AccompanySettings, 'showEngravings'>;
};

type TextBlock = MassPageBlock | EngravingBlock | CompanionBlock;

/** Les gravures peuvent venir avec les notes. Sinon, l'app les pose elle-même. */
function addEngravings(blocks: readonly TextBlock[], { page, heading }: MassBlocksOptions) {
  const texts = blocks.filter((block) => block.kind !== 'engraving');
  return [...new Set(texts.map(({ partId }) => partId))].flatMap((partId) => {
    const own = texts.filter((block) => block.partId === partId);
    const part = page.parts.find(({ id }) => id === partId);
    // Omise, ou dite plus loin (Gloria des Quatre-Temps de la Pentecôte) : une ligne, sans gravure.
    if (part === undefined || part.isOmitted) return own;
    const latin = page.blocks.filter((block) => block.partId === partId);
    return insertEngravings(part.key, own, latin, heading.lampColor);
  });
}

const listPartIds = (blocks: readonly ReadingBlock[]) => new Set(blocks.map(({ partId }) => partId));

/** Parties à lister : sans celles que la messe chantée ôte de la page, où rien ne répondrait à leur ligne. */
export function listShownParts(page: MassPage, { blocks }: Pick<MassBlocks, 'blocks'>): MassPage['parts'] {
  const [written, shown] = [listPartIds(page.blocks), listPartIds(blocks)];
  return page.parts.filter(({ id }) => shown.has(id) || !written.has(id));
}

/** Blocs et repères de l'écran. La source d'une partie s'ouvre de son titre. */
export function buildMassBlocks(options: MassBlocksOptions): MassBlocks {
  const { page, heading, showEngravings = false, companion } = options;
  const { anchors, words, settings } = companion;
  const { blocks: accompanied, standIns } = accompany(
    ...([anchors, page.blocks, words, { ...settings, showEngravings }, heading.lampColor] as const),
  );
  const blocks =
    showEngravings && !hasNotesOfKind(words, 'i') ? addEngravings(accompanied, options) : accompanied;
  const shownIds = new Set(blocks.flatMap(({ id, partId }) => [id, partId]));
  const marks = page.marks
    .map((mark) => (mark.parentId === null ? mark : { ...mark, id: standIns.get(mark.id) ?? mark.id }))
    .filter(({ id }) => shownIds.has(id));
  return { blocks: [...listHeadBlocks(options), ...blocks], marks, standIns };
}
