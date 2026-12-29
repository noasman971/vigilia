import type { TextLayoutEvent } from 'react-native';
import { usePrayerMetrics } from './prayer-metrics';
import { RunText } from './run-text';
import type { PrayerRun } from './runs';
import { useHeadFit } from './use-head-fit';
import { layoutHangingIndent, type ZonedLayout } from './zoned-layout';

/** Réserve à droite d'une ligne calculée : un crénage ou un arrondi ne la fait pas passer à la ligne. */
const LINE_SLACK = 8;

type ZonedTextProps = {
  readonly layout: ZonedLayout;
  readonly onHeadLineLayout: (event: TextLayoutEvent) => void;
};

/** Lignes de tête, une par une, puis la queue, que le système coupe. */
export function ZonedText({ layout, onHeadLineLayout }: ZonedTextProps) {
  const { width } = usePrayerMetrics();
  const { headLines, tail, tailX } = layout;
  return (
    <>
      {headLines.map((line, index) => (
        <RunText
          key={index}
          runs={line.runs}
          onTextLayout={onHeadLineLayout}
          style={{ marginLeft: line.x, width: line.width + LINE_SLACK }}
        />
      ))}
      {tail.length > 0 && <RunText runs={tail} style={{ marginLeft: tailX, width: width - tailX }} />}
    </>
  );
}

/** Alinéa pendant d'un verset de psaume ou d'un vers : la suite de la ligne rentre. */
export function HangingText({
  runs,
  indent,
}: {
  readonly runs: readonly PrayerRun[];
  /** Retrait de la suite, en corps du texte ; sans lui, celui d'un vers. */
  readonly indent?: number;
}) {
  const metrics = usePrayerMetrics();
  const { fit, hasGivenUp, checkHeadLine } = useHeadFit();
  if (hasGivenUp) return <RunText runs={runs} />;
  return (
    <ZonedText layout={layoutHangingIndent(runs, metrics, fit, indent)} onHeadLineLayout={checkHeadLine} />
  );
}
