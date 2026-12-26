/**
 * Textes d'un pas du chapelet, prêts à dessiner : le latin de la base de contenu, le français de la bibliothèque. Pur.
 * Aucun mot n'est changé ; une prière qui n'existe qu'en français se montre en français.
 */
import type { TextLookup } from '@vigilia/content-reader';
import { parseMarkup, type Block } from '@vigilia/text-markup';
import { getPrayer, type PrayerId } from '../../devotions/prayer-catalogue.ts';
import { readPrayer } from '../../devotions/read-prayer.ts';
import { hasLatinText, type LatinRosaryPrayer, type RosaryPrayer } from '../../devotions/rosary-forms.ts';
import type { MysterySeries, PrayerStep } from '../../devotions/rosary-steps.ts';
import { readTextAt, type TextAddress } from '../../devotions/text-address.ts';
import type { DevotionRun, MysteryText } from '../../library/library-types.ts';
import {
  buildDisplayBlocks,
  type DisplayBlock,
  type DisplaySettings,
} from '../../prayer-text/display-blocks.ts';
import { joinRuns } from '../../prayer-text/line-breaker.ts';
import { createLeadingSign, type PrayerRun, type RunStyle } from '../../prayer-text/runs.ts';
import { protectFrenchSpacing } from '../../ui/french-spacing.ts';
import { nameRosaryPrayer, type PrayerTitle, type RosaryVoice } from './rosary-words.ts';

/** Signe de la croix en latin : l'ouverture de la messe, la seule ligne de la base qui le donne seul. */
const SIGN_OF_THE_CROSS: TextAddress = {
  domain: 'missa',
  file: 'Ordo/Ordo',
  section: '__preamble',
  excerpt: { firstLine: 5, lineCount: 1 },
};

/**
 * Sans lettrine ni signe en marge : la lettrine attirerait l'œil soixante fois, et les grains sont dans la marge.
 * Le texte, lui, ne change pas.
 */
function settleBlock(block: DisplayBlock): DisplayBlock {
  if (block.kind !== 'dropCap' && block.kind !== 'signed') return block;
  const { id, partId, isPartTitle, spaceBefore, spoken } = block;
  const runs = block.kind === 'signed' ? [createLeadingSign(block.sign), ...block.runs] : block.runs;
  return { id, partId, isPartTitle, spaceBefore, spoken, kind: 'text', runs };
}

/** Blocs d'une prière du catalogue. Un texte absent de la base devient un bloc qui le dit. */
export const buildStepBlocks = (
  prayer: PrayerId,
  texts: TextLookup,
  settings: DisplaySettings,
): readonly DisplayBlock[] =>
  readPrayer(getPrayer(prayer), texts)
    .flatMap((part) => buildDisplayBlocks(part, settings))
    .map(settleBlock);

/** À la place d'un texte que la base n'a pas, comme dans `read-prayer.ts`. */
const MISSING_BLOCK: Block = { kind: 'missing', pieces: [], line: 1, lineCount: 1 };

function buildLatinBlocks(
  prayer: LatinRosaryPrayer,
  texts: TextLookup,
  settings: DisplaySettings,
): readonly DisplayBlock[] {
  if (prayer !== 'sign-of-the-cross') return buildStepBlocks(prayer, texts, settings);
  const source = readTextAt(texts, SIGN_OF_THE_CROSS);
  const { domain, section } = SIGN_OF_THE_CROSS;
  const blocks =
    source === null ? [MISSING_BLOCK] : parseMarkup(source, { domain, section, parentheses: 'rubric' });
  const passages = [{ blocks, isProper: true }];
  return buildDisplayBlocks({ id: prayer, heading: null, isCanon: false, passages }, settings).map(
    settleBlock,
  );
}

/** Alinéa français, prêt à dessiner. */
export type FrenchParagraph = readonly PrayerRun[];

/** Styles des alinéas français ; sous le latin, plus doux et un peu plus petit (maquette, `.fr2`). */
export const FRENCH_STYLES = {
  alone: { face: 'regular', tone: 'ink' },
  underLatin: { face: 'regular', tone: 'inkSoft', sizeRatio: 0.93 },
  scripture: { face: 'italic', tone: 'ink' },
} as const satisfies Readonly<Record<string, RunStyle>>;

const CROSS_SIGN = '✠';
/** ✠ manque à la police du texte. */
const CROSS_STYLE: RunStyle = { face: 'signs', tone: 'rubric', sizeRatio: 0.84 };

