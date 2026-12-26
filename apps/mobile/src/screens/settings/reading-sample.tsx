import { StyleSheet, View } from 'react-native';
import { useContentState } from '../../content/content-context';
import { buildPrayerBlocks } from '../../devotions/prayer-blocks';
import { getPrayer } from '../../devotions/prayer-catalogue';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';

const MARGIN = SPACE[10];

/** Le Gloria Patri de la base, à la taille et à l'interligne choisis. */
export function ReadingSample() {
  const { shape } = useAppTheme();
  const { settings } = useSettings();
  const { state } = useContentState();
  if (state.status !== 'ready') return null;
  const blocks = buildPrayerBlocks(getPrayer('gloria-patri'), state.content.texts, settings);
  return (
    <PrayerMetricsProvider columnWidth={shape.width - 2 * MARGIN} marginIn={MARGIN}>
      <View style={styles.sample}>
        {blocks.map((block) => (
          <PrayerBlockView key={block.id} block={block} />
        ))}
      </View>
    </PrayerMetricsProvider>
  );
}

const styles = StyleSheet.create({ sample: { paddingHorizontal: MARGIN, paddingTop: SPACE[4] } });
