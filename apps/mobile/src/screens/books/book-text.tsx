import { StyleSheet, Text, type TextStyle } from 'react-native';
import type { BookRun } from '../../books/book-text-runs';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { toStyleSize } from '../../prayer-text/prayer-size';
import { createRunStyle, RunText } from '../../prayer-text/run-text';
import { RUN_STYLES } from '../../prayer-text/runs';
import { useAppTheme } from '../../theme/app-theme';
import { describeChosen } from '../bible/verse-line';

type BookTextProps = { readonly runs: readonly BookRun[]; readonly style?: TextStyle };

/** Alinéa d'un livre. Un mot cherché porte le souligné d'un verset choisi. */
export function BookText({ runs, style }: BookTextProps) {
  const metrics = usePrayerMetrics();
  const { colors } = useAppTheme();
  if (runs.every(({ isFound = false }) => !isFound)) return <RunText runs={runs} style={style} />;
  return (
    <Text
      textBreakStrategy="simple"
      allowFontScaling={false}
      android_hyphenationFrequency="none"
      style={[
        styles.text,
        createRunStyle(RUN_STYLES.text, metrics, colors),
        { lineHeight: toStyleSize(metrics.lineHeight, metrics) },
        style,
      ]}
    >
      {runs.map((run, index) => (
        <Text
          key={index}
          allowFontScaling={false}
          style={[createRunStyle(run, metrics, colors), run.isFound === true && describeChosen(colors)]}
        >
          {run.text}
        </Text>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  // React Native coupe un texte à sa boîte : les accents et les hastes dépassent un interligne serré.
  text: { includeFontPadding: false, overflow: 'visible' },
});
