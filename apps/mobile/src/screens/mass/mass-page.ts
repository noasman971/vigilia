/**
 * Page de la messe : de la messe composée par le moteur (`composeOrdinary`) aux blocs du fil, à plat, avec
 * les repères et la feuille des parties. Pur : l'écran n'a plus qu'à dessiner. Un bloc est un enfant direct
 * du défilement ; son identifiant ne dépend que du texte, et la place de lecture s'y accroche.
 */
import type { TextLookup } from '@vigilia/content-reader';
import type {
  ComposedOrdinary,
  MassOmission,
  MassPart,
  MassPartKey,
  TextSource,
} from '@vigilia/liturgy-engine';
import type { TokenResolver } from '@vigilia/text-markup';
import { hasGloriaInCollectPart } from '../../liturgy/moved-gloria.ts';
import {
  buildDisplayBlocks,
  describeMissingPassage,
  type DisplayBlock,
  type DisplaySettings,
  type PartNature,
} from '../../prayer-text/display-blocks.ts';
import { writeSignLegend } from '../../prayer-text/sign-legend.ts';
import type { ReadingBlock, ReadingMark } from '../../reading/reading-types.ts';
import { lacksGradual } from './lone-tracts.ts';
import { listPlacedMarks, type PlacedMark } from './mass-marks.ts';
import { createTokenResolver, readMassPart, type PlacedOmission } from './mass-passages.ts';
import {
  MOVED_GLORIA_LINE,
  writeOmissionLine,
  writeOmittedWords,
  type OmittingMass,
} from './omission-lines.ts';
import { nameFullText, nameMassPart, type PartNames } from './part-names.ts';

/** Ligne courte à la place de ce qui ne se dit pas. */
export type OmissionBlock = ReadingBlock & {
  readonly kind: 'omission';
  /** Blanc avant la ligne, en corps du texte prié. */
  readonly spaceBefore: number;
  readonly text: string;
  readonly spoken: string;
};

/** Bloc de la page. */
export type MassPageBlock = DisplayBlock | OmissionBlock;

/** Partie, telle que la feuille des parties et celle de la source la montrent. */
export type MassPagePart = {
  /** `partId` de ses blocs, et `id` de son repère. */
  readonly id: string;
  readonly key: MassPartKey;
  readonly title: string;
  readonly latinTitle: string | null;
  readonly nature: PartNature;
  /** Vrai : la partie entière est omise. Elle a une ligne dans la page, et pas de repère. */
  readonly isOmitted: boolean;
  /** Ce que la feuille des parties en dit alors (« pas aujourd'hui ») ; `null` si la partie est dite. */
  readonly omittedWords: string | null;
  /** Textes lus, sans doublon, dans l'ordre ; vide si la partie est omise. */
  readonly sources: readonly TextSource[];
};

/** Page entière. Un Gloria dit plus loin n'a que sa ligne : ses blocs n'ont pas de partie dans `parts`. */
export type MassPage = {
  readonly parts: readonly MassPagePart[];
  readonly blocks: readonly MassPageBlock[];
  readonly marks: readonly ReadingMark[];
};

/** Partie prête : ses blocs, ses repères. */
type BuiltPart = {
  /** `null` : une ligne seule, que la feuille des parties ne montre pas. */
  readonly part: MassPagePart | null;
  readonly blocks: readonly MassPageBlock[];
  readonly marks: readonly ReadingMark[];
};

type PageContext = {
  readonly mass: OmittingMass;
  readonly resolve: TokenResolver;
  readonly settings: DisplaySettings;
};

/** Blancs avant une omission, en corps du texte : la ligne qui remplace une partie, celle qui est dedans. */
const SPACE_EM = { omittedPart: 2, line: 0.7 } as const;

const COMMUNION_OF_THE_FAITHFUL = 'Communion des fidèles';

function createOmissionBlock(
  { key }: MassPart,
  { item }: Pick<MassOmission, 'item'>,
  text: string,
): OmissionBlock {
  const spaceBefore = item === 'part' ? SPACE_EM.omittedPart : SPACE_EM.line;
  const place = { id: `${key}-omission-${item}`, partId: key, isPartTitle: false };
  return { ...place, kind: 'omission', spaceBefore, text, spoken: text };
}

