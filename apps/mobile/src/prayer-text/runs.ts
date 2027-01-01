/**
 * Des pièces d'un bloc aux morceaux à dessiner : chaque signe va à la police qui l'a, chaque morceau porte son
 * style. Aucun mot n'est changé. À l'affichage seulement : espaces insécables, espace entre une rubrique et le mot
 * qu'elle toucherait, virgule double que laisse une rubrique masquée.
 */
import { readPieceText, type Piece, type PrayerNames } from '@vigilia/text-markup';
import { CAPITAL_BOXES, FACES } from './font-metrics.generated.ts';
import { joinRuns, sliceRuns, type StyledRun } from './line-breaker.ts';

/** Encre d'un morceau. `dropCap` suit la rubrique, sauf dans le thème « Église ». */
export type RunTone = 'ink' | 'inkSoft' | 'rubric' | 'dropCap';

/** Morceau de texte prêt à dessiner. */
export interface PrayerRun extends StyledRun {
  readonly tone: RunTone;
  /** Vrai : la phrase que la voix lit. */
  readonly isRead?: boolean;
}

/** Style d'un morceau, sans son texte. */
export type RunStyle = Omit<PrayerRun, 'text'>;

/** Styles du texte prié ; les corps sont en part de celui du texte. */
export const RUN_STYLES = {
  text: { face: 'regular', tone: 'ink' },
  /** Ligne centrée au-dessus d'un texte : mémoire, titre de la préface. */
  caption: { face: 'italic', tone: 'inkSoft' },
  rubric: { face: 'italic', tone: 'rubric', sizeRatio: 0.88 },
  reference: { face: 'italic', tone: 'rubric', sizeRatio: 0.82 },
  consecration: { face: 'medium', tone: 'ink', sizeRatio: 1.16, letterSpacingEm: 0.045 },
  /** La même en très grand texte : le mot le plus long y tient sur une ligne. */
  consecrationHuge: { face: 'medium', tone: 'ink', sizeRatio: 0.9, letterSpacingEm: 0.01 },
  hangingSign: { face: 'regular', tone: 'rubric', sizeRatio: 1.3 },
  roleSign: { face: 'italic', tone: 'rubric' },
  antiphonSign: { face: 'italic', tone: 'rubric', sizeRatio: 0.84 },
  smallCaps: { face: 'smallCaps', tone: 'ink', letterSpacingEm: 0.03 },
} as const satisfies Readonly<Record<string, RunStyle>>;

const CROSS: RunStyle = { face: 'signs', tone: 'rubric', sizeRatio: 0.84 };
const SIGN: RunStyle = { face: 'regular', tone: 'rubric' };
const ASTERISK: RunStyle = { face: 'semiBold', tone: 'rubric' };
const VERSE_NUMBER: RunStyle = { face: 'regular', tone: 'rubric', sizeRatio: 0.74 };

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** Astérisque de la médiante et flexe : jamais seuls en début de ligne. */
const PAUSE_SIGNS: ReadonlySet<string> = new Set(['*', '†', '‡']);

function selectStyle(piece: Piece, base: RunStyle): RunStyle {
  switch (piece.kind) {
    case 'rubric':
    case 'alternative':
    case 'speaker':
      return RUN_STYLES.rubric;
    case 'cross':
      return CROSS;
    case 'sign':
    case 'flexa':
    case 'mediant':
    case 'resumption':
      return SIGN;
    case 'asterisk':
      return ASTERISK;
    case 'verseNumber':
      return VERSE_NUMBER;
    case 'name':
      return { ...base, face: 'medium' };
    case 'muteVowel':
      return { ...base, face: 'italic' };
    default:
      return base;
  }
}

/** Texte d'une pièce ; un signe, ou un numéro, au milieu d'une ligne reste avec le mot qu'il annonce. */
function readRunText(piece: Piece, names: PrayerNames): string {
  if (piece.kind === 'sign') return `${piece.sign === 'versicle' ? '℣' : '℟'}${NO_BREAK_SPACE}`;
  if (piece.kind === 'speaker') return `${piece.raw.trim()}${NO_BREAK_SPACE}`;
  if (piece.kind === 'verseNumber') return `${readPieceText(piece, names)}${NO_BREAK_SPACE}`;
  return readPieceText(piece, names);
}

/** « dícere:(Extendit manus.) » : sans ses parenthèses, la rubrique toucherait le mot voisin. */
const isTouching = (left: string, right: string) =>
  /[\p{L}\p{M}.,:;!?]$/u.test(left) && /^\p{L}/u.test(right);

/** Morceaux d'un bloc, une espace entre une rubrique et le texte qu'elle touche. */
function listSpacedRuns(pieces: readonly Piece[], names: PrayerNames, base: RunStyle): PrayerRun[] {
  const shown = pieces
    .map((piece) => ({ piece, text: readRunText(piece, names) }))
    .filter(({ text }) => text !== '');
  return shown.map(({ piece, text }, index) => {
    const previous = shown[index - 1];
    const meetsRubric =
      previous !== undefined && (previous.piece.kind === 'rubric') !== (piece.kind === 'rubric');
    const isGlued = meetsRubric && isTouching(previous.text, text);
    return { ...selectStyle(piece, base), text: isGlued ? ` ${text}` : text };
  });
}

/** Blancs à réunir en une espace. Une espace seule, entre deux mots, ne se touche pas. */
const UNEVEN_SPACE = /[ \t\n]{2,}|[\t\n]/g;

/** Texte sans son espace de fin. */
const dropLastSpace = (text: string): string => (text.endsWith(' ') ? text.slice(0, -1) : text);

