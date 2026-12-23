/**
 * Coupe les premières lignes d'un paragraphe avant de l'afficher, avec les chasses et le crénage des polices.
 *
 * Une lettrine demande n lignes étroites, puis des lignes pleines : React Native ne sait pas faire couler un
 * texte autour d'une lettre. Mesurer à l'écran (`onTextLayout`) montrerait d'abord le texte non coupé.
 * La queue du paragraphe, elle, est coupée par le système.
 */
import type { FaceName } from './font-metrics.generated.ts';

/** Chasses et crénage d'une police, pour mille du corps. */
export interface FaceMetrics {
  readonly advances: Readonly<Record<string, number>>;
  /** Premier caractère, puis second. */
  readonly kerning: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

/** Polices mesurées. */
export type Faces = Readonly<Record<FaceName, FaceMetrics>>;

/** Morceau de texte d'un seul style. */
export interface StyledRun {
  readonly text: string;
  readonly face: FaceName;
  /** Corps du morceau, en part de celui du paragraphe. */
  readonly sizeRatio?: number;
  readonly letterSpacingEm?: number;
}

/** Chasse d'un caractère hors de la table : la réserve de 8 dp de chaque ligne rattrape l'erreur. */
const UNKNOWN_ADVANCE = 500;

/** Largeur d'un texte dans le style d'un morceau, en corps du paragraphe. */
export function measureText(text: string, style: StyledRun, faces: Faces): number {
  const { advances, kerning } = faces[style.face];
  const characters = [...text];
  const units = characters.reduce((total, character, index) => {
    const kern = kerning[character]?.[characters[index + 1] ?? ''] ?? 0;
    return total + (advances[character] ?? UNKNOWN_ADVANCE) + kern;
  }, 0);
  return (units / 1000 + characters.length * (style.letterSpacingEm ?? 0)) * (style.sizeRatio ?? 1);
}

/** Largeur d'une suite de morceaux, en corps du paragraphe ; les espaces de fin ne comptent pas. */
export function measureRuns(runs: readonly StyledRun[], faces: Faces): number {
  const visibleLength = joinRuns(runs).replace(/ +$/, '').length;
  return sliceRuns(runs, 0, visibleLength).reduce(
    (total, run) => total + measureText(run.text, run, faces),
    0,
  );
}

/** Texte entier d'une suite de morceaux. */
export function joinRuns(runs: readonly StyledRun[]): string {
  return runs.map((run) => run.text).join('');
}

/**
 * Fins des premières lignes, une par largeur au plus : index UTF-16, espace finale comprise. La dernière
 * fin est celle du texte s'il tient dans moins de lignes. Un mot plus large que sa ligne y reste seul.
 * Ne coupe qu'à U+0020 : une espace insécable tient les deux mots ensemble.
 */
export function breakHead(
  runs: readonly StyledRun[],
  widths: readonly number[],
  size: number,
  faces: Faces,
): number[] {
  const text = joinRuns(runs);
  const ends: number[] = [];
  let lineStart = 0;
  let lastFit = 0;
  for (const word of text.matchAll(/[^ ]+ */g)) {
    const next = word.index + word[0].length;
    const width = widths[ends.length];
    if (width === undefined) return ends;
    if (lastFit > lineStart && measureRuns(sliceRuns(runs, lineStart, next), faces) * size > width) {
      ends.push(lastFit);
      lineStart = lastFit;
    }
    lastFit = next;
  }
  if (ends.length < widths.length && lineStart < text.length) ends.push(text.length);
  return ends;
}

/** Morceaux compris entre deux index du texte entier, sans perdre un caractère ni un style. */
export function sliceRuns<Run extends StyledRun>(runs: readonly Run[], from: number, to: number): Run[] {
  const slices: Run[] = [];
  let start = 0;
  for (const run of runs) {
    const text = run.text.slice(Math.max(from - start, 0), Math.max(to - start, 0));
    if (text !== '') slices.push({ ...run, text });
    start += run.text.length;
  }
  return slices;
}
