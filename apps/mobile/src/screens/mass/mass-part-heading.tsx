import { StyleSheet, View } from 'react-native';
import { NATURE_WORDS, type DisplayBlockOf } from '../../prayer-text/display-blocks';
import { LegendText } from '../../prayer-text/legend-text';
import { PrayerBlock } from '../../prayer-text/prayer-block';
import { useReadingColumn } from '../../reading/use-reading-column';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { useMassActions } from './mass-actions';

/** Pastille rouge d'un titre, sur le fil. */
const DOT_SIZE = 11;

/** Titre d'une partie de la messe : sa pastille sur le fil, son nom, et dessous le nom latin et l'origine du texte. */
export function MassPartHeading({ block }: { readonly block: DisplayBlockOf<'partTitle'> }) {
  const { colors, shape } = useAppTheme();
  const { paddingLeft, threadX } = useReadingColumn();
  const { openSource } = useMassActions();
  const { title, titleLanguage, latinTitle, nature, signLegend, spoken } = block;
  const openPartSource = () => openSource(block.partId);
  const { lineHeight } = resolveTypeSize('part', shape.fontScale, shape.width);
  const dot = {
    left: threadX - paddingLeft - DOT_SIZE / 2,
    top: (lineHeight - DOT_SIZE) / 2,
    backgroundColor: colors.rubric,
    borderColor: colors.inkSoft,
  };
  return (
    <PrayerBlock
      {...{ spoken, language: titleLanguage }}
      isHeading
      onSource={openPartSource}
      style={styles.part}
    >
      <View style={[styles.dot, dot]} />
      {/* Garder le doigt sur le titre ouvre la source de la partie. */}
      <AppText type="part" language={titleLanguage} onLongPress={openPartSource}>
        {title}
      </AppText>
      <AppText type="small" family={FONT.text} tone="inkSoft">
        {latinTitle !== null && (
          <AppText type="small" family={FONT.text} tone="inkSoft" language="la">
            {latinTitle}
          </AppText>
        )}
        {/* « Allelúja. » a déjà son point. */}
        {latinTitle !== null && (latinTitle.endsWith('.') ? ' ' : ', ')}
        {NATURE_WORDS[nature]}
      </AppText>
      {signLegend !== null && <LegendText text={signLegend} style={styles.legend} />}
    </PrayerBlock>
  );
}

const styles = StyleSheet.create({
  part: { paddingTop: SPACE[7], paddingBottom: SPACE[3] },
  dot: {
    position: 'absolute',
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: RADIUS.round,
    borderWidth: STROKE.hair,
  },
  legend: { marginTop: SPACE[2], textAlign: 'left' },
});
