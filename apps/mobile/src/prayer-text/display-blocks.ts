/**
 * D'une partie de la messe, en blocs de `@vigilia/text-markup`, à la suite de blocs à dessiner : un bloc, un
 * enfant direct du défilement. Règles de la page de missel : maquette C (`grouper`, `prier`).
 */
import { groupBlocks, spokenTextOf, type Block, type Piece, type PrayerNames } from '@vigilia/text-markup';
import type { AppSettings } from '../preferences/settings.ts';
import type { ReadingBlock } from '../reading/reading-types.ts';
import { joinRuns } from './line-breaker.ts';
import { buildRuns, canOpenWithDropCap, RUN_STYLES, type PrayerRun } from './runs.ts';
import { PASSION_VOICES_TEXT } from './sign-legend.ts';

/** Suite de blocs de même origine : le texte du jour (`isProper`), ou l'ordinaire. */
export type PrayerPassage = { readonly blocks: readonly Block[]; readonly isProper: boolean };

/** Titre d'une partie. */
export type PartTitle = {
  readonly title: string;
  readonly titleLanguage: 'fr' | 'la';
  /** Nom latin, montré dessous s'il diffère du titre. */
  readonly latinTitle: string | null;
  /** Légende des signes, sous le premier titre de la page (`writeSignLegend`) ; `null` sous les autres. */
  readonly signLegend: string | null;
};

/** Partie à montrer, jetons déjà développés (`resolveTokens`). */
export type PrayerPart = {
  readonly id: string;
  /** `null` : pas de titre, le texte seul. */
  readonly heading: PartTitle | null;
  /** Canon : la plus grande lettrine de la messe, et le plus grand blanc avant son titre. */
  readonly isCanon: boolean;
  readonly passages: readonly PrayerPassage[];
};

/** Réglages qui changent ce qui se montre. */
export type DisplaySettings = Pick<
  AppSettings,
  'showRubrics' | 'showVerseNumbers' | 'popeName' | 'bishopName'
>;

/** Origine d'une partie : du jour, de l'ordinaire, ou des deux. */
export type PartNature = 'proper' | 'ordinary' | 'mixed';

/** Lettrine : hauteur en lignes à l'échelle ordinaire (`selectCapLines`), et encre. */
export type DropCapStyle = { readonly lines: 'canon' | 3 | 2; readonly tone: 'dropCap' | 'ink' };

/** Ligne d'une strophe ; un signe ou un numéro peut l'ouvrir. */
export type StanzaLine = { readonly sign: string | null; readonly runs: readonly PrayerRun[] };

type DisplayContent =
  | ({ readonly kind: 'partTitle'; readonly nature: PartNature; readonly isCanon: boolean } & PartTitle)
  | { readonly kind: 'text'; readonly runs: readonly PrayerRun[] }
  | { readonly kind: 'dropCap'; readonly runs: readonly PrayerRun[]; readonly cap: DropCapStyle }
  /** ℣, ℟, « S. », « M. », « Ant. »… puis ce qui se dit. */
  | { readonly kind: 'signed'; readonly sign: string; readonly runs: readonly PrayerRun[] }
  | { readonly kind: 'psalmVerse'; readonly number: string | null; readonly runs: readonly PrayerRun[] }
  | { readonly kind: 'stanza'; readonly lines: readonly StanzaLine[] }
  | { readonly kind: 'rubric'; readonly runs: readonly PrayerRun[] }
  /** `nature` : le mot « propre » ou « ordinaire » se lit sur la même ligne. */
  | { readonly kind: 'reference'; readonly text: string; readonly nature: 'proper' | 'ordinary' | null }
  | { readonly kind: 'caption'; readonly runs: readonly PrayerRun[] }
  /**
   * `language` : « fr » pour un titre que l'app écrit (« Psaume 4 ») ; sinon, le latin de la base. `latinTitle` : celui de
   * la base, à garder sous un titre français (« Canticum Simeonis »).
   */
  | {
      readonly kind: 'heading';
      readonly text: string;
      readonly language?: 'fr' | 'la';
      readonly latinTitle?: string;
    }
  | { readonly kind: 'consecration'; readonly runs: readonly PrayerRun[] }
  /** Dans une partie mêlée : où commence le propre, où l'ordinaire reprend. */
  | { readonly kind: 'nature'; readonly nature: 'proper' | 'ordinary' }
  /** Légende des voix de la Passion, juste avant la première. */
  | { readonly kind: 'voiceLegend' }
  /** `name` : ce qui manque, si le titre de la partie ne suffit pas à le dire. */
  | { readonly kind: 'missing'; readonly name?: string };