const buildParagraph = (runs: readonly DevotionRun[], style: RunStyle): FrenchParagraph =>
  runs.flatMap(({ text, strong }) =>
    protectFrenchSpacing(text)
      .split(/(✠)/u)
      .filter((part) => part !== '')
      .map((part): PrayerRun => {
        if (part === CROSS_SIGN) return { ...CROSS_STYLE, text: part };
        return { ...style, ...(strong && { face: 'semiBold' as const }), text: part };
      }),
  );

const buildPlainParagraph = (text: string, style: RunStyle): FrenchParagraph =>
  buildParagraph([{ text, strong: false }], style);

/** Une prière d'un pas : en latin, en français, ou le latin puis le français. */
export type StepPassage = {
  readonly key: string;
  /** Nom écrit au-dessus ; `null` : la page l'a déjà dit, ou le texte commence par lui. */
  readonly title: PrayerTitle | null;
  readonly latin: readonly DisplayBlock[];
  readonly french: readonly FrenchParagraph[];
  readonly frenchStyle: RunStyle;
  /** Texte entier, pour le lecteur d'écran. */
  readonly spoken: string;
};

/** Ce qu'il faut pour écrire un pas. */
export type StepSources = {
  /** Textes latins de la base de contenu. */
  readonly texts: TextLookup;
  readonly settings: DisplaySettings;
  readonly voice: RosaryVoice;
  readonly series: MysterySeries;
};

/** Mystère et sa méditation, ou `null` sans bibliothèque. */
export const findMysteryText = (
  { voice, series }: Pick<StepSources, 'voice' | 'series'>,
  decade: number,
): MysteryText | null => voice.rosary?.mysteries[series][decade - 1] ?? null;

function findFrench(
  prayer: RosaryPrayer,
  step: PrayerStep,
  sources: StepSources,
): readonly (readonly DevotionRun[])[] {
  if (prayer !== 'grace') return sources.voice.rosary?.prayers[prayer].paragraphs ?? [];
  const grace = step.decade === null ? undefined : findMysteryText(sources, step.decade)?.grace;
  return grace === undefined ? [] : [[{ text: grace, strong: false }]];
}

/** Lettres seules, sans accents ni casse, pour comparer un nom au début d'un texte. */
const readLetters = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[^a-z]/giu, '')
    .toLowerCase();

function buildPassage(
  prayer: RosaryPrayer,
  index: number,
  step: PrayerStep,
  sources: StepSources,
): StepPassage {
  const { texts, settings, voice } = sources;
  const wantsLatin = voice.language !== 'french' || voice.rosary === null;
  const latin = wantsLatin && hasLatinText(prayer) ? buildLatinBlocks(prayer, texts, settings) : [];
  const hidesFrench = voice.language === 'latin' && latin.length > 0;
  const frenchStyle = latin.length > 0 ? FRENCH_STYLES.underLatin : FRENCH_STYLES.alone;
  const french = hidesFrench
    ? []
    : findFrench(prayer, step, sources).map((runs) => buildParagraph(runs, frenchStyle));
  const spoken = [...latin.map((block) => block.spoken), ...french.map(joinRuns)].join(' ');
  const title = nameRosaryPrayer(prayer, voice);
  const isTitleKnown = index === 0 || readLetters(spoken).startsWith(readLetters(title.title));
  return {
    key: `${index}-${prayer}`,
    title: isTitleKnown ? null : title,
    latin,
    french,
    frenchStyle,
    spoken,
  };
}

/** Prières d'un pas, dans l'ordre. */
export const buildStepPassages = (step: PrayerStep, sources: StepSources): readonly StepPassage[] =>
  step.prayers.map((prayer, index) => buildPassage(prayer, index, step, sources));

/** Titre au-dessus de la méditation, comme dans le document. */
export const MEDITATION_TITLE = 'Méditation';

/** Méditation d'un mystère : le passage de l'Écriture, puis l'offrande et le texte. */
export type Meditation = {
  readonly passage: readonly FrenchParagraph[];
  readonly reference: string;
  readonly paragraphs: readonly FrenchParagraph[];
  readonly spoken: string;
};

export function buildMeditation(mystery: MysteryText): Meditation {
  const { passage, reference, offering, meditation } = mystery;
  const paragraphs = [offering, ...meditation].filter((text) => text !== '');
  return {
    passage: passage.map((text) => buildPlainParagraph(text, FRENCH_STYLES.scripture)),
    reference,
    paragraphs: paragraphs.map((text) => buildPlainParagraph(text, FRENCH_STYLES.alone)),
    spoken: [...passage, reference, MEDITATION_TITLE, ...paragraphs].join(' '),
  };
}
