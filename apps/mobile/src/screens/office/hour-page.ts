/**
 * Page d'une heure de l'office : de l'heure composée par le moteur aux blocs du fil, avec les repères et la feuille des
 * parties. Mêmes règles que la page de la messe (`screens/mass/mass-page.ts`). Pur.
 */
import type { TextLookup } from '@vigilia/content-reader';
import type { ComposedHour, HourOmission, HourPart, OfficeHour, TextSource } from '@vigilia/liturgy-engine';
import type { TokenResolver } from '@vigilia/text-markup';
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
  readRank,
  type OmissionBlock,
} from '../../prayer-text/placed-lines.ts';
import { writeSignLegend } from '../../prayer-text/sign-legend.ts';
import type { ReadingMark } from '../../reading/reading-types.ts';
import { listDistinctSources } from '../../sheets/part-sources.ts';
import type { ReadingPart } from '../../sheets/parts-list.ts';
import { listPageParts, type PagePart } from './hour-page-parts.ts';
import { describeOmittedPart, OMITTED_WORDS } from './hour-part-names.ts';
import {
  createHourTokenResolver,
  readHourPart,
  type HourPartContent,
  type PlacedHeading,
  type PlacedLine,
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

/** Ce que l'app dit à la place d'un texte : il ne se dit pas ici, ou la base ne l'a pas. */
function createLine(partId: string, { item }: PlacedLine, index: number): HourPageBlock {
  return item.kind === 'absence'
    ? createMissingBlock(`${partId}-missing-${index}`, partId)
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

/** Titre français d'un psaume ou d'une leçon : il ne se lit pas comme du latin. Le titre latin de la base reste dessous. */
function translateHeadings(
  blocks: readonly DisplayBlock[],
  headings: readonly PlacedHeading[],
): DisplayBlock[] {
  const titles = new Map(headings.map((heading) => [heading.rank, heading]));
  return blocks.map((block) => {
    const heading = block.kind === 'heading' ? titles.get(readRank(block)) : undefined;
    if (block.kind !== 'heading' || heading === undefined) return block;
    const { title, titleLanguage: language, latinTitle, spoken } = heading;
    return latinTitle === null
      ? { ...block, language, spoken }
      : { ...block, text: title, latinTitle, language, spoken };
  });
}

/**
 * Sous-repères : un par psaume ou leçon, dans une partie qui en a plusieurs. Les flèches s'y arrêtent, sur ce qui s'y dit
 * d'abord : l'antienne avant le psaume, la bénédiction avant la leçon. À Matines, la première leçon d'un nocturne commence au
 * verset qui suit les psaumes : sans cela, les flèches le sauteraient, avec le « Pater » et l'absolution.
 */
function createPlaceMarks(
  partId: string,
  headings: readonly PlacedHeading[],
  blocks: readonly HourPageBlock[],
): ReadingMark[] {
  if (headings.length < 2) return [];
  return headings.flatMap(({ startRank, title, titleLanguage }) => {
    const block = blocks[findPlace(blocks, startRank)];
    return block === undefined
      ? []
      : [{ id: block.id, title, titleLanguage, parentId: partId, isStep: true }];
  });
}

/** Textes lus par une partie. */
const listSources = ({ blocks }: HourPart): TextSource[] =>
  listDistinctSources(
    blocks
      .flatMap(({ items }) => items)
      .flatMap((item) => (item.kind === 'text' || item.kind === 'psalm' ? item.sources : [])),
  );

/** Partie dite. `null` : elle n'a que des rubriques, et les réglages les masquent. */
function buildSaidPart({ id, names, part }: PagePart, { resolve, settings }: PageContext): BuiltPart | null {
  const { passages, headings, lines }: HourPartContent = readHourPart(part, resolve);
  const prayer: PrayerPart = { id, heading: { ...names, signLegend: null }, isCanon: false, passages };
  const blocks = insertLines(translateHeadings(buildDisplayBlocks(prayer, settings), headings), id, lines);
  const isBare = hasOnlyTitle(blocks);
  if (part.isAssembled && isBare && isHiddenBySettings(prayer, settings)) return null;
  // Une partie que le moteur n'a pas su assembler, ou qu'il rend vide, se dit : jamais un titre sans rien dessous.
  if (!part.isAssembled || isBare) blocks.push(createMissingBlock(`${id}-missing-part`, id));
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
    marks: [mark, ...createPlaceMarks(id, headings, blocks)],
  };
}

function buildOmittedPart({ id, names: { title }, part }: PagePart, { hour }: PageContext): BuiltPart {
  const line = createOmissionBlock(id, 'part', describeOmittedPart(part.key, hour));
  const listed = { id, title, nature: 'ordinary', isOmitted: true, omittedWords: OMITTED_WORDS } as const;
  return {
    parts: [{ ...listed, sources: [] }],
    blocks: [{ ...line, spaceBefore: LINE_SPACE_EM.omittedPart }],
    marks: [],
  };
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
  const built = listPageParts(parts, hour)
    .map((listed) =>
      listed.part.omission === null ? buildSaidPart(listed, context) : buildOmittedPart(listed, context),
    )
    .filter((part) => part !== null);
  return {
    parts: built.flatMap((part) => part.parts),
    blocks: addSignLegend(built.flatMap((part) => part.blocks)),
    marks: built.flatMap((part) => part.marks),
  };
}
