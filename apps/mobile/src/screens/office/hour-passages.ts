/**
 * D'une partie composée par le moteur (`computeHour`) aux passages du texte prié : marques lues, jetons développés,
 * signes de l'office tels qu'ils se montrent, et la place de chaque psaume, de chaque omission, de chaque manque. Pur.
 */
import type { TextLookup } from '@vigilia/content-reader';
import type {
  HourAbsence,
  HourOmission,
  HourPart,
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
import { nameGospelCanticle } from './hour-part-names.ts';

/** Ligne de l'app, à placer avant le bloc de rang `rank` (compté dans toute la partie, depuis 0). */
export type PlacedLine = { readonly rank: number; readonly item: HourOmission | HourAbsence };

/** Psaume ou cantique : le rang de son titre, et ce titre. */
export type PlacedPsalm = {
  readonly rank: number;
  readonly title: string;
  /** Titre français de l'app (« Psaume 4 »), ou titre latin de la base, faute de nom français (« Canticum Annæ »). */
  readonly titleLanguage: 'fr' | 'la';
  /** Titre latin de la base, à garder sous un nom français (« Canticum Simeonis »). */
  readonly latinTitle: string | null;
  /** Ce que dit le lecteur d'écran. */
  readonly spoken: string;
};

/** Contenu d'une partie. Le rang d'un bloc est celui que `buildDisplayBlocks` met dans son identifiant. */
export type HourPartContent = {
  readonly passages: readonly PrayerPassage[];
  readonly psalms: readonly PlacedPsalm[];
  readonly lines: readonly PlacedLine[];
};

/** Titre et référence : ni rubrique ni parole, la parenthèse d'un titre (« (2–11) ») reste avec lui. */
const HEADING_CONTEXT: MarkupContext = { domain: 'horas', parentheses: 'said' };
/**
 * Les parenthèses des psaumes et des cantiques sont des numéros ou des rubriques (« (fit reverentia) », « (Aleph) »),
 * jamais des paroles dites : `test-content/screens/office/` le vérifie sur toute la base.
 */
const PSALM_CONTEXT: MarkupContext = { domain: 'horas', parentheses: 'rubric' };

/** Fin d'un paragraphe : le groupe qui suit prend son blanc. */
const PARAGRAPH_END: Block = { kind: 'separator', pieces: [], line: 1, lineCount: 1 };

/** Un texte qui répond au précédent, ou la doxologie d'un psaume : rien ne les sépare. */
const RESPONSE_PATTERN = /^[Rr]\. /;
const GLORIA_TOKEN = '&Gloria';

const continuesPrevious = ({ text, token }: HourTextPiece): boolean =>
  RESPONSE_PATTERN.test(text) || (token?.startsWith(GLORIA_TOKEN) ?? false);

type VerseReference = NonNullable<PsalmReference['from']>;

const formatVerse = ({ verse, letter }: VerseReference): string => `${verse}${letter ?? ''}`;

/** « Psaume 33 (2–11) » ; le lecteur d'écran dit « Psaume 33, versets 2 à 11 ». */
function namePsalm({ number, from, to }: PsalmReference): Pick<PlacedPsalm, 'title' | 'spoken'> {
  const name = `Psaume ${number}`;
  if (from === null || to === null) return { title: name, spoken: name };
  const [first, last] = [formatVerse(from), formatVerse(to)];
  return { title: `${name} (${first}–${last})`, spoken: `${name}, versets ${first} à ${last}` };
}

/** Titre d'un psaume, et la référence d'un cantique. */
function readPsalmHeading({ psalm, heading }: HourPsalmPiece): {
  readonly blocks: readonly Block[];
  readonly placed: Omit<PlacedPsalm, 'rank'>;
} {
  if (heading === null) {
    const name = namePsalm(psalm);
    return {
      blocks: parseMarkup(`!! ${name.title}`, HEADING_CONTEXT),
      placed: { ...name, titleLanguage: 'fr', latinTitle: null },
    };
  }
  const { title, place } = heading;
  const frenchTitle = nameGospelCanticle(psalm.number);
  return {
    blocks: [...parseMarkup(`!! ${title}`, HEADING_CONTEXT), ...parseMarkup(`!${place}`, HEADING_CONTEXT)],
    placed:
      frenchTitle === null
        ? { title, titleLanguage: 'la', latinTitle: null, spoken: title }
        : { title: frenchTitle, titleLanguage: 'fr', latinTitle: title, spoken: `${frenchTitle}, ${title}` },
  };
}

/** Lit une partie. Aucun mot de la base ne change : `showOfficeSigns` ne touche que ses signes. */
export function readHourPart(part: Pick<HourPart, 'blocks'>, resolve: TokenResolver): HourPartContent {
  const passages: PrayerPassage[] = [];
  const psalms: PlacedPsalm[] = [];
  const lines: PlacedLine[] = [];
  let rank = 0;
  const add = (blocks: readonly Block[]) => {
    passages.push({ blocks, isProper: false });
    rank += blocks.length;
  };
  const read = (text: string, context: MarkupContext) =>
    showOfficeSigns(resolveTokens(parseMarkup(text, context), resolve, context));
  for (const { title, items } of part.blocks) {
    if (title !== null) add(parseMarkup(`!! ${title}`, HEADING_CONTEXT));
    for (const item of items) {
      switch (item.kind) {
        case 'text':
          if (rank > 0 && !continuesPrevious(item)) add([PARAGRAPH_END]);
          add(read(item.text, { domain: 'horas', parentheses: item.parentheses }));
          break;
        case 'psalm': {
          const { blocks, placed } = readPsalmHeading(item);
          if (rank > 0) add([PARAGRAPH_END]);
          psalms.push({ ...placed, rank });
          add([...blocks, ...read(item.text, PSALM_CONTEXT)]);
          break;
        }
        default:
          lines.push({ rank, item });
      }
    }
  }
  return { passages, psalms, lines };
}

/**
 * Texte d'un jeton que le moteur aurait laissé : la prière commune de ce nom, dans le fichier de l'office. Le moteur les
 * développe tous ; sans réponse, l'écran dit que le passage manque, il ne montre jamais « $Nom ».
 */
export const createHourTokenResolver = (texts: TextLookup): TokenResolver =>
  createCommonPrayerResolver(texts, { domain: 'horas', file: 'Psalterium/Common/Prayers' });
