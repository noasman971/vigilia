import { StyleSheet, View } from 'react-native';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import { PrayerMetricsProvider, usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { RunText } from '../../prayer-text/run-text';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { RingView } from './ring-view';
import { describeRing } from './rosary-ring';
import type { RosaryLayout } from './rosary-layout';
import type { StepPassage } from './rosary-text';
import type { RosaryStepWords } from './rosary-words';

/** Blancs, en corps du texte prié. */
const SPACE_EM = { prayer: 1.1, translation: 0.55, paragraph: 0.32 } as const;

type StepViewProps = {
  /** Rang du grain allumé. */
  readonly bead: number;
  readonly words: RosaryStepWords;
  /** Prières à dire ; `null` : le texte est masqué. */
  readonly passages: readonly StepPassage[] | null;
  readonly layout: RosaryLayout;
};

/** Vue des grains : le chapelet et son compte, le nom de la prière, son texte. Ce qui se voit ; le reste se dit à part. */
export function StepView({ bead, words, passages, layout }: StepViewProps) {
  const { isLandscape, ringHeight, columnWidth } = layout;
  const { title, following, place, count } = words;
  return (
    <View style={[styles.step, isLandscape && styles.beside]}>
      <RingView drawing={describeRing(bead)} count={count} height={ringHeight} />
      <View style={{ width: columnWidth }}>
        <AppText type="part" language={title.language} style={styles.centered}>
          {title.title}
        </AppText>
        {/* Texte montré, chaque prière porte déjà son nom, ou commence par lui. */}
        {passages === null &&
          following.map((prayer, index) => (
            <AppText key={index} type="ui" language={prayer.language} style={styles.centered}>
              {prayer.title}
            </AppText>
          ))}
        {place !== null && (
          <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.centered}>
            {place}
          </AppText>
        )}
        {passages !== null && (
          <PrayerMetricsProvider columnWidth={columnWidth} marginIn={0}>
            <View style={styles.prayers}>
              {passages.map((passage, index) => (
                <Passage key={passage.key} passage={passage} isFirst={index === 0} />
              ))}
            </View>
          </PrayerMetricsProvider>
        )}
      </View>
    </View>
  );
}

/** Une prière : le latin, puis le français, plus doux, dessous ; ou l'un des deux. */
function Passage({ passage, isFirst }: { readonly passage: StepPassage; readonly isFirst: boolean }) {
  const { size } = usePrayerMetrics();
  const { title, latin, french, frenchStyle } = passage;
  const beforeFrench = latin.length > 0 ? SPACE_EM.translation : 0;
  return (
    <View style={!isFirst && { marginTop: SPACE_EM.prayer * size }}>
      {title !== null && (
        <AppText type="label" language={title.language} style={styles.title}>
          {title.title}
        </AppText>
      )}
      {latin.map((block) => (
        <PrayerBlockView key={block.id} block={block} />
      ))}
      {french.map((runs, index) => (
        <RunText
          key={index}
          runs={runs}
          base={frenchStyle}
          style={{ marginTop: (index === 0 ? beforeFrench : SPACE_EM.paragraph) * size }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  step: { flexGrow: 1, alignItems: 'center', gap: SPACE[3], paddingTop: SPACE[1], paddingBottom: SPACE[7] },
  beside: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: SPACE[5] },
  centered: { textAlign: 'center' },
  title: { paddingBottom: SPACE[1] },
  prayers: { paddingTop: SPACE[4] },
});