/** Bloc à dessiner (`PrayerBlockView`). */
export type DisplayBlock = ReadingBlock & {
  /** Blanc avant le bloc, en corps du texte prié. */
  readonly spaceBefore: number;
  /** Phrase du lecteur d'écran. */
  readonly spoken: string;
} & DisplayContent;

/** Bloc d'une nature donnée. */
export type DisplayBlockOf<Kind extends DisplayContent['kind']> = Extract<DisplayBlock, { kind: Kind }>;

/** Phrase montrée et dite à la place d'un texte que la base n'a pas (`parcours.md`). */
export const MISSING_PASSAGE_TEXT = 'Ce passage manque dans nos textes. Prenez votre missel pour celui-ci.';

/** La même phrase, précédée du nom de ce qui manque. */
export const describeMissingPassage = (name?: string): string =>
  name === undefined ? MISSING_PASSAGE_TEXT : `${name}. ${MISSING_PASSAGE_TEXT}`;

/** Mots montrés et dits pour l'origine d'un texte. */
export const NATURE_WORDS: Readonly<Record<PartNature, string>> = {
  proper: 'propre',
  ordinary: 'ordinaire',
  mixed: 'ordinaire et propre',
};

/** Blancs, en corps du texte. Deux blancs voisins ne s'ajoutent pas : le plus grand l'emporte. */
const SPACE_EM = {
  group: 0.7,
  paragraph: 0.32,
  afterRubric: 0.45,
  afterReference: 0.15,
  beforeConclusion: 0.1,
  beforeNature: 0.9,
  aroundLegend: 0.6,
  beforeHeading: 1.65,
  afterHeading: 0.6,
  aroundConsecration: 1.75,
} as const;

/** Longueurs qui décident d'une lettrine, en caractères : assez de texte pour couler autour d'elle. */
const CAP_LENGTHS = { proper: 60, properThreeLines: 84, ordinary: 110 } as const;
/** Une strophe : trois vers au moins, courts. Sinon, chaque ligne est un paragraphe de prose. */
const STANZA = { minLines: 3, longestLine: 60 } as const;

const SIGN_OF_KIND: Partial<Readonly<Record<Block['kind'], string>>> = {
  versicle: '℣',
  response: '℟',
  shortResponse: '℟',
  antiphon: 'Ant.',
};

/** Natures dont le signe est la lettre ou le mot écrit par la base (« S. », « Ps. »). */
const PREFIXED_KINDS: ReadonlySet<Block['kind']> = new Set([
  'dialogue',
  'psalmIncipit',
  'blessing',
  'absolution',
]);

function readSign(block: Block): string | null {
  const sign = SIGN_OF_KIND[block.kind];
  if (sign !== undefined || !PREFIXED_KINDS.has(block.kind)) return sign ?? null;
  const prefix = block.pieces.find((piece) => piece.kind === 'mark' && piece.mark === 'prefix');
  return prefix?.raw.trim() ?? null;
}

const isShownPiece = (piece: Piece, settings: DisplaySettings) =>
  (settings.showRubrics || piece.kind !== 'rubric') &&
  (settings.showVerseNumbers || piece.kind !== 'verseNumber');

const isShownBlock = ({ kind }: Block, settings: DisplaySettings) =>
  settings.showRubrics || (kind !== 'rubric' && kind !== 'omittedRubric');

/** Bloc montré : ce que les réglages masquent est ôté, son rang dans la partie ne change pas. */
type SourceBlock = { readonly block: Block; readonly index: number; readonly isProper: boolean };

/** Références, mémoires et titres restent quand les rubriques sont masquées : ils disent où l'on est. */
const listSourceBlocks = (part: PrayerPart, settings: DisplaySettings): SourceBlock[] =>
  part.passages
    .flatMap(({ blocks, isProper }) => blocks.map((block) => ({ block, isProper })))
    .map(({ block, isProper }, index) => {
      const pieces = block.pieces.filter((piece) => isShownPiece(piece, settings));
      return { block: { ...block, pieces }, index, isProper };
    })
    .filter(({ block }) => isShownBlock(block, settings));

/** Paragraphe à mettre en blocs : ses lignes, son groupe. */
type Paragraph = {
  readonly lines: readonly [SourceBlock, ...SourceBlock[]];
  readonly group: number;
  readonly opensGroup: boolean;
  /** Groupe d'une mémoire ou d'une préface : son texte reçoit sa propre lettrine. */
  readonly isNamedGroup: boolean;
};

const isStanza = (lines: readonly SourceBlock[]) =>
  lines.length >= STANZA.minLines &&
  lines.every(
    ({ block, isProper }) =>
      isProper === lines[0]?.isProper && joinRuns(buildRuns(block.pieces)).length <= STANZA.longestLine,
  );

