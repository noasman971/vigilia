/**
 * D'une partie composée par le moteur (`computeHour`) aux passages du texte prié : marques lues, jetons développés,
 * signes de l'office tels qu'ils se montrent, et la place de chaque psaume, de chaque omission, de chaque manque. Pur.
 */
import type { TextLookup } from '@vigilia/content-reader';
import type {
  HourAbsence,
  HourOmission,
  HourPart,
  HourPartKey,
  HourPsalmPiece,
  HourTextPiece,
  PsalmReference,
} from '@vigilia/liturgy-engine';
import {
  parseMarkup,
  resolveTokens,
  showOfficeSigns,
  type Block,
  type MarkupContext,
  type TokenResolver,
} from '@vigilia/text-markup';
import type { PrayerPassage } from '../../prayer-text/display-blocks.ts';
import { createCommonPrayerResolver } from '../../prayer-text/token-resolver.ts';
import { nameGospelCanticle, nameTextTitle } from './hour-part-names.ts';

/** Ligne de l'app, à placer avant le bloc de rang `rank` (compté dans toute la partie, depuis 0). */
export type PlacedLine = { readonly rank: number; readonly item: HourOmission | HourAbsence };

/** Titre dans une partie : un psaume, un cantique, une leçon, le « Te Deum ». */
export type PlacedHeading = {
  readonly rank: number;
  /**
   * Rang de ce qui s'y dit d'abord : l'antienne d'un psaume, la bénédiction d'une leçon, et pour la première leçon après
   * les psaumes, le verset qui les sépare ; à défaut, le titre.
   */
  readonly startRank: number;
  readonly title: string;
  /** Titre français de l'app (« Psaume 4 »), ou titre latin de la base, faute de nom français (« Canticum Annæ »). */
  readonly titleLanguage: 'fr' | 'la';
  /** Titre latin de la base, à garder sous un nom français (« Canticum Simeonis », « Lectio 4 »). */
  readonly latinTitle: string | null;
  /** Ce que dit le lecteur d'écran. */
  readonly spoken: string;
};

/** Contenu d'une partie. Le rang d'un bloc est celui que `buildDisplayBlocks` met dans son identifiant. */
export type HourPartContent = {
  readonly passages: readonly PrayerPassage[];
  readonly headings: readonly PlacedHeading[];
  readonly lines: readonly PlacedLine[];
};

/** Titre et référence : ni rubrique ni parole, la parenthèse d'un titre (« (2–11) ») reste avec lui. */
const HEADING_CONTEXT: MarkupContext = { domain: 'horas', parentheses: 'said' };
/**
 * Les parenthèses des psaumes et des cantiques sont des numéros ou des rubriques (« (fit reverentia) », « (Aleph) »),
 * jamais des paroles dites : `test-content/screens/office/` le vérifie sur toute la base.
 */
const PSALM_CONTEXT: MarkupContext = { domain: 'horas', parentheses: 'rubric' };

/** Parties dont une ligne « ! » nomme une mémoire (« !Commemoratio S. … »). */
const PARTS_WITH_MEMORIES: ReadonlySet<HourPartKey> = new Set(['oration', 'commemorations']);
const LESSON_TITLE = /^Lectio \d+$/;

/** Section d'une leçon : une ligne « ! » y dit d'où vient le texte. */
const LESSON_SECTION = 'Lectio';

/** Section, pour le lecteur de marques : il y reconnaît le titre d'une mémoire, l'ouvrage d'où vient une leçon. */
function findSection(key: HourPartKey, title: string | null): string | undefined {
  if (title !== null && LESSON_TITLE.test(title)) return LESSON_SECTION;
  return PARTS_WITH_MEMORIES.has(key) ? 'Oratio' : undefined;
}

/** Fin d'un paragraphe : le groupe qui suit prend son blanc. */
const PARAGRAPH_END: Block = { kind: 'separator', pieces: [], line: 1, lineCount: 1 };

/** Un texte qui répond au précédent, ou la doxologie d'un psaume : rien ne les sépare. */
const RESPONSE_PATTERN = /^[Rr]\. /;
const GLORIA_TOKEN = '&Gloria';

const continuesPrevious = ({ text, token }: HourTextPiece): boolean =>
  RESPONSE_PATTERN.test(text) || (token?.startsWith(GLORIA_TOKEN) ?? false);

/** Ce qui se dit avant un titre, et lui appartient : l'antienne d'un psaume, la demande de bénédiction d'une leçon. */
const OPENING_PATTERN = /^(?:Ant\.|V\. Jube,) /;
const ANTIPHON_PATTERN = /^Ant\. /;
const BLESSING_PATTERN = /^Benedictio\. /;

type HeadingKind = 'psalm' | 'text';

/** Suit, au fil d'une partie, ce qui se dit avant un titre et lui appartient. */
function createOpeningTracker() {
  /** Rang de l'antienne ou de la bénédiction qui vient d'être lue, tant que rien d'autre ne la suit. */
  let openingRank: number | null = null;
  /** Après un psaume et son antienne, rang du premier texte : à Matines, le verset, puis « Pater » et l'absolution. */
  let bridgeRank: number | null = null;
  let isAfterPsalm = false;
  return {
    noteText(item: HourTextPiece, rank: number) {
      if (OPENING_PATTERN.test(item.text)) openingRank = rank;
      else if (!continuesPrevious(item) && !BLESSING_PATTERN.test(item.text)) openingRank = null;
      if (ANTIPHON_PATTERN.test(item.text)) bridgeRank = null;
      else if (isAfterPsalm && !continuesPrevious(item)) bridgeRank ??= rank;
    },
    /** Rang où commence ce titre, écrit au rang `rank`. */
    takeStart(kind: HeadingKind, rank: number): number {
      const start = (kind === 'text' ? bridgeRank : null) ?? openingRank ?? rank;
      [openingRank, bridgeRank, isAfterPsalm] = [null, null, kind === 'psalm'];
      return start;
    },
  };
}

