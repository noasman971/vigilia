import { StyleSheet, View } from 'react-native';
import { PrayerWords } from '../../companion/prayer-words';
import type { CompanionMystery, RosaryBeadStep } from '../../companion/texts';
import { DECADES, type MysterySeries } from '../../devotions/rosary-steps';
import { Engraving } from '../../gravures/engraving';
import type { FramePoint } from '../../gravures/place-in-frame';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { Fade } from '../../ui/fade';
import { selectMysteryPicture, SERIES_INKS } from './mystery-pictures';
import type { RosaryLayout } from './rosary-layout';
import { StepHead, type StepHeadProps } from './step-head';

/** Part de la gravure où elle commence à se fondre dans la page. */
const FADE_START = 0.6;
/** Dans un cadre plus plat que la gravure, son haut reste : les visages y sont. */
const PICTURE_FOCUS: FramePoint = [50, 0];

/** Vrai : la page a un passage ou une méditation à lire. */
export const hasMeditation = ({ passage, paragraphs }: CompanionMystery): boolean =>
  passage.length > 0 || paragraphs.length > 0;

/** Tout ce qui se lit d'un mystère, pour le lecteur d'écran. */
export const speakMeditation = ({ passage, reference, paragraphs }: CompanionMystery): string =>
  [...passage, reference, ...paragraphs].filter((text) => text !== '').join(' ');

type MysteryPageProps = {
  readonly step: RosaryBeadStep;
  readonly mystery: CompanionMystery;
  readonly series: MysterySeries;
  /** De 0 à 4. */
  readonly rank: number;
  readonly layout: RosaryLayout;
  readonly onAct: StepHeadProps['onAct'];
};

/** À chaque mystère : sa gravure, son nom, son fruit, le verset, puis la méditation. */
export function MysteryPage({ step, mystery, series, rank, layout, onAct }: MysteryPageProps) {
  const { name } = useAppTheme();
  const { isLandscape, meditationWidth } = layout;
  const isRead = hasMeditation(mystery);
  return (
    <View style={[styles.page, isLandscape && styles.beside]}>
      {name !== 'church' && <MysteryPicture series={series} rank={rank} layout={layout} />}
      <View style={[styles.words, isLandscape && styles.wordsBeside]}>
        <StepHead
          step={step}
          fruit={mystery.fruit}
          readLabel={isRead ? 'Lire la méditation' : undefined}
          onAct={onAct}
        />
        {isRead && <Meditation mystery={mystery} width={meditationWidth} />}
      </View>
    </View>
  );
}

function MysteryPicture({ series, rank, layout }: Pick<MysteryPageProps, 'series' | 'rank' | 'layout'>) {
  const { colors } = useAppTheme();
  const { ink } = useSectionGround(SERIES_INKS[series]);
  const { isLandscape, pictureWidth, pictureRatio } = layout;
  return (
    <View style={[{ width: pictureWidth }, !isLandscape && styles.above]}>
      <Engraving
        name={selectMysteryPicture(series, DECADES[rank] ?? 1)}
        ink={ink}
        ratio={pictureRatio}
        focus={PICTURE_FOCUS}
      />
      {!isLandscape && <Fade color={colors.background} from={FADE_START} style={styles.fade} />}
    </View>
  );
}

/** Le passage de l'Écriture, en italique le long d'un filet rouge, puis la méditation. */
export function Meditation({
  mystery,
  width,
}: {
  readonly mystery: CompanionMystery;
  readonly width: number;
}) {
  const { colors } = useAppTheme();
  const { passage, reference, paragraphs } = mystery;
  return (
    <View style={[styles.meditation, { width }]}>
      {passage.length > 0 && (
        <View style={[styles.passage, { borderColor: colors.rubric }]}>
          {passage.map((text, index) => (
            <PrayerWords key={index} text={text} isItalic />
          ))}
          {reference !== '' && (
            <AppText type="small" family={FONT.text} tone="inkSoft">
              {reference}
            </AppText>
          )}
        </View>
      )}
      {paragraphs.length > 0 && (
        <AppText type="ui" family={FONT.titleSemiBold} heading style={styles.meditationTitle}>
          Méditation
        </AppText>
      )}
      {paragraphs.map((text, index) => (
        <PrayerWords key={index} text={text} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1 },
  beside: { flexDirection: 'row' },
  above: { alignSelf: 'center' },
  // Un point plus bas : aucun liseré de papier sous la gravure.
  fade: { bottom: -1 },
  words: { paddingHorizontal: SPACE[5], paddingTop: SPACE[1], paddingBottom: SPACE[8] },
  wordsBeside: { flex: 1, justifyContent: 'center' },
  meditation: { alignSelf: 'center', gap: SPACE[3], paddingTop: SPACE[4] },
  passage: { gap: SPACE[2], borderLeftWidth: STROKE.medium, paddingLeft: SPACE[4], paddingBottom: 2 },
  meditationTitle: { paddingTop: SPACE[3] },
});