function listParagraphs(sources: readonly SourceBlock[]): Paragraph[] {
  const sourceOf = new Map(sources.map((source) => [source.block, source]));
  return groupBlocks(sources.map(({ block }) => block)).flatMap(({ paragraphs }, group) => {
    const isNamedGroup = paragraphs
      .flat()
      .some(({ kind }) => kind === 'commemoration' || kind === 'prefaceTitle');
    return paragraphs
      .map((blocks) => blocks.flatMap((block) => sourceOf.get(block) ?? []))
      .flatMap((lines) => (isStanza(lines) ? [lines] : lines.map((line) => [line])))
      .flatMap(([first, ...others], index) =>
        first === undefined
          ? []
          : [{ lines: [first, ...others] as const, group, opensGroup: index === 0, isNamedGroup }],
      );
  });
}

/** Ce que la suite d'une partie doit savoir de ce qui précède. */
type PartProgress = {
  previous: DisplayContent | null;
  /** Groupe de la dernière lettrine du propre ou du Canon. */
  capGroup: number | null;
  wasProper: boolean;
  hasVoiceLegend: boolean;
};

const hasPassionVoice = ({ lines }: Paragraph): boolean =>
  lines.some(({ block }) => block.pieces.some(({ kind }) => kind === 'speaker'));

/** Lettrine d'un texte, ou `null` : trop court, ou la partie a déjà la sienne. */
function selectCap(
  { lines: [{ block, isProper }], group, isNamedGroup }: Paragraph,
  runs: readonly PrayerRun[],
  isCanon: boolean,
  { capGroup }: PartProgress,
): DropCapStyle | null {
  if (block.opening === 'firstLetter' || !canOpenWithDropCap(runs)) return null;
  const { length } = joinRuns(runs);
  if (isCanon && capGroup === null) return { lines: 'canon', tone: 'dropCap' };
  if (!isProper)
    return block.opening === 'initial' && length > CAP_LENGTHS.ordinary ? { lines: 2, tone: 'ink' } : null;
  const isFirstOfItsText = capGroup === null || (isNamedGroup && capGroup !== group);
  if (!isFirstOfItsText || length <= CAP_LENGTHS.proper) return null;
  return { lines: length < CAP_LENGTHS.properThreeLines ? 2 : 3, tone: 'dropCap' };
}

/** Le premier numéro va en marge ; « 21:2 » y devient « 2 », car le titre dit déjà le psaume. */
function describePsalmVerse({ pieces }: Block, names: PrayerNames): DisplayContent {
  const place = pieces.findIndex((piece) => piece.kind === 'verseNumber');
  const runs = buildRuns(
    pieces.filter((_piece, index) => index !== place),
    names,
  );
  const piece = pieces[place];
  const number = piece?.kind === 'verseNumber' ? (/\w+$/.exec(piece.text)?.[0] ?? null) : null;
  return { kind: 'psalmVerse', number, runs };
}

/** Contenu d'un bloc d'une ligne. */
function describeLine(block: Block, names: PrayerNames): DisplayContent {
  const sign = readSign(block);
  if (sign !== null) return { kind: 'signed', sign, runs: buildRuns(block.pieces, names) };
  switch (block.kind) {
    case 'missing':
    case 'token':
      return { kind: 'missing' };
    case 'verse':
      return describePsalmVerse(block, names);
    case 'reference':
      return { kind: 'reference', text: joinRuns(buildRuns(block.pieces)), nature: null };
    case 'heading':
      return { kind: 'heading', text: joinRuns(buildRuns(block.pieces, names)) };
    case 'rubric':
    case 'omittedRubric':
      return { kind: 'rubric', runs: buildRuns(block.pieces, names, RUN_STYLES.rubric) };
    case 'consecration':
      return { kind: 'consecration', runs: buildRuns(block.pieces, names, RUN_STYLES.consecration) };
    case 'commemoration':
    case 'prefaceTitle':
    case 'psalmTitle':
    case 'omittedTitle':
    case 'label':
    case 'choir':
      return { kind: 'caption', runs: buildRuns(block.pieces, names, RUN_STYLES.caption) };
    default:
      return { kind: 'text', runs: buildRuns(block.pieces, names) };
  }
}

const describeStanza = (lines: readonly SourceBlock[], names: PrayerNames): DisplayContent => ({
  kind: 'stanza',
  lines: lines
    .map(({ block }) => ({ sign: readSign(block), runs: buildRuns(block.pieces, names) }))
    .filter(({ runs }) => runs.length > 0),
});

/** Vrai si les réglages, ou une marque seule, n'ont rien laissé à montrer. */
function isEmpty(content: DisplayContent): boolean {
  if ('runs' in content) return content.runs.length === 0;
  if (content.kind === 'stanza') return content.lines.length === 0;
  return 'text' in content && content.text === '';
}

