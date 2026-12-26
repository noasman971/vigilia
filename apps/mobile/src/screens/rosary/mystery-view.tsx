import { StyleSheet, View } from 'react-native';
import type { Decade, MysterySeries } from '../../devotions/rosary-steps';
import { Engraving } from '../../gravures/engraving';
import type { FramePoint } from '../../gravures/place-in-frame';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { useSectionGround } from '../../theme/use-ground';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Fade } from '../../ui/fade';
import { MeditationView } from './meditation-view';
import { selectMysteryPicture, SERIES_INKS } from './mystery-pictures';
import type { RosaryLayout } from './rosary-layout';
import type { Meditation } from './rosary-text';
import { describeMystery, nameMystery } from './rosary-words';

/** Part de la gravure où elle commence à se fondre dans la page. */
const FADE_START = 0.6;
/** Dans un cadre plus plat que la gravure, son haut reste : les visages y sont. */
const PICTURE_FOCUS: FramePoint = [50, 0];

type MysteryViewProps = {
  readonly series: MysterySeries;
  readonly decade: Decade;
  /** `null` : l'app n'en a pas le texte. */
  readonly meditation: Meditation | null;
  readonly layout: RosaryLayout;
};

/** Page d'un mystère, avant les grains de sa dizaine : sa gravure, qui se fond dans la page, son nom, sa méditation. */
export function MysteryView({ series, decade, meditation, layout }: MysteryViewProps) {
  const { name } = useAppTheme();
  const { ink } = useSectionGround(SERIES_INKS[series]);
  const { isLandscape, pictureRatio, pictureWidth, meditationWidth } = layout;
  // « Église » : aucune image ; le nom seul se tient au milieu de la page.
  const hasPicture = name !== 'church';
  const isAlone = !hasPicture && meditation === null;
  return (
    <View style={[styles.page, isLandscape && styles.beside, isAlone && styles.alone]}>
      {hasPicture && (
        <View style={[{ width: pictureWidth }, !isLandscape && styles.above]}>
          <Engraving
            name={selectMysteryPicture(series, decade)}
            ink={ink}
            ratio={pictureRatio}
            focus={PICTURE_FOCUS}
          />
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
        {meditation !== null && <MeditationView meditation={meditation} width={meditationWidth} />}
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
  above: { alignSelf: 'center' },
  // Un point plus bas : aucun liseré de papier sous la gravure.
  fade: { bottom: -1 },
  words: { paddingHorizontal: SPACE[5], paddingTop: SPACE[2], paddingBottom: SPACE[8] },
  wordsBeside: { flex: 1, justifyContent: 'center' },
  centered: { textAlign: 'center' },
});
