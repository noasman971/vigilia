import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { FONT } from '../theme/typography';
import type { DropCapStyle } from './display-blocks';
import { usePrayerMetrics } from './prayer-metrics';
import { selectCapLines, toStyleSize } from './prayer-size';
import { RunText } from './run-text';
import { styleBoldInitial, type PrayerRun } from './runs';
import { useHeadFit } from './use-head-fit';
import { layoutDropCap } from './zoned-layout';
import { ZonedText } from './zoned-text';

type DropCapParagraphProps = { readonly runs: readonly PrayerRun[]; readonly cap: DropCapStyle };

/**
 * Paragraphe à lettrine : la capitale part du haut des lettres de la première ligne et se pose sur la base de
 * la dernière. En très grand texte, elle devient une initiale en gras ; si elle ne tient pas, un texte nu.
 */
export function DropCapParagraph({ runs, cap }: DropCapParagraphProps) {
  const metrics = usePrayerMetrics();
  const { name: themeName, colors } = useAppTheme();
  const { fit, hasGivenUp, checkHeadLine } = useHeadFit();
  if (metrics.scale === 'huge') return <RunText runs={styleBoldInitial(runs, cap.tone)} />;
  const layout = hasGivenUp ? null : layoutDropCap(runs, selectCapLines(cap.lines, metrics), metrics, fit);
  if (layout === null) return <RunText runs={runs} />;
  const { capSize, capLeft, capTop } = layout.geometry;
  const place = { left: capLeft, top: capTop, fontSize: toStyleSize(capSize, metrics) };
  return (
    <View style={{ minHeight: layout.lines * metrics.lineHeight }}>
      <Text
        // Une vue neuve à chaque thème : voir `AppText`.
        key={themeName}
        allowFontScaling={false}
        style={[styles.cap, place, { color: colors[cap.tone] }]}
      >
        {layout.initial}
      </Text>
      <ZonedText layout={layout} onHeadLineLayout={checkHeadLine} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Sans interligne : la place calculée compte depuis la hauteur propre de Cormorant.
  cap: { position: 'absolute', fontFamily: FONT.titleMedium, includeFontPadding: false, overflow: 'visible' },
});
