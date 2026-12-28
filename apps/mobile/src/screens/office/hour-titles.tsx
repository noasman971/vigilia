/** Titres dans le texte d'une heure : une partie, avec sa pastille sur le fil ; un psaume, un cantique, une leçon. */
import { StyleSheet, View } from 'react-native';
import type { DisplayBlockOf } from '../../prayer-text/display-blocks';
import { LegendText } from '../../prayer-text/legend-text';
import { PrayerBlock } from '../../prayer-text/prayer-block';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { selectTitleFamily } from '../../prayer-text/title-family';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { useHourActions } from './hour-actions';
import { TitleDot } from './title-dot';

/** Titre d'une partie, et dessous son étiquette latine. */
export function HourPartTitle({ block }: { readonly block: DisplayBlockOf<'partTitle'> }) {
  const { shape } = useAppTheme();
  const { openSource } = useHourActions();
  const { title, titleLanguage, latinTitle, signLegend, spoken } = block;
  const openPartSource = () => openSource(block.partId);
  const { lineHeight } = resolveTypeSize('part', shape.fontScale, shape.width);
  return (
    <PrayerBlock
      {...{ spoken, language: titleLanguage }}
      isHeading
      onSource={openPartSource}
      style={styles.part}
    >
      <View>
        <TitleDot lineHeight={lineHeight} />
        {/* Garder le doigt sur le titre ouvre la source de la partie. */}
        <AppText
          type="part"
          family={selectTitleFamily(title)}
          language={titleLanguage}
          onLongPress={openPartSource}
        >
          {title}
        </AppText>
      </View>
      {latinTitle !== null && <LatinTitle title={latinTitle} />}
      {signLegend !== null && <LegendText text={signLegend} style={styles.legend} />}
    </PrayerBlock>
  );
}

/** Corps du titre d'un psaume, en part du corps du texte prié. */
const TEXT_TITLE = { ratio: 0.82, leading: 1.3 } as const;

/** Titre d'un psaume, d'un cantique, d'une leçon : il suit la taille du texte. */
export function HourTextTitle({ block }: { readonly block: DisplayBlockOf<'heading'> }) {
  const { size, width } = usePrayerMetrics();
  const { text, latinTitle, spoken, spaceBefore } = block;
  const language = block.language ?? 'la';
  const fontSize = size * TEXT_TITLE.ratio;
  const height = { fontSize, lineHeight: fontSize * TEXT_TITLE.leading };
  return (
    <PrayerBlock
      spoken={spoken}
      language={language}
      isHeading
      style={{ marginTop: spaceBefore * size, width }}
    >
      <AppText type="label" family={selectTitleFamily(text)} language={language} style={height}>
        {text}
      </AppText>
      {latinTitle !== undefined && <LatinTitle title={latinTitle} />}
    </PrayerBlock>
  );
}

const LatinTitle = ({ title }: { readonly title: string }) => (
  <AppText type="small" family={FONT.text} tone="inkSoft" language="la">
    {title}
  </AppText>
);

const styles = StyleSheet.create({
  part: { paddingTop: SPACE[7], paddingBottom: SPACE[3] },
  legend: { marginTop: SPACE[2], textAlign: 'left' },
});
