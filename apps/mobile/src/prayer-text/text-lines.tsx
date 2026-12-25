/** Blocs d'un seul paragraphe : rubrique, référence, titre de mémoire, consécration, titre de section. */
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { FONT } from '../theme/typography';
import { AppText } from '../ui/app-text';
import { NatureWord } from './nature-word';
import { usePrayerMetrics } from './prayer-metrics';
import { toStyleSize } from './prayer-size';
import { RunText } from './run-text';
import { hasSameStyle, RUN_STYLES, type PrayerRun } from './runs';
import { selectTitleFamily } from './title-family';

const LEADING = { rubric: 1.36, reference: 1.3, consecration: 1.5, heading: 1.2 } as const;
/** Corps d'un titre de section, en part de celui du texte. */
const HEADING_RATIO = 1.18;

type RunsProps = { readonly runs: readonly PrayerRun[] };

/** Rubrique seule sur sa ligne. */
export function RubricParagraph({ runs }: RunsProps) {
  return <RunText runs={runs} base={RUN_STYLES.rubric} leading={LEADING.rubric} />;
}

type ReferenceLineProps = {
  readonly text: string;
  /** Origine du texte qui suit, écrite à gauche sur la même ligne. */
  readonly nature: 'proper' | 'ordinary' | null;
};

/** Référence biblique, à droite. */
export function ReferenceLine({ text, nature }: ReferenceLineProps) {
  const base = RUN_STYLES.reference;
  const reference = (
    <RunText runs={[{ ...base, text }]} base={base} leading={LEADING.reference} style={styles.reference} />
  );
  if (nature === null) return reference;
  return (
    <View style={styles.row}>
      <NatureWord nature={nature} />
      {reference}
    </View>
  );
}

/** Ligne centrée au-dessus d'un texte : mémoire, titre de la préface. */
export function CaptionLine({ runs }: RunsProps) {
  return (
    <RunText runs={runs} base={RUN_STYLES.caption} textBreakStrategy="balanced" style={styles.centered} />
  );
}

/** Paroles de la consécration. */
export function ConsecrationText({ runs }: RunsProps) {
  const { scale } = usePrayerMetrics();
  const base = scale === 'huge' ? RUN_STYLES.consecrationHuge : RUN_STYLES.consecration;
  const scaled = runs.map((run) =>
    hasSameStyle(run, RUN_STYLES.consecration) ? { ...base, text: run.text } : run,
  );
  return (
    <RunText
      runs={scaled}
      base={base}
      leading={LEADING.consecration}
      textBreakStrategy="balanced"
      style={styles.centered}
    />
  );
}

type SectionHeadingProps = { readonly text: string; readonly latinTitle?: string | undefined };

/** Titre à l'intérieur d'une partie (« Sequentia », « Psaume 4 »). Le titre latin se lit dessous, comme sous une partie. */
export function SectionHeading({ text, latinTitle }: SectionHeadingProps) {
  const metrics = usePrayerMetrics();
  const { name: themeName, colors } = useAppTheme();
  const size = metrics.size * HEADING_RATIO;
  return (
    <>
      <Text
        // Une vue neuve à chaque thème : voir `AppText`.
        key={themeName}
        allowFontScaling={false}
        textBreakStrategy="balanced"
        style={[
          styles.heading,
          {
            color: colors.ink,
            fontFamily: selectTitleFamily(text),
            fontSize: toStyleSize(size, metrics),
            lineHeight: toStyleSize(size * LEADING.heading, metrics),
          },
        ]}
      >
        {text}
      </Text>
      {latinTitle !== undefined && (
        <AppText type="small" family={FONT.textItalic} tone="inkSoft" language="la" style={styles.centered}>
          {latinTitle}
        </AppText>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  reference: { textAlign: 'right', flexGrow: 1, flexShrink: 1 },
  centered: { textAlign: 'center' },
  heading: { textAlign: 'center', includeFontPadding: false, overflow: 'visible' },
});
