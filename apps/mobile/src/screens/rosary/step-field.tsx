import { StyleSheet, View } from 'react-native';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import type { DisplayBlock } from '../../prayer-text/display-blocks';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import type { RosaryLayout } from './rosary-layout';
import type { RosaryStepWords } from './rosary-words';
import { StepCount, StepTitle } from './step-words';

type StepFieldProps = {
  readonly words: RosaryStepWords;
  /** Prière à dire ; `null` : le texte est masqué. */
  readonly blocks: readonly DisplayBlock[] | null;
  readonly layout: RosaryLayout;
  /** Vrai aux trois premières touches. Sa place reste ensuite : le compte et la prière ne sautent pas. */
  readonly hasHint: boolean;
};

/** Milieu de la page : où l'on en est, la prière, le rang de l'*Ave*. Ce qui se voit ; le reste se dit à part. */
export function StepField({ words, blocks, layout, hasHint }: StepFieldProps) {
  const { arrangement } = layout;
  const title = <StepTitle lines={words.title} arrangement={arrangement} />;
  const count = <StepCount words={words} size={layout.countSize} place="besidePrayer" />;
  const hint = <Hint gap={layout.hintGap} isShown={hasHint} />;
  if (blocks === null) {
    return (
      <>
        {title}
        <View style={styles.middle}>
          <StepCount
            words={words}
            size={layout.hiddenTextCountSize}
            place={arrangement === 'landscape' ? 'aloneInRow' : 'aloneInColumn'}
          />
        </View>
        {hint}
      </>
    );
  }
  const prayer = <StepPrayer blocks={blocks} layout={layout} />;
  if (arrangement === 'landscape') {
    return (
      <>
        <View style={styles.headLine}>
          {title}
          {count}
        </View>
        {prayer}
        {hint}
      </>
    );
  }
  if (arrangement === 'largeText') {
    return (
      <>
        {count}
        {title}
        {prayer}
        {hint}
      </>
    );
  }
  return (
    <>
      {title}
      <View style={styles.middle}>{prayer}</View>
      {count}
      {hint}
    </>
  );
}

type StepPrayerProps = { readonly blocks: readonly DisplayBlock[]; readonly layout: RosaryLayout };

function StepPrayer({ blocks, layout: { inset, sizeRatio, prayerPadding } }: StepPrayerProps) {
  const { shape } = useAppTheme();
  return (
    <PrayerMetricsProvider columnWidth={shape.width - 2 * inset.x} marginIn={0} sizeRatio={sizeRatio}>
      <View style={{ paddingVertical: prayerPadding }}>
        {blocks.map((block) => (
          <PrayerBlockView key={block.id} block={block} />
        ))}
      </View>
    </PrayerMetricsProvider>
  );
}

const Hint = ({ gap, isShown }: { readonly gap: number; readonly isShown: boolean }) => (
  <AppText
    type="small"
    family={FONT.textItalic}
    tone="inkSoft"
    style={{ textAlign: 'center', marginTop: gap, opacity: isShown ? 1 : 0 }}
  >
    Touchez la page pour avancer.
  </AppText>
);

const styles = StyleSheet.create({
  middle: { marginVertical: 'auto' },
  headLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: SPACE[6] },
});
