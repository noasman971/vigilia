/**
 * Page d'une heure de l'office : de l'heure composée par le moteur aux blocs du fil, avec les repères et la feuille des
 * parties. Mêmes règles que la page de la messe (`screens/mass/mass-page.ts`). Pur.
 */
import type { TextLookup } from '@vigilia/content-reader';
import type { ComposedHour, HourOmission, HourPart, OfficeHour, TextSource } from '@vigilia/liturgy-engine';
import type { TokenResolver } from '@vigilia/text-markup';
import {
  buildDisplayBlocks,
  describeMissingPassage,
  type DisplayBlock,
  type DisplaySettings,
  type PrayerPart,
} from '../../prayer-text/display-blocks.ts';
import {
  findPlace,
  insertLine,
  LINE_SPACE_EM,
  readRank,
  type OmissionBlock,
} from '../../prayer-text/placed-lines.ts';
import { writeSignLegend } from '../../prayer-text/sign-legend.ts';
import type { ReadingMark } from '../../reading/reading-types.ts';
import { listDistinctSources } from '../../sheets/part-sources.ts';
import type { ReadingPart } from '../../sheets/parts-list.ts';
import { describeOmittedPart, nameHourPart, OMITTED_WORDS } from './hour-part-names.ts';
import {
  createHourTokenResolver,
  readHourPart,
  type HourPartContent,
  type PlacedLine,
  type PlacedPsalm,
} from './hour-passages.ts';

/** Bloc de la page. */
export type HourPageBlock = DisplayBlock | OmissionBlock;

/** Page entière. */
export type HourPage = {
  readonly parts: readonly ReadingPart[];
  readonly blocks: readonly HourPageBlock[];
  readonly marks: readonly ReadingMark[];
};

/** Partie prête : ses blocs, ses repères. */
type BuiltPart = HourPage & { readonly parts: readonly [ReadingPart] };

type PageContext = {
  readonly hour: OfficeHour;
  readonly resolve: TokenResolver;
  readonly settings: DisplaySettings;
};

const GLORIA_TOKEN = '&Gloria';
const NO_GLORIA_LINE = 'Pas de Gloria Patri ici.';
/** Omission dont le moteur ne donne pas l'avis. */
const UNNAMED_OMISSION_LINE = 'Un texte ne se dit pas ici ce jour-là.';

/** Ce qui ne se dit pas, dans une partie : en français pour le Gloria Patri, sinon l'avis latin de la base. */
const describeOmission = ({ token, notice }: HourOmission): string =>
  token?.startsWith(GLORIA_TOKEN) === true ? NO_GLORIA_LINE : (notice ?? UNNAMED_OMISSION_LINE);

function createOmissionBlock(partId: string, name: string | number, text: string): OmissionBlock {
  const place = { id: `${partId}-omission-${name}`, partId, isPartTitle: false };
  return { ...place, kind: 'omission', spaceBefore: LINE_SPACE_EM.line, text, spoken: text };
}

function createMissingBlock(partId: string, name: string | number): HourPageBlock {
  const place = { id: `${partId}-missing-${name}`, partId, isPartTitle: false };
  return { ...place, kind: 'missing', spaceBefore: LINE_SPACE_EM.line, spoken: describeMissingPassage() };
}

/** Ce que l'app dit à la place d'un texte : il ne se dit pas ici, ou la base ne l'a pas. */
function createLine(partId: string, { item }: PlacedLine, index: number): HourPageBlock {
  return item.kind === 'absence'
    ? createMissingBlock(partId, index)
    : createOmissionBlock(partId, index, describeOmission(item));
}

/** Pose les lignes de l'app à leur rang. Deux lignes du même rang gardent leur ordre. */
function insertLines(
  display: readonly DisplayBlock[],
  partId: string,
  lines: readonly PlacedLine[],
): HourPageBlock[] {
  const blocks: HourPageBlock[] = [...display];
  lines.forEach((line, index) => {
    insertLine(blocks, findPlace(blocks, line.rank), createLine(partId, line, index));
  });
  return blocks;
}

/** Le titre français d'un psaume ne se lit pas comme du latin. */
function translateHeadings(blocks: readonly DisplayBlock[], psalms: readonly PlacedPsalm[]): DisplayBlock[] {
  const titles = new Map(psalms.map((psalm) => [psalm.rank, psalm]));
  return blocks.map((block) => {
    const psalm = block.kind === 'heading' ? titles.get(readRank(block)) : undefined;
    if (block.kind !== 'heading' || psalm === undefined) return block;
    return { ...block, language: psalm.titleLanguage, spoken: psalm.spoken };
  });
}

/** Sous-repères : un par psaume, dans une partie qui en a plusieurs. */
function createPsalmMarks(
  partId: string,
  psalms: readonly PlacedPsalm[],
  blocks: readonly HourPageBlock[],
): ReadingMark[] {
  if (psalms.length < 2) return [];
  return psalms.flatMap(({ rank, title, titleLanguage }) => {
    const block = blocks[findPlace(blocks, rank)];
    return block === undefined ? [] : [{ id: block.id, title, titleLanguage, parentId: partId }];
  });
}