type VerseReference = NonNullable<PsalmReference['from']>;

const formatVerse = ({ verse, letter }: VerseReference): string => `${verse}${letter ?? ''}`;

type HeadingWords = Pick<PlacedHeading, 'title' | 'spoken'>;

/** « Psaume 33 (2–11) » ; le lecteur d'écran dit « Psaume 33, versets 2 à 11 ». */
function namePsalm({ number, from, to }: PsalmReference): HeadingWords {
  const name = `Psaume ${number}`;
  if (from === null || to === null) return { title: name, spoken: name };
  const [first, last] = [formatVerse(from), formatVerse(to)];
  return { title: `${name} (${first}–${last})`, spoken: `${name}, versets ${first} à ${last}` };
}

type HeadingContent = {
  readonly blocks: readonly Block[];
  readonly placed: Omit<PlacedHeading, 'rank' | 'startRank'>;
};

/** Titre latin de la base, sous le nom français que l'app lui donne, si elle en a un. */
const nameLatinTitle = (title: string, frenchTitle: string | null): HeadingContent['placed'] =>
  frenchTitle === null
    ? { title, titleLanguage: 'la', latinTitle: null, spoken: title }
    : { title: frenchTitle, titleLanguage: 'fr', latinTitle: title, spoken: `${frenchTitle}, ${title}` };

/** Titre écrit dans une partie : « Lectio 4 ». */
const readTextTitle = (title: string): HeadingContent => ({
  blocks: parseMarkup(`!! ${title}`, HEADING_CONTEXT),
  placed: nameLatinTitle(title, nameTextTitle(title)),
});

/** D'où vient un cantique : une référence, comme pour une leçon, même sans livre ni chapitre (« Symbolum Athanasium »). */
const readPlaceOfCanticle = (place: string): Block[] =>
  parseMarkup(`!${place}`, { ...HEADING_CONTEXT, section: LESSON_SECTION });

/** Titre d'un psaume, et la référence d'un cantique. */
function readPsalmHeading({ psalm, heading }: HourPsalmPiece, key: HourPartKey): HeadingContent {
  if (heading === null) {
    const name = namePsalm(psalm);
    return {
      blocks: parseMarkup(`!! ${name.title}`, HEADING_CONTEXT),
      placed: { ...name, titleLanguage: 'fr', latinTitle: null },
    };
  }
  const { title, place } = heading;
  // La partie du cantique de l'Évangile porte déjà son nom français : il ne se répète pas.
  const frenchTitle = key === 'gospel-canticle' ? null : nameGospelCanticle(psalm.number);
  return {
    blocks: [...parseMarkup(`!! ${title}`, HEADING_CONTEXT), ...readPlaceOfCanticle(place)],
    placed: nameLatinTitle(title, frenchTitle),
  };
}

/** Sens des signes d'un texte : le moteur dit si ses parenthèses se prononcent. */
const readTextContext = ({ parentheses }: HourTextPiece, section: string | undefined): MarkupContext => ({
  ...{ domain: 'horas', parentheses },
  ...(section === undefined ? {} : { section }),
});

/** Lit une partie. Aucun mot de la base ne change : `showOfficeSigns` ne touche que ses signes. */
export function readHourPart(
  { key, blocks: textBlocks }: Pick<HourPart, 'key' | 'blocks'>,
  resolve: TokenResolver,
): HourPartContent {
  const passages: PrayerPassage[] = [];
  const headings: PlacedHeading[] = [];
  const lines: PlacedLine[] = [];
  const opening = createOpeningTracker();
  let rank = 0;
  const add = (blocks: readonly Block[]) => {
    passages.push({ blocks, isProper: false });
    rank += blocks.length;
  };
  const read = (text: string, context: MarkupContext) =>
    showOfficeSigns(resolveTokens(parseMarkup(text, context), resolve, context));
  const addHeading = (kind: HeadingKind, { blocks, placed }: HeadingContent) => {
    headings.push({ ...placed, rank, startRank: opening.takeStart(kind, rank) });
    add(blocks);
  };
  for (const { title, items } of textBlocks) {
    if (title !== null) addHeading('text', readTextTitle(title));
    const section = findSection(key, title);
    for (const item of items) {
      switch (item.kind) {
        case 'text':
          if (rank > 0 && !continuesPrevious(item)) add([PARAGRAPH_END]);
          opening.noteText(item, rank);
          add(read(item.text, readTextContext(item, section)));
          break;
        case 'psalm':
          if (rank > 0) add([PARAGRAPH_END]);
          addHeading('psalm', readPsalmHeading(item, key));
          add(read(item.text, PSALM_CONTEXT));
          break;
        default:
          lines.push({ rank, item });
      }
    }
  }
  return { passages, headings, lines };
}

/**
 * Texte d'un jeton que le moteur aurait laissé : la prière commune de ce nom, dans le fichier de l'office. Le moteur les
 * développe tous ; sans réponse, l'écran dit que le passage manque, il ne montre jamais « $Nom ».
 */
export const createHourTokenResolver = (texts: TextLookup): TokenResolver =>
  createCommonPrayerResolver(texts, { domain: 'horas', file: 'Psalterium/Common/Prayers' });
