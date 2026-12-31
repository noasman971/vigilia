/** Alinéa coupé en morceaux à dessiner : chaque phrase se touche, et porte sa couleur. Aucun mot ne change. Pur. */
import type { WrittenReference } from '@vigilia/content-schema';
import { joinRuns, sliceRuns } from '../prayer-text/line-breaker.ts';
import type { TextSpan } from './book-passages.ts';
import type { BookRun } from './book-text-runs.ts';

export type PaintedSpan<Color> = TextSpan & { readonly color: Color };

export type LinePiece<Color> = {
  readonly run: BookRun;
  /** Phrase dont il est ; `null` : un numéro, qui ne se choisit pas. */
  readonly sentence: TextSpan | null;
  readonly color: Color | null;
  /** Référence à la Bible dont il est ; `null` : aucune. */
  readonly link: WrittenReference | null;
};

type Stretch<Color> = Omit<LinePiece<Color>, 'run'> & { readonly start: number; readonly end: number };

/** Le blanc entre deux phrases suit la première : un surlignage de plusieurs phrases n'a pas de trous. */
function findSentence(sentences: readonly TextSpan[], place: number, text: string): TextSpan | null {
  const sentence = sentences.findLast(({ start }) => start <= place) ?? null;
  if (sentence === null || place < sentence.end) return sentence;
  return /^\s*$/u.test(text.slice(sentence.end, place + 1)) ? sentence : null;
}

/**
 * @param painted Passages surlignés de cet alinéa, le plus récent d'abord.
 * @param links Références à la Bible écrites dans cet alinéa : elles prennent l'encre des références de la messe.
 */
export function buildLinePieces<Color>(
  runs: readonly BookRun[],
  sentences: readonly TextSpan[],
  painted: readonly PaintedSpan<Color>[],
  links: readonly WrittenReference[] = [],
): readonly LinePiece<Color>[] {
  const text = joinRuns(runs);
  const linked = links.map(([, start, end]) => ({ start, end }));
  const edges = [...sentences, ...painted, ...linked].flatMap(({ start, end }) => [start, end]);
  const cuts = [...new Set([0, ...edges, text.length])]
    .filter((place) => place <= text.length)
    .sort((one, other) => one - other);
  const stretches = cuts.slice(0, -1).reduce<readonly Stretch<Color>[]>((known, start, index) => {
    const end = cuts[index + 1] ?? text.length;
    const sentence = findSentence(sentences, start, text);
    const isGap = /^\s*$/u.test(text.slice(start, end));
    const color = painted.find((span) => span.start <= start && span.end > start)?.color ?? null;
    const link = links.find(([, from, to]) => from <= start && to > start) ?? null;
    const shown = isGap ? (known.at(-1)?.color ?? null) : color;
    return [...known, { start, end, sentence, color: shown, link }];
  }, []);
  return stretches.flatMap(({ start, end, sentence, color, link }) =>
    sliceRuns(runs, start, end).map((run) => ({
      run: link === null ? run : { ...run, tone: 'rubric' as const },
      ...{ sentence, color, link },
    })),
  );
}

/** Ligne de l'écran où commence cette place, d'après le nombre de caractères de chaque ligne. */
export function findScreenLine(place: number, lineLengths: readonly number[]): number {
  let end = 0;
  const line = lineLengths.findIndex((length) => (end += length) > place);
  return line === -1 ? Math.max(0, lineLengths.length - 1) : line;
}
