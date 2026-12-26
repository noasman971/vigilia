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
  type DisplayBlock,
  type DisplaySettings,
  type PrayerPart,
} from '../../prayer-text/display-blocks.ts';
import {
  createMissingBlock,
  findPlace,
  hasOnlyTitle,
  insertLine,
  isHiddenBySettings,
  LINE_SPACE_EM,
  type OmissionBlock,
} from '../../prayer-text/placed-lines.ts';
import { writeSignLegend } from '../../prayer-text/sign-legend.ts';
import type { ReadingMark } from '../../reading/reading-types.ts';
import { listDistinctSources } from '../../sheets/part-sources.ts';
import type { ReadingPart } from '../../sheets/parts-list.ts';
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

/** Bloc de la page. */
export type MassPageBlock = DisplayBlock | OmissionBlock;

/** Partie de la messe. Son `id` est le `partId` de ses blocs, et l'`id` de son repère si elle est dite. */
export type MassPagePart = ReadingPart & {
  readonly key: MassPartKey;
  readonly latinTitle: string | null;
};

/** Page entière. Un Gloria dit plus loin n'a que sa ligne : ses blocs n'ont pas de partie dans `parts`. */
export type MassPage = {
  readonly parts: readonly MassPagePart[];
  readonly blocks: readonly MassPageBlock[];
  readonly marks: readonly ReadingMark[];
};

/** Réglages qui changent la page de la messe. */
export type MassPageSettings = DisplaySettings & {
  /** Faux : ni les prières de Léon XIII, ni la ligne qui les dirait omises. */
  readonly showLowMassPrayers?: boolean;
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

const COMMUNION_OF_THE_FAITHFUL = 'Communion des fidèles';

function createOmissionBlock(
  { key }: MassPart,
  { item }: Pick<MassOmission, 'item'>,
  text: string,
): OmissionBlock {
  const spaceBefore = item === 'part' ? LINE_SPACE_EM.omittedPart : LINE_SPACE_EM.line;
  const place = { id: `${key}-omission-${item}`, partId: key, isPartTitle: false };
  return { ...place, kind: 'omission', spaceBefore, text, spoken: text };
}

/** Un trait sans son graduel : le manque se dit au-dessus, le trait reste tel quel. */
const createMissingGradualBlock = ({ key, title }: MassPart): MassPageBlock =>
  createMissingBlock(`${key}-missing`, key, nameMassPart({ key, title }).title);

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

/** Textes lus par une partie. */
const listSources = ({ blocks }: MassPart): TextSource[] =>
  listDistinctSources(
    blocks.flatMap(({ items }) => items).flatMap((item) => (item.kind === 'omission' ? [] : item.sources)),
  );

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

/**
 * Partie dite. Vide, elle se dit manquante : jamais elle ne disparaît sans un mot. `null` si rien n'y manque : elle n'a
 * que des rubriques, et les réglages les masquent (messe chrismale, avant l'introït), ou rien ne s'y dit ce jour-là.
 */
function buildSaidPart(
  part: MassPart,
  names: PartNames,
  { mass, resolve, settings }: PageContext,
): BuiltPart | null {
  const { key } = part;
  const { passages, omissions } = readMassPart(part, resolve);
  const heading = { ...names, titleLanguage: 'fr', signLegend: null } as const;
  const prayer: PrayerPart = { id: key, heading, isCanon: key === 'canon', passages };
  const blocks = insertLines(buildDisplayBlocks(prayer, settings), omissions, part, mass);
  const [title] = blocks;
  if (title?.kind !== 'partTitle') return null;
  if (hasOnlyTitle(blocks)) {
    if (omissions.length > 0 || isHiddenBySettings(prayer, settings)) return null;
    blocks.push(createMissingBlock(`${key}-missing`, key));
  }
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
 * @param settings Rubriques, numéros de versets, noms du pape et de l'évêque, prières après la messe basse.
 * @param isToday Vrai si la page suit le jour du téléphone. Sans lui, les lignes parlent de « cette messe ».
 * @returns Parties, blocs et repères. Une partie dont les réglages ne laissent rien n'y est pas ; une partie vide y est,
 *   dite manquante.
 */
export function buildMassPage(
  mass: ComposedOrdinary,
  texts: TextLookup,
  settings: MassPageSettings,
  isToday = false,
): MassPage {
  const omitting: OmittingMass = { massNumber: mass.massNumber, isToday };
  const context: PageContext = { mass: omitting, resolve: createTokenResolver(texts), settings };
  const isGloriaMoved = hasGloriaInCollectPart(mass);
  const built = mass.parts
    .filter(({ key }) => key !== 'leonine-prayers' || settings.showLowMassPrayers !== false)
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