/** Un trait sans son graduel : le manque se dit au-dessus, le trait reste tel quel. */
function createMissingGradualBlock({ key, title }: MassPart): MassPageBlock {
  const { title: name } = nameMassPart({ key, title });
  const place = { id: `${key}-missing`, partId: key, isPartTitle: false, spaceBefore: SPACE_EM.line };
  return { ...place, kind: 'missing', name, spoken: describeMissingPassage(name) };
}

/** Rang du texte d'où vient un bloc (`canon-12`, `canon-12-nature`) ; -1 pour un titre ou une omission. */
export const readRank = ({ id, partId }: ReadingBlock): number =>
  Number(/^-(\d+)(?:-(?:nature|voices))?$/.exec(id.slice(partId.length))?.[1] ?? -1);

/** Place, parmi les blocs montrés, du texte de rang `rank`, ou de ce qui le suit s'il est masqué. */
function findPlace(blocks: readonly ReadingBlock[], rank: number): number {
  const place = blocks.findIndex((block) => readRank(block) >= rank);
  return place < 0 ? blocks.length : place;
}

/** Pose une ligne de l'app entre deux blocs. Le premier bloc d'une partie n'a pas de blanc avant lui. */
function insertLine(blocks: MassPageBlock[], place: number, line: MassPageBlock): void {
  const next = blocks[place];
  const isFirst = blocks[place - 1]?.isPartTitle ?? true;
  if (next !== undefined)
    blocks.splice(place, 1, { ...next, spaceBefore: Math.max(next.spaceBefore, SPACE_EM.line) });
  blocks.splice(place, 0, isFirst ? { ...line, spaceBefore: 0 } : line);
}

/** Pose à leur place les lignes d'omission, et le graduel que la base n'a pas. */
function insertLines(
  display: readonly DisplayBlock[],
  omissions: readonly PlacedOmission[],
  part: MassPart,
  mass: OmittingMass,
): MassPageBlock[] {
  const blocks: MassPageBlock[] = [...display];
  for (const { omission, rank } of omissions) {
    const text = writeOmissionLine(part.key, omission, mass);
    if (text !== null) insertLine(blocks, findPlace(blocks, rank), createOmissionBlock(part, omission, text));
  }
  if (lacksGradual(part)) insertLine(blocks, findPlace(blocks, 0), createMissingGradualBlock(part));
  return blocks;
}

/** Sous-repères : un par bloc au plus, dans l'ordre de la page. */
function createSubMarks(
  partId: string,
  placedMarks: readonly PlacedMark[],
  blocks: readonly MassPageBlock[],
): ReadingMark[] {
  const marks = new Map<number, ReadingMark>();
  const add = (place: number, { title, titleLanguage }: Omit<PlacedMark, 'rank'>) => {
    const block = blocks[place];
    if (block !== undefined && !marks.has(place))
      marks.set(place, { id: block.id, title, titleLanguage, parentId: partId });
  };
  for (const mark of placedMarks) add(findPlace(blocks, mark.rank), mark);
  const communion = blocks.findIndex(({ id }) => id.endsWith('-omission-communion-of-the-faithful'));
  add(communion, { title: COMMUNION_OF_THE_FAITHFUL, titleLanguage: 'fr' });
  return [...marks].sort(([left], [right]) => left - right).map(([, mark]) => mark);
}

/** Textes lus par une partie, sans doublon. Les lignes de l'Ordo ne se montrent pas. */
function listSources({ blocks }: MassPart): TextSource[] {
  const sources = new Map<string, TextSource>();
  for (const item of blocks.flatMap(({ items }) => items)) {
    if (item.kind === 'omission') continue;
    for (const { domain, file, section, variantCondition } of item.sources) {
      const key = [domain, file, section, variantCondition].join('|');
      if (!sources.has(key)) sources.set(key, { domain, file, section, variantCondition });
    }
  }
  return [...sources.values()];
}

