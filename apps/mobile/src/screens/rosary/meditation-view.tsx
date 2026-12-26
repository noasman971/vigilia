import { StyleSheet, View } from 'react-native';
import { PrayerMetricsProvider, usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { RunText } from '../../prayer-text/run-text';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { FRENCH_STYLES, MEDITATION_TITLE, type FrenchParagraph, type Meditation } from './rosary-text';

/** Blanc entre deux alinéas, en corps du texte (maquette, `.medi p + p`). */
const PARAGRAPH_EM = 0.6;

type MeditationViewProps = { readonly meditation: Meditation; readonly width: number };

/** Le passage de l'Écriture, en italique le long d'un filet rouge, puis la méditation. À la taille du texte prié. */
export function MeditationView({ meditation, width }: MeditationViewProps) {
  const { colors } = useAppTheme();
  const { passage, reference, paragraphs } = meditation;
  return (
    <PrayerMetricsProvider columnWidth={width} marginIn={0}>
      <View style={[styles.meditation, { width }]}>
        <View style={[styles.passage, { borderColor: colors.rubric }]}>
          <Paragraphs paragraphs={passage} style={FRENCH_STYLES.scripture} />
          <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.reference}>
            {reference}
          </AppText>
        </View>
        <AppText type="block" style={styles.title}>
          {MEDITATION_TITLE}
        </AppText>
        <Paragraphs paragraphs={paragraphs} style={FRENCH_STYLES.alone} />
      </View>
    </PrayerMetricsProvider>
  );
}

type ParagraphsProps = {
  readonly paragraphs: readonly FrenchParagraph[];
  readonly style: (typeof FRENCH_STYLES)[keyof typeof FRENCH_STYLES];
};

function Paragraphs({ paragraphs, style }: ParagraphsProps) {
  const { size } = usePrayerMetrics();
  return paragraphs.map((runs, index) => (
    <RunText
      key={index}
      runs={runs}
      base={style}
      style={index > 0 ? { marginTop: PARAGRAPH_EM * size } : {}}
    />
  ));
}

const styles = StyleSheet.create({
  meditation: { alignSelf: 'center', paddingTop: SPACE[4] },
  passage: { borderLeftWidth: STROKE.medium, paddingLeft: SPACE[4], paddingBottom: 2 },
  reference: { marginTop: SPACE[1] },
  title: { paddingTop: SPACE[5], paddingBottom: SPACE[2] },
});
