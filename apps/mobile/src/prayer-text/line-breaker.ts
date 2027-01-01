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
  let units = 0;
  let count = 0;
  let previous = '';
  for (const character of text) {
    units += (kerning[previous]?.[character] ?? 0) + (advances[character] ?? UNKNOWN_ADVANCE);
    count += 1;
    previous = character;
  }
  return scaleWidth(units, count, style);
}

/** De la somme des chasses, pour mille, à la largeur en corps du paragraphe. */
const scaleWidth = (units: number, count: number, { letterSpacingEm = 0, sizeRatio = 1 }: StyledRun) =>
  (units / 1000 + count * letterSpacingEm) * sizeRatio;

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
 * Règle d'un morceau : la largeur entre deux de ses places. Il se mesure une fois, et pas plus loin qu'on ne le demande : la
 * tête d'un paragraphe n'a que quelques lignes.
 */
function createRunRuler(run: StyledRun, faces: Faces) {
  const { text } = run;
  const { advances, kerning } = faces[run.face];
  /** À chaque place : les chasses d'avant elle, crénage compris, et le nombre de caractères. */
  const units = [0];
  const counts = [0];
  /** Crénage entre le caractère d'avant cette place et le suivant : il ne compte pas au bout d'une ligne. */
  const kerns = [0];
  const measureTo = (place: number) => {
    for (let at = units.length - 1; at < place; ) {
      const character = String.fromCodePoint(text.codePointAt(at) ?? 0);
      const next = at + character.length;
      const kern = kerning[character]?.[text.charAt(next)] ?? 0;
      const width = (units[at] ?? 0) + (advances[character] ?? UNKNOWN_ADVANCE) + kern;
      const count = (counts[at] ?? 0) + 1;
      for (; at < next; at += 1) {
        units.push(width);
        counts.push(count);
        kerns.push(kern);
      }
    }
  };
  return (from: number, to: number): number => {
    if (to <= from) return 0;
    measureTo(to);
    const own = (units[to] ?? 0) - (units[from] ?? 0) - (kerns[to] ?? 0);
    return scaleWidth(own, (counts[to] ?? 0) - (counts[from] ?? 0), run);
  };
}

/** Règle d'un paragraphe : la même largeur que `measureRuns`, entre deux places du texte entier. */
function createRuler(runs: readonly StyledRun[], faces: Faces) {
  let start = 0;
  const rulers = runs.map((run) => {
    const ruler = { start, length: run.text.length, measure: createRunRuler(run, faces) };
    start += run.text.length;
    return ruler;
  });
  return (from: number, to: number): number =>
    rulers.reduce(
      (total, { start: first, length, measure }) =>
        total + measure(Math.max(from - first, 0), Math.min(to - first, length)),
      0,
    );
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
  const measure = createRuler(runs, faces);
  const ends: number[] = [];
  let lineStart = 0;
  let lastFit = 0;
  for (const word of text.matchAll(/([^ ]+) */g)) {
    const width = widths[ends.length];
    if (width === undefined) return ends;
    // Les espaces de fin ne comptent pas.
    const wordEnd = word.index + (word[1]?.length ?? 0);
    if (lastFit > lineStart && measure(lineStart, wordEnd) * size > width) {
      ends.push(lastFit);
      lineStart = lastFit;
    }
    lastFit = word.index + word[0].length;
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
