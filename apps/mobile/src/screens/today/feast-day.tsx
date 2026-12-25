import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { fadeColor } from '../../light/lamp-color';
import { formatCelebrationLink } from '../../liturgy/celebration-name';
import { describeColorLines } from '../../liturgy/color-lines';
import type { DayView } from '../../liturgy/day-view';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { ColorDot } from '../../ui/color-dot';
import { TitlePageDate } from '../../ui/date-button';
import { ColorLineRow, formatColorLine, MemoryLines } from '../../ui/day-lines';
import { DoubleRule } from '../../ui/double-rule';
import { Touchable } from '../../ui/touchable';
import { MASS_FAILED_TEXT, YearNotice } from '../../ui/year-notice';
import { COMPLINE_ADDRESS, COMPLINE_NAME, useIsComplineNow } from './compline-link';
import { OpeningSection } from './opening-section';
import { describeMassCount, type TodayContent } from './today-content';
import {
  FEAST_COLUMN_WIDTH,
  isLowScreen,
  resolveFeastMargin,
  resolveFeastTitle,
  resolveMassButtonHeight,
} from './today-sizes';
import { TomorrowSheet } from './tomorrow-sheet';

/** Le bloc éclairé laisse passer un peu de la lueur de la lampe. */
const BUTTON_OPACITY = 0.72;
/** Blanc entre les deux traits du bouton. */
const INNER_FRAME = 3;
const ROW_HEIGHT = 52;

/** Dimanche ou fête : la page de titre du missel, sous la lampe. */
export function FeastDay({ content }: { readonly content: TodayContent }) {
  const { shape } = useAppTheme();
  const router = useRouter();
  const { day, celebration, shownMass, shownPlace } = content;
  const openMass = () => router.navigate({ pathname: '/messe', params: { date: day.date } });
  return (
    <View style={[styles.page, { paddingHorizontal: resolveFeastMargin(shape) }]}>
      <View style={styles.column}>
        <TitlePageDate date={day.date} />
        <DoubleRule />
        <TitleHead content={content} />
        <DoubleRule isEnd />
        {shownMass.status === 'ready' ? (
          <OpeningSection
            words={shownMass.words}
            celebration={celebration}
            place={shownPlace}
            onOpenMass={openMass}
          />
        ) : (
          <AppText type="ui" style={styles.failure}>
            {MASS_FAILED_TEXT}
          </AppText>
        )}
        <MassButton
          label={formatCelebrationLink(celebration)}
          detail={describeMassCount(day)}
          onPress={openMass}
        />
        <View style={{ marginTop: SPACE[isLowScreen(shape) ? 2 : 4] }}>
          <ComplineRow />
          <ContentsRow name="Chapelet" onPress={() => router.navigate('/chapelet')} />
          {content.tomorrow !== null && <TomorrowRow day={content.tomorrow} />}
        </View>
      </View>
    </View>
  );
}

function TitleHead({ content: { day, colorLines } }: { readonly content: TodayContent }) {
  const { shape } = useAppTheme();
  const { scale: density } = useWindowDimensions();
  const [mainLine, ...otherLines] = colorLines;
  const isLow = isLowScreen(shape);
  const titleSize = resolveFeastTitle(shape, { title: day.title, density });
  return (
    <View style={{ gap: SPACE[isLow ? 2 : 3], paddingVertical: SPACE[isLow ? 3 : 4] }}>
      <AppText type="part" heading language="la" style={[styles.centered, titleSize]}>
        {day.title}
      </AppText>
      {mainLine === undefined ? (
        <AppText type="ui" family={FONT.text} style={styles.centered}>
          Couleur non déterminée.
        </AppText>
      ) : (
        <ColorLineRow line={mainLine} classNumber={day.classNumber} isCentered />
      )}
      {otherLines.map((line) => (
        <ColorLineRow key={line.text} line={line} isCentered />
      ))}
      <MemoryLines
        titles={day.commemorationTitles}
        untitledCount={day.untitledCommemorationCount}
        tone="inkSoft"
        isCentered
      />
      <YearNotice isVerified={day.isVerifiedYear} isCentered />
    </View>
  );
}

type MassButtonProps = {
  readonly label: string;
  /** « trois messes ». */
  readonly detail: string | null;
  readonly onPress: () => void;
};

