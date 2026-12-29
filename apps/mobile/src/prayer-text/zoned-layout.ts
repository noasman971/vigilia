/**
 * Paragraphes dont les premières lignes n'ont ni la place ni la largeur des autres : lettrine, alinéa
 * pendant. Chaque ligne de tête est coupée ici, puis dessinée seule ; la queue est coupée par le système.
 */
import { computeDropCapGeometry, type DropCapGeometry, type DropCapMetrics } from './drop-cap-geometry.ts';
import { FACES } from './font-metrics.generated.ts';
import { breakHead, joinRuns, measureRuns, sliceRuns } from './line-breaker.ts';
import { canOpenWithDropCap, styleAfterDropCap, type PrayerRun } from './runs.ts';

/** Ligne de tête : place et largeur en dp, texte. */
export type HeadLine = { readonly x: number; readonly width: number; readonly runs: readonly PrayerRun[] };

export type ZonedLayout = {
  readonly headLines: readonly HeadLine[];
  /** Suite du texte ; vide si tout tient dans les lignes de tête. */
  readonly tail: readonly PrayerRun[];
  readonly tailX: number;
};

/** Paragraphe à lettrine. */
export type DropCapLayout = ZonedLayout & {
  readonly initial: string;
  readonly lines: number;
  readonly geometry: DropCapGeometry;
};

type Zone = { readonly x: number; readonly width: number };

/** Alinéa pendant d'un verset ou d'un vers, en corps du texte. */
const HANGING_INDENT = 1;

/**
 * Remplit les zones de tête.
 * @param fit Part de la largeur à remplir : 1, ou moins si le téléphone dessine plus large que la table.
 */
function fillZones(
  runs: readonly PrayerRun[],
  zones: readonly Zone[],
  tailX: number,
  size: number,
  fit: number,
) {
  const ends = breakHead(
    runs,
    zones.map(({ width }) => width * fit),
    size,
    FACES,
  );
  const headLines = ends.map((end, index): HeadLine => {
    const zone = zones[index] ?? { x: tailX, width: 0 };
    return { ...zone, runs: sliceRuns(runs, ends[index - 1] ?? 0, end) };
  });
  return { headLines, tail: sliceRuns(runs, ends.at(-1) ?? 0, joinRuns(runs).length), tailX };
}

/** Première ligne à la marge, suite en retrait. */
export const layoutHangingIndent = (
  runs: readonly PrayerRun[],
  { size, width }: Pick<DropCapMetrics, 'size' | 'width'>,
  fit = 1,
  indent = HANGING_INDENT,
): ZonedLayout => fillZones(runs, [{ x: 0, width }], indent * size, size, fit);

/**
 * Texte à lettrine. Un premier mot plus large que sa ligne fait essayer une lettrine moins haute.
 * @param writeAfter Suite du texte sans sa première lettre ; par défaut, la fin du premier mot en petites capitales.
 * @returns `null` si aucune lettrine ne convient : le texte se montre alors sans elle.
 */
export function layoutDropCap(
  runs: readonly PrayerRun[],
  lines: number,
  metrics: DropCapMetrics,
  fit = 1,
  writeAfter: (runs: readonly PrayerRun[]) => readonly PrayerRun[] = styleAfterDropCap,
): DropCapLayout | null {
  if (lines < 2 || !canOpenWithDropCap(runs)) return null;
  const initial = joinRuns(runs).charAt(0);
  const geometry = computeDropCapGeometry(initial, lines, metrics);
  if (geometry === null) return null;
  const layout = fillZones(writeAfter(runs), geometry.headLines, 0, metrics.size, fit);
  const isTooWide = layout.headLines.some(
    ({ runs: line, width }) => measureRuns(line, FACES) * metrics.size > width * fit,
  );
  if (isTooWide) return layoutDropCap(runs, lines - 1, metrics, fit, writeAfter);
  return { ...layout, initial, lines, geometry };
}
