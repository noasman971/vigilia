import { StyleSheet, View } from 'react-native';
import type { Decade, MysterySeries } from '../../devotions/rosary-steps';
import { Engraving } from '../../gravures/engraving';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { useSectionGround } from '../../theme/use-ground';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Fade } from '../../ui/fade';
import { selectMysteryPicture, SERIES_INKS } from './mystery-pictures';
import type { RosaryLayout } from './rosary-layout';
import { describeMystery, nameMystery } from './rosary-words';

/** Part de la gravure où elle commence à se fondre dans la page. */
const FADE_START = 0.6;

type MysteryViewProps = {
  readonly series: MysterySeries;
  readonly decade: Decade;
  readonly layout: RosaryLayout;
};

/** Page d'un mystère, avant les grains de sa dizaine : sa gravure, qui se fond dans la page, et son nom. */
export function MysteryView({ series, decade, layout }: MysteryViewProps) {
  const { name } = useAppTheme();
  const { ink } = useSectionGround(SERIES_INKS[series]);
  const { isLandscape, pictureRatio, pictureWidth } = layout;
  // « Église » : aucune image ; le nom se tient au milieu de la page.
  const hasPicture = name !== 'church';
  return (
    <View style={[styles.page, isLandscape && styles.beside, !hasPicture && styles.alone]}>
      {hasPicture && (
        <View style={{ width: pictureWidth }}>
          <Engraving name={selectMysteryPicture(series, decade)} ink={ink} ratio={pictureRatio} />
          {!isLandscape && <PictureFade />}
        </View>
      )}
      <View style={[styles.words, isLandscape && styles.wordsBeside]}>
        <AppText type="part" style={styles.centered}>
          {nameMystery(series, decade)}
        </AppText>
        <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.centered}>
          {describeMystery(series, decade)}
        </AppText>
      </View>
    </View>
  );
}

function PictureFade() {
  const { colors } = useAppTheme();
  return <Fade color={colors.background} from={FADE_START} style={styles.fade} />;
}

const styles = StyleSheet.create({
  page: { flexGrow: 1 },
  beside: { flexDirection: 'row' },
  alone: { justifyContent: 'center' },
  // Un point plus bas : aucun liseré de papier sous la gravure.
  fade: { bottom: -1 },
  words: { paddingHorizontal: SPACE[5], paddingTop: SPACE[2], paddingBottom: SPACE[6] },
  wordsBeside: { flex: 1, justifyContent: 'center' },
  centered: { textAlign: 'center' },
});
