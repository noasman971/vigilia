import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { describeRead } from '../theme/read-mark';
import { useAppTheme } from '../theme/app-theme';
import type { ThemeColors } from '../theme/tokens';
import { FONT, type FontFamily } from '../theme/typography';
import type { FaceName } from './font-metrics.generated';
import { usePrayerMetrics } from './prayer-metrics';
import { toStyleSize, type PrayerMetrics } from './prayer-size';
import { hasSameStyle, RUN_STYLES, type PrayerRun, type RunStyle } from './runs';

/** Fichier de police de chaque morceau, celui que `font-metrics.generated.ts` a mesuré. */
const FAMILIES: Readonly<Record<FaceName, FontFamily>> = {
  regular: FONT.text,
  italic: FONT.textItalic,
  medium: FONT.textMedium,
  semiBold: FONT.textSemiBold,
  smallCaps: FONT.text,
  signs: FONT.signs,
};

/** Style d'un morceau. Jamais d'interligne : sur Android, il s'imposerait à tout le paragraphe. */
export function createRunStyle(run: RunStyle, metrics: PrayerMetrics, colors: ThemeColors): TextStyle {
  const size = metrics.size * (run.sizeRatio ?? 1);
  return {
    color: colors[run.tone],
    ...(run.isRead === true && describeRead(colors, run.tone)),
    fontFamily: FAMILIES[run.face],
    fontSize: toStyleSize(size, metrics),
    letterSpacing: size * (run.letterSpacingEm ?? 0),
    // Un `fontVariant` imbriqué remplace celui du parent : les chiffres se redisent.
    fontVariant: run.face === 'smallCaps' ? ['small-caps', 'oldstyle-nums'] : ['oldstyle-nums'],
  };
}

type RunTextProps = Pick<TextProps, 'onTextLayout' | 'textBreakStrategy'> & {
  readonly runs: readonly PrayerRun[];
  /** Style du paragraphe ; un morceau de même style s'y fond. */
  readonly base?: RunStyle;
  /** Interligne en part du corps du paragraphe ; sans lui, celui du texte prié. */
  readonly leading?: number;
  readonly style?: TextStyle;
};

/** Texte prié, avec les réglages dont dépend le calcul des lignes : ni césure, ni agrandissement du système. */
export function RunText({ runs, base = RUN_STYLES.text, leading, style, ...rest }: RunTextProps) {
  const metrics = usePrayerMetrics();
  const { colors } = useAppTheme();
  const lineHeight =
    leading === undefined ? metrics.lineHeight : metrics.size * (base.sizeRatio ?? 1) * leading;
  return (
    <Text
      textBreakStrategy="simple"
      {...rest}
      allowFontScaling={false}
      android_hyphenationFrequency="none"
      style={[
        styles.text,
        createRunStyle(base, metrics, colors),
        { lineHeight: toStyleSize(lineHeight, metrics) },
        style,
      ]}
    >
      {runs.map((run, index) =>
        hasSameStyle(run, base) ? (
          run.text
        ) : (
          <Text key={index} allowFontScaling={false} style={createRunStyle(run, metrics, colors)}>
            {run.text}
          </Text>
        ),
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  // React Native coupe un texte à sa boîte : les accents et les hastes dépassent un interligne serré.
  text: { includeFontPadding: false, overflow: 'visible' },
});
