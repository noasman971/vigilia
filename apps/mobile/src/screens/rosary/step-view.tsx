import { StyleSheet, View } from 'react-native';
import type { RosaryStep } from '../../devotions/rosary-steps';
import type { DisplayBlock } from '../../prayer-text/display-blocks';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { RingView } from './ring-view';
import type { RosaryLayout } from './rosary-layout';
import type { RosaryStepWords } from './rosary-words';

type StepViewProps = {
  readonly step: RosaryStep;
  readonly words: RosaryStepWords;
  /** Prière à dire ; `null` : le texte est masqué. */
  readonly blocks: readonly DisplayBlock[] | null;
  readonly layout: RosaryLayout;
};

/** Vue des grains : le chapelet et son compte, le nom de la prière, son texte. Ce qui se voit ; le reste se dit à part. */
export function StepView({ step, words, blocks, layout }: StepViewProps) {
  const { isLandscape, ringHeight, columnWidth } = layout;
  return (
    <View style={[styles.step, isLandscape && styles.beside]}>
      <RingView step={step} count={words.count} height={ringHeight} />
      <View style={{ width: columnWidth }}>
        <AppText type="part" language="la" style={styles.centered}>
          {words.prayer}
        </AppText>
        {words.mystery !== null && (
          <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.centered}>
            {words.mystery}
          </AppText>
        )}
        {blocks !== null && (
          <PrayerMetricsProvider columnWidth={columnWidth} marginIn={0}>
            <View style={styles.prayer}>
              {blocks.map((block) => (
                <PrayerBlockView key={block.id} block={block} />
              ))}
            </View>
          </PrayerMetricsProvider>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  step: { flexGrow: 1, alignItems: 'center', gap: SPACE[3], paddingTop: SPACE[1], paddingBottom: SPACE[7] },
  beside: { flexDirection: 'row', justifyContent: 'center', gap: SPACE[5] },
  centered: { textAlign: 'center' },
  prayer: { paddingTop: SPACE[4] },
});
