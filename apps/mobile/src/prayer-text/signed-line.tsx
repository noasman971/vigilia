import { StyleSheet, View } from 'react-native';
import { TYPE } from '../theme/typography';
import { measureHangingSignTop } from './drop-cap-geometry';
import { usePrayerMetrics } from './prayer-metrics';
import { RunText } from './run-text';
import { createLeadingSign, RUN_STYLES, selectHangingSignStyle, type PrayerRun, type RunStyle } from './runs';
import { HangingText } from './zoned-text';

/** Un signe plus long (« Benedictio. ») ne tient pas dans la marge : il ouvre la ligne. */
const LONGEST_HANGING_SIGN = 4;
/** Numéro de verset, en part du corps ; jamais sous la plus petite taille de l'app. */
const VERSE_NUMBER_RATIO = 0.74;

/** Retrait de la suite d'une ligne qu'un signe ouvre, en corps du texte. */
export const SIGNED_INDENT_EM = 1.35;

/** Signe rouge pendu dans la marge, sur la base de la première ligne. */
function HangingSign({ text, base }: { readonly text: string; readonly base: RunStyle }) {
  const metrics = usePrayerMetrics();
  const top = measureHangingSignTop(base.sizeRatio ?? 1, metrics);
  return (
    <RunText
      runs={[{ ...base, text }]}
      base={base}
      style={{ ...styles.sign, top, right: metrics.width + metrics.signGap }}
    />
  );
}

type SignedLineProps = {
  /** ℣, ℟, « S. », « M. », « Ant. »… */
  readonly sign: string;
  readonly runs: readonly PrayerRun[];
  /** Vrai pour un vers : la suite d'une ligne trop longue rentre. */
  readonly isHanging?: boolean;
};

/** Ligne dite par quelqu'un : le signe en marge, ou en tête du texte si la marge est trop étroite. */
export function SignedLine({ sign, runs, isHanging = false }: SignedLineProps) {
  const { hasMarginSigns } = usePrayerMetrics();
  const isInMargin = hasMarginSigns && sign.length <= LONGEST_HANGING_SIGN;
  const Line = isHanging ? HangingText : RunText;
  if (!isInMargin)
    return (
      <HangingText
        runs={[createLeadingSign(sign), ...runs]}
        indent={isHanging ? undefined : SIGNED_INDENT_EM}
      />
    );
  return (
    <View>
      <HangingSign text={sign} base={selectHangingSignStyle(sign)} />
      <Line runs={runs} />
    </View>
  );
}

type PsalmVerseProps = { readonly number: string | null; readonly runs: readonly PrayerRun[] };

/** Verset de psaume : numéro en marge, suite de la ligne en retrait. */
export function PsalmVerse({ number, runs }: PsalmVerseProps) {
  const { size, hasMarginSigns } = usePrayerMetrics();
  if (number === null) return <HangingText runs={runs} />;
  const base = {
    ...RUN_STYLES.hangingSign,
    sizeRatio: Math.max(TYPE.small.size / size, VERSE_NUMBER_RATIO),
  };
  if (!hasMarginSigns) return <RunText runs={[{ ...base, text: `${number}\u00a0` }, ...runs]} />;
  return (
    <View>
      <HangingSign text={number} base={base} />
      <HangingText runs={runs} />
    </View>
  );
}

const styles = StyleSheet.create({ sign: { position: 'absolute' } });