/** Bouton de la messe, dans le double cadre d'un titre de missel. */
function MassButton({ label, detail, onPress }: MassButtonProps) {
  const { colors, shape } = useAppTheme();
  const frame = {
    minHeight: resolveMassButtonHeight(shape),
    marginTop: SPACE[isLowScreen(shape) ? 3 : 4],
    borderColor: colors.ink,
    backgroundColor: fadeColor(colors.blockLit, BUTTON_OPACITY),
  };
  return (
    <Touchable onPress={onPress} style={[styles.massButton, frame]}>
      <View pointerEvents="none" style={[styles.innerFrame, { borderColor: colors.ink }]} />
      <AppText type="lead" family={FONT.titleMedium} style={styles.centered}>
        {label}
      </AppText>
      {detail !== null && (
        <AppText type="ui" family={FONT.text} style={styles.centered}>
          {detail}
        </AppText>
      )}
    </Touchable>
  );
}

type ContentsRowProps = {
  readonly name: string;
  readonly onPress: () => void;
  /** Nom entier du bouton, si la ligne en montre plus que son nom. */
  readonly spoken?: string;
  /** Écran bas : la suite à côté du nom, pas dessous. */
  readonly isInline?: boolean;
  readonly children?: ReactNode;
};

/** Ligne du sommaire. */
function ContentsRow({ name, onPress, spoken = name, isInline = false, children }: ContentsRowProps) {
  return (
    <Touchable accessibilityLabel={spoken} onPress={onPress} style={[styles.row, isInline && styles.inline]}>
      <AppText type="lead" family={FONT.titleSemiBold}>
        {name}
      </AppText>
      {children}
    </Touchable>
  );
}

function ComplineRow() {
  const { shape } = useAppTheme();
  const router = useRouter();
  const isNow = useIsComplineNow();
  return (
    <ContentsRow
      name={COMPLINE_NAME}
      spoken={isNow ? `${COMPLINE_NAME}, maintenant` : COMPLINE_NAME}
      isInline={!shape.isNarrow}
      onPress={() => router.navigate(COMPLINE_ADDRESS)}
    >
      {isNow && (
        <AppText type="ui" family={FONT.textItalic} tone="inkSoft">
          maintenant
        </AppText>
      )}
    </ContentsRow>
  );
}

function TomorrowRow({ day }: { readonly day: DayView }) {
  const { shape } = useAppTheme();
  const [isOpen, setOpen] = useState(false);
  const [line] = describeColorLines(day);
  const colorWords = line === undefined ? null : formatColorLine(line, day.classNumber);
  const spokenColor = colorWords === null ? '' : ` ${colorWords.spoken}.`;
  const isLow = isLowScreen(shape) && !shape.isNarrow;
  return (
    <>
      <ContentsRow
        name="Demain"
        spoken={`Demain : ${day.title}.${spokenColor}`}
        isInline={isLow}
        onPress={() => setOpen(true)}
      >
        <View style={[styles.tomorrow, isLow && styles.fill, shape.isVeryNarrow && styles.stacked]}>
          {line !== undefined && <ColorDot color={line.color} allowed={line.allowedColor} />}
          <View style={!shape.isVeryNarrow && styles.fill}>
            <AppText type="ui" family={FONT.text} language="la">
              {day.title}
            </AppText>
            {colorWords !== null && (
              <AppText type="small" family={FONT.text} tone="inkSoft" numerals="oldstyle">
                {colorWords.written}
              </AppText>
            )}
          </View>
        </View>
      </ContentsRow>
      <TomorrowSheet day={day} visible={isOpen} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: SPACE[4] },
  column: { width: '100%', maxWidth: FEAST_COLUMN_WIDTH, alignSelf: 'center' },
  centered: { textAlign: 'center' },
  failure: { marginTop: SPACE[5] },
  massButton: { paddingHorizontal: SPACE[4], paddingVertical: SPACE[2], borderWidth: STROKE.medium },
  innerFrame: {
    position: 'absolute',
    top: INNER_FRAME,
    right: INNER_FRAME,
    bottom: INNER_FRAME,
    left: INNER_FRAME,
    borderWidth: STROKE.hair,
  },
  row: { minHeight: ROW_HEIGHT, paddingVertical: SPACE[2] },
  inline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: SPACE[4] },
  tomorrow: { flexDirection: 'row', alignItems: 'center', gap: SPACE[3] },
  // Très grand texte : la pastille passe au-dessus, le mot le plus long a besoin de toute la largeur.
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: SPACE[1] },
  fill: { flex: 1 },
});