/**
 * Une pièce ôtée laisse deux espaces de suite, ou deux virgules (« tui, (rubrique), Dómini ») : une seule reste.
 * Les espaces de bord ne se dessinent pas.
 */
function tidySpaces(runs: readonly PrayerRun[]): PrayerRun[] {
  const tidy: PrayerRun[] = [];
  let endsWithSpace = true;
  for (const run of runs) {
    const spaced = run.text.replace(UNEVEN_SPACE, ' ');
    const isCommaDoubled: boolean = tidy.at(-1)?.text.endsWith(', ') ?? false;
    const single = isCommaDoubled ? spaced.replace(/^,(?= )/, '') : spaced;
    const text: string = endsWithSpace ? single.replace(/^ /, '') : single;
    if (text === '') continue;
    tidy.push({ ...run, text });
    endsWithSpace = text.endsWith(' ');
  }
  const last = tidy.pop();
  const lastText = dropLastSpace(last?.text ?? '');
  return last === undefined || lastText === '' ? tidy : [...tidy, { ...last, text: lastText }];
}

/** Un signe de pause reste avec le mot qui le précède. */
const bindPauses = (runs: readonly PrayerRun[]): PrayerRun[] =>
  runs.map((run, index) =>
    PAUSE_SIGNS.has(runs[index + 1]?.text ?? '')
      ? { ...run, text: run.text.endsWith(' ') ? dropLastSpace(run.text) + NO_BREAK_SPACE : run.text }
      : run,
  );

/**
 * Morceaux d'un bloc.
 * @param pieces Pièces à montrer : celles que les réglages masquent sont déjà ôtées.
 * @param names Noms du pape et de l'évêque ; sans eux, « N. ».
 * @param base Style du texte sans marque.
 */
export const buildRuns = (
  pieces: readonly Piece[],
  names: PrayerNames = {},
  base: RunStyle = RUN_STYLES.text,
): PrayerRun[] => bindPauses(tidySpaces(listSpacedRuns(pieces, names, base)));

/** ℣ et ℟, dessinés en romain ; les autres signes sont des lettres, en italique. */
const isDialogueSign = (sign: string): boolean => sign === '℣' || sign === '℟';

/** Style d'un signe pendu dans la marge. */
export function selectHangingSignStyle(sign: string): RunStyle {
  if (isDialogueSign(sign)) return RUN_STYLES.hangingSign;
  return sign === 'Ant.' ? RUN_STYLES.antiphonSign : RUN_STYLES.roleSign;
}

/** Deux espaces : le blanc de la maquette, sans coupure. */
const SIGN_SPACE = NO_BREAK_SPACE + NO_BREAK_SPACE;

/** Signe en tête du texte, quand la marge ne peut pas le porter. Au corps du texte : la ligne ne bouge pas. */
export const createLeadingSign = (sign: string): PrayerRun => ({
  ...(isDialogueSign(sign) ? SIGN : RUN_STYLES.roleSign),
  text: `${sign}${SIGN_SPACE}`,
});

/**
 * Vrai si le texte s'ouvre par une capitale que la police des lettrines sait dessiner. Faux devant une
 * rubrique, une croix, une voix de la Passion, une lettre dont l'accent est un caractère à part.
 */
export function canOpenWithDropCap([first]: readonly PrayerRun[]): boolean {
  if (first === undefined || first.face !== 'regular' || first.tone !== 'ink') return false;
  return first.text.charAt(0) in CAPITAL_BOXES && !/^.\p{M}/u.test(first.text);
}

/** Vrai si la police a toutes ces petites capitales : elle n'a ni « ǽ », ni l'accent posé sur « œ ». */
const hasSmallCaps = (word: string): boolean =>
  !/\p{M}/u.test(word) && [...word].every((letter) => letter in FACES.smallCaps.advances);

/**
 * Suite d'un texte à lettrine, sans sa capitale. La fin du premier mot passe en petites capitales, par le
 * style seul. L'espace d'un « O lux » tombe : la lettrine a déjà son blanc à droite.
 */
export function styleAfterDropCap(runs: readonly PrayerRun[]): PrayerRun[] {
  const [first, ...others] = sliceRuns(runs, 1, joinRuns(runs).length);
  if (first === undefined) return [];
  const word = /^[\p{L}\p{M}]*/u.exec(first.text)?.[0] ?? '';
  if (word === '' || !hasSmallCaps(word))
    return [{ ...first, text: first.text.replace(/^ /, '') }, ...others];
  const suite = { ...first, text: first.text.slice(word.length) };
  const opening: PrayerRun = { ...RUN_STYLES.smallCaps, text: word, isRead: first.isRead };
  return [opening, ...(suite.text === '' ? [] : [suite]), ...others];
}

/** Très grand texte : pas de lettrine, la première lettre en gras et dans sa couleur. */
export const styleBoldInitial = (runs: readonly PrayerRun[], tone: RunTone): PrayerRun[] => [
  ...sliceRuns(runs, 0, 1).map((run) => ({ ...run, face: 'semiBold' as const, tone })),
  ...sliceRuns(runs, 1, joinRuns(runs).length),
];

/** Vrai si deux morceaux se dessinent de la même façon. */
export const hasSameStyle = (one: RunStyle, other: RunStyle): boolean =>
  one.face === other.face &&
  one.tone === other.tone &&
  one.isRead === other.isRead &&
  one.sizeRatio === other.sizeRatio &&
  one.letterSpacingEm === other.letterSpacingEm;