/** Textes lus par une partie. */
const listSources = ({ blocks }: HourPart): TextSource[] =>
  listDistinctSources(
    blocks
      .flatMap(({ items }) => items)
      .flatMap((item) => (item.kind === 'text' || item.kind === 'psalm' ? item.sources : [])),
  );

/** Vrai si une liste de blocs n'a que son titre. */
const hasOnlyTitle = (blocks: readonly HourPageBlock[]): boolean =>
  blocks.every(({ isPartTitle }) => isPartTitle);

/** Vrai si les réglages masquent tout ce qu'une partie montrerait. */
const isHiddenBySettings = (part: PrayerPart, settings: DisplaySettings): boolean =>
  !hasOnlyTitle(buildDisplayBlocks(part, { ...settings, showRubrics: true, showVerseNumbers: true }));

/** Partie dite. `null` : elle n'a que des rubriques, et les réglages les masquent. */
function buildSaidPart(part: HourPart, id: string, context: PageContext): BuiltPart | null {
  const { hour, resolve, settings } = context;
  const names = nameHourPart(part, hour);
  const { passages, psalms, lines }: HourPartContent = readHourPart(part, resolve);
  const prayer: PrayerPart = { id, heading: { ...names, signLegend: null }, isCanon: false, passages };
  const blocks = insertLines(translateHeadings(buildDisplayBlocks(prayer, settings), psalms), id, lines);
  const isBare = hasOnlyTitle(blocks);
  if (part.isAssembled && isBare && isHiddenBySettings(prayer, settings)) return null;
  // Une partie que le moteur n'a pas su assembler, ou qu'il rend vide, se dit : jamais un titre sans rien dessous.
  if (!part.isAssembled || isBare) blocks.push(createMissingBlock(id, 'part'));
  const mark: ReadingMark = { id, title: names.title, titleLanguage: names.titleLanguage, parentId: null };
  const listed = {
    id,
    title: names.title,
    nature: 'ordinary',
    isOmitted: false,
    omittedWords: null,
  } as const;
  return {
    parts: [{ ...listed, sources: listSources(part) }],
    blocks,
    marks: [mark, ...createPsalmMarks(id, psalms, blocks)],
  };
}

function buildOmittedPart(part: HourPart, id: string, { hour }: PageContext): BuiltPart {
  const { title } = nameHourPart(part, hour);
  const line = createOmissionBlock(id, 'part', describeOmittedPart(part.key, hour));
  const listed = { id, title, nature: 'ordinary', isOmitted: true, omittedWords: OMITTED_WORDS } as const;
  return {
    parts: [{ ...listed, sources: [] }],
    blocks: [{ ...line, spaceBefore: LINE_SPACE_EM.omittedPart }],
    marks: [],
  };
}

/** Identifiant de chaque partie : sa clé, ou « opening.2 » si l'heure en a deux. */
function listPartIds(parts: readonly HourPart[]): string[] {
  return parts.map(({ key }, index) => {
    const rank = parts.slice(0, index + 1).filter((part) => part.key === key).length;
    return rank === 1 ? key : `${key}.${rank}`;
  });
}

/** La légende des signes suit le premier titre de la page, et ne dit que les signes de cette page. */
function addSignLegend(blocks: readonly HourPageBlock[]): readonly HourPageBlock[] {
  const signLegend = writeSignLegend(blocks.filter((block) => block.kind !== 'omission'));
  const first = blocks.find(({ kind }) => kind === 'partTitle');
  return blocks.map((block) =>
    block === first && block.kind === 'partTitle' ? { ...block, signLegend } : block,
  );
}

/**
 * Construit la page d'une heure.
 * @param composed Heure composée par le moteur (`AppEngine.hour`).
 * @param hour Laquelle.
 * @param texts Textes de la base, pour un jeton que le moteur aurait laissé.
 * @param settings Rubriques, numéros de versets.
 */
export function buildHourPage(
  { parts }: Pick<ComposedHour, 'parts'>,
  hour: OfficeHour,
  texts: TextLookup,
  settings: DisplaySettings,
): HourPage {
  const context: PageContext = { hour, resolve: createHourTokenResolver(texts), settings };
  const ids = listPartIds(parts);
  const built = parts
    .map((part, index) => {
      const id = ids[index] ?? part.key;
      return part.omission === null ? buildSaidPart(part, id, context) : buildOmittedPart(part, id, context);
    })
    .filter((part) => part !== null);
  return {
    parts: built.flatMap((part) => part.parts),
    blocks: addSignLegend(built.flatMap((part) => part.blocks)),
    marks: built.flatMap((part) => part.marks),
  };
}