function buildOmittedPart(
  part: MassPart,
  omission: MassOmission,
  names: PartNames,
  mass: OmittingMass,
): BuiltPart {
  const { key } = part;
  const text = writeOmissionLine(key, omission, mass);
  const omittedWords = writeOmittedWords(mass);
  return {
    part: { id: key, key, ...names, nature: 'ordinary', isOmitted: true, omittedWords, sources: [] },
    blocks: text === null ? [] : [createOmissionBlock(part, omission, text)],
    marks: [],
  };
}

/** Gloria dit dans la collecte : sa ligne seule. Il a son repère là où il se dit. */
const buildMovedGloria = (part: MassPart, omission: MassOmission): BuiltPart => ({
  part: null,
  blocks: [createOmissionBlock(part, omission, MOVED_GLORIA_LINE)],
  marks: [],
});

/** Partie dite, ou `null` s'il n'en reste rien : la messe chrismale n'a qu'une rubrique avant l'introït. */
function buildSaidPart(
  part: MassPart,
  names: PartNames,
  { mass, resolve, settings }: PageContext,
): BuiltPart | null {
  const { key } = part;
  const { passages, omissions } = readMassPart(part, resolve);
  const heading = { ...names, titleLanguage: 'fr', signLegend: null } as const;
  const display = buildDisplayBlocks({ id: key, heading, isCanon: key === 'canon', passages }, settings);
  const blocks = insertLines(display, omissions, part, mass);
  const [title] = blocks;
  if (title?.kind !== 'partTitle' || blocks.length === 1) return null;
  const placedMarks = listPlacedMarks(
    key,
    passages.flatMap((passage) => passage.blocks),
  );
  const mark: ReadingMark = { id: key, title: names.title, titleLanguage: 'fr', parentId: null };
  return {
    part: {
      ...{ id: key, key, ...names, nature: title.nature },
      ...{ isOmitted: false, omittedWords: null, sources: listSources(part) },
    },
    blocks,
    marks: [mark, ...createSubMarks(key, placedMarks, blocks)],
  };
}

/** La légende des signes suit le premier titre de la page, et ne dit que les signes de cette page. */
function addSignLegend(blocks: readonly MassPageBlock[]): readonly MassPageBlock[] {
  const signLegend = writeSignLegend(blocks.filter((block) => block.kind !== 'omission'));
  const first = blocks.find(({ kind }) => kind === 'partTitle');
  return blocks.map((block) =>
    block === first && block.kind === 'partTitle' ? { ...block, signLegend } : block,
  );
}

/**
 * Construit la page d'une messe.
 * @param mass Messe composée par le moteur (`AppEngine.ordinary`).
 * @param texts Textes de la base, pour un jeton que le moteur aurait laissé.
 * @param settings Rubriques, numéros de versets, noms du pape et de l'évêque.
 * @param isToday Vrai si la page suit le jour du téléphone. Sans lui, les lignes parlent de « cette messe ».
 * @returns Parties, blocs et repères. Une partie dont les réglages ne laissent rien n'y est pas.
 */
export function buildMassPage(
  mass: ComposedOrdinary,
  texts: TextLookup,
  settings: DisplaySettings,
  isToday = false,
): MassPage {
  const omitting: OmittingMass = { massNumber: mass.massNumber, isToday };
  const context: PageContext = { mass: omitting, resolve: createTokenResolver(texts), settings };
  const isGloriaMoved = hasGloriaInCollectPart(mass);
  const built = mass.parts
    .map((part) => {
      const names = mass.isFullText ? nameFullText(mass.date) : nameMassPart(part);
      if (part.omission === null) return buildSaidPart(part, names, context);
      if (part.key === 'gloria' && isGloriaMoved) return buildMovedGloria(part, part.omission);
      return buildOmittedPart(part, part.omission, names, omitting);
    })
    .filter((part) => part !== null);
  const blocks = built.flatMap((part) => part.blocks);
  return {
    parts: built.flatMap(({ part }) => part ?? []),
    // Le texte continu n'a pas de légende en tête (maquette C).
    blocks: mass.isFullText ? blocks : addSignLegend(blocks),
    marks: built.flatMap(({ marks }) => marks),
  };
}