/** Blanc avant un bloc, selon ce qu'il est et ce qui le précède. */
function measureSpaceBefore(
  content: DisplayContent,
  previous: DisplayContent | null,
  { lines: [{ block }], opensGroup }: Paragraph,
): number {
  if (previous === null || previous.kind === 'nature') return 0;
  const isNature = content.kind === 'nature' || (content.kind === 'reference' && content.nature !== null);
  if (isNature) return SPACE_EM.beforeNature;
  if (content.kind === 'voiceLegend' || previous.kind === 'voiceLegend') return SPACE_EM.aroundLegend;
  if (content.kind === 'consecration' || previous.kind === 'consecration') return SPACE_EM.aroundConsecration;
  if (content.kind === 'heading') return SPACE_EM.beforeHeading;
  if (previous.kind === 'heading') return SPACE_EM.afterHeading;
  if (opensGroup) return SPACE_EM.group;
  if (block.kind === 'text' && block.opening === 'firstLetter') return SPACE_EM.beforeConclusion;
  if (previous.kind === 'rubric') return SPACE_EM.afterRubric;
  return previous.kind === 'reference' ? SPACE_EM.afterReference : SPACE_EM.paragraph;
}

function sayContent(content: DisplayContent, lines: readonly SourceBlock[], names: PrayerNames): string {
  if (content.kind === 'missing') return MISSING_PASSAGE_TEXT;
  const text = lines.map(({ block }) => spokenTextOf(block, names)).join(' ');
  return content.kind === 'reference' && content.nature !== null
    ? `${NATURE_WORDS[content.nature]} : ${text}`
    : text;
}

function readPartNature({ passages }: PrayerPart): PartNature {
  const origins = new Set(passages.filter(({ blocks }) => blocks.length > 0).map(({ isProper }) => isProper));
  if (origins.size === 2) return 'mixed';
  return origins.has(true) ? 'proper' : 'ordinary';
}

function createTitleBlock(part: PrayerPart, heading: PartTitle): DisplayBlock {
  const nature = readPartNature(part);
  const latinTitle = heading.latinTitle === heading.title ? null : heading.latinTitle;
  const spoken = [heading.title, latinTitle, nature === 'ordinary' ? null : NATURE_WORDS[nature]];
  return {
    ...{ id: `${part.id}-title`, partId: part.id, isPartTitle: true, spaceBefore: 0 },
    spoken: spoken.filter((words) => words !== null).join(', '),
    ...{ kind: 'partTitle', nature, isCanon: part.isCanon, ...heading, latinTitle },
  };
}

/**
 * Blocs à dessiner d'une partie, dans l'ordre. Les identifiants ne dépendent pas des réglages : la place de
 * lecture se garde quand on masque les rubriques.
 */
export function buildDisplayBlocks(part: PrayerPart, settings: DisplaySettings): DisplayBlock[] {
  const names = { pope: settings.popeName.ablative, bishop: settings.bishopName.ablative };
  const isMixed = readPartNature(part) === 'mixed';
  const blocks: DisplayBlock[] = part.heading === null ? [] : [createTitleBlock(part, part.heading)];
  const progress: PartProgress = { previous: null, capGroup: null, wasProper: false, hasVoiceLegend: false };
  const push = (id: string, content: DisplayContent, paragraph: Paragraph, spoken: string) => {
    const spaceBefore = measureSpaceBefore(content, progress.previous, paragraph);
    blocks.push({ id, partId: part.id, isPartTitle: false, spaceBefore, spoken, ...content });
    progress.previous = content;
  };
  for (const paragraph of listParagraphs(listSourceBlocks(part, settings))) {
    const { lines, group } = paragraph;
    const [{ block, index, isProper }] = lines;
    let content = lines.length > 1 ? describeStanza(lines, names) : describeLine(block, names);
    if (isEmpty(content)) continue;
    const id = `${part.id}-${index}`;
    if (!progress.hasVoiceLegend && hasPassionVoice(paragraph)) {
      push(`${id}-voices`, { kind: 'voiceLegend' }, paragraph, PASSION_VOICES_TEXT);
      progress.hasVoiceLegend = true;
    }
    const nature = isProper ? 'proper' : 'ordinary';
    if (isMixed && isProper !== progress.wasProper) {
      if (content.kind === 'reference') content = { ...content, nature };
      else push(`${id}-nature`, { kind: 'nature', nature }, paragraph, NATURE_WORDS[nature]);
    }
    progress.wasProper = isProper;
    if (content.kind === 'text') {
      const cap = selectCap(paragraph, content.runs, part.isCanon, progress);
      if (cap !== null) content = { kind: 'dropCap', runs: content.runs, cap };
      if (cap !== null && cap.tone === 'dropCap') progress.capGroup = group;
    }
    push(id, content, paragraph, sayContent(content, lines, names));
  }
  return blocks;
}
