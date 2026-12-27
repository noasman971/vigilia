import { useRouter } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useFocusIfChosen } from '../../accessibility/chosen-page';
import { findFeastGravure } from '../../gravures/choose-gravure';
import { Engraving } from '../../gravures/engraving';
import { useSettings } from '../../preferences/settings-context';
import { useReadingColumn } from '../../reading/use-reading-column';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { useDayGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { ColorDot } from '../../ui/color-dot';
import { LabelledTitle, MemoryLines } from '../../ui/day-lines';
import { formatLongDate } from '../../ui/liturgical-words';
import { PillButton } from '../../ui/pills';
import { resolveTitleSize } from '../../ui/title-size';
import { YearNotice } from '../../ui/year-notice';
import { MassChoiceList } from './mass-choice-list';
import { describeSheetLine, type MassHeading } from './mass-heading';
import { formatMassKey } from './mass-place';

const PICTURE_RATIO = 326 / 262;
/** Marge du feuillet sur un téléphone ; ailleurs, il ne dépasse pas cette largeur. */
const SHEET_MARGIN = SPACE[4];
const LARGEST_SHEET = 440;
/** Rayon du filet du dehors, blanc entre les deux filets, marge du dedans. */
const FRAME = { radius: 22, gap: STROKE.medium, padding: SPACE[3] } as const;

type HeadingProps = { readonly heading: MassHeading };

/** Place du feuillet : il sort de la colonne du texte, jusqu'aux marges de l'écran. */
function useSheetPlace() {
  const { shape } = useAppTheme();
  const { paddingLeft, paddingRight, columnWidth } = useReadingColumn();
  if (shape.isWide) {
    const width = Math.min(columnWidth, LARGEST_SHEET);
    return { width, style: { width, alignSelf: 'center' } } as const;
  }
  return {
    width: shape.width - 2 * SHEET_MARGIN,
    style: { marginLeft: SHEET_MARGIN - paddingLeft, marginRight: SHEET_MARGIN - paddingRight },
  };
}

/** Tête de la page : le feuillet de la messe, puis ce qu'elle a de particulier, sa date et les messes du jour. */
export function MassHeadingView({
  heading,
  isBare = false,
}: HeadingProps & {
  /** Vrai : ni mémoires, ni préface, ni date à changer sous le feuillet. */
  readonly isBare?: boolean;
}) {
  const { width, style } = useSheetPlace();
  return (
    <View style={style}>
      <Sheet heading={heading} width={width - 2 * (2 * STROKE.hair + FRAME.gap + FRAME.padding)} />
      {isBare ? <YearNotice isVerified={heading.isVerifiedYear} /> : <HeadingDetails heading={heading} />}
      {heading.choices.length > 0 && <MassChoiceList date={heading.date} choices={heading.choices} />}
    </View>
  );
}

/** Feuillet au double filet : gravure de la fête, titre latin, date, couleur, classe, Gloria et Credo. */
function Sheet({ heading, width }: HeadingProps & { readonly width: number }) {
  const { colors, shape } = useAppTheme();
  const { showEngravings } = useSettings().settings;
  const { ink } = useDayGround(heading.lampColor);
  const { scale: density } = useWindowDimensions();
  const titleRef = useFocusIfChosen(formatMassKey(heading));
  const title = resolveTitleSize('part', shape, { title: heading.title, columnWidth: width, density });
  const line = { borderColor: colors.ink };
  return (
    <View style={[styles.outerFrame, line]}>
      <View style={[styles.innerFrame, line]}>
        {showEngravings && (
          <Engraving
            name={findFeastGravure(heading.title) ?? 'calice'}
            ink={ink}
            ratio={PICTURE_RATIO}
            style={styles.picture}
          />
        )}
        <AppText ref={titleRef} type="part" heading language="la" style={title}>
          {heading.title}
        </AppText>
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {formatLongDate(heading.date)}
        </AppText>
        <ColorAndChants heading={heading} />
      </View>
    </View>
  );
}

/** « Rouge, 2ᵉ classe. Gloria, sans Credo. », la pastille contre la première ligne. */
function ColorAndChants({ heading }: HeadingProps) {
  const { shape } = useAppTheme();
  const { lineHeight } = resolveTypeSize('small', shape.fontScale, shape.width);
  const { colorLine } = heading;
  const { written, spoken } = describeSheetLine(heading);
  return (
    <View style={styles.colorLine}>
      {colorLine !== null && (
        <View style={[styles.dot, { height: lineHeight }]}>
          <ColorDot color={colorLine.color} allowed={colorLine.allowedColor} />
        </View>
      )}
      <AppText
        type="small"
        family={FONT.text}
        tone="inkSoft"
        numerals="lining"
        accessible
        accessibilityLabel={spoken}
        style={styles.words}
      >
        {written}
      </AppText>
    </View>
  );
}

/** Sous le feuillet, plus discret : mémoires, préface, et le calendrier pour changer de date. */
function HeadingDetails({ heading }: HeadingProps) {
  const router = useRouter();
  const { prefaceTitle } = heading;
  return (
    <View style={styles.details}>
      <MemoryLines
        type="small"
        tone="inkSoft"
        titles={heading.commemorationTitles}
        untitledCount={heading.untitledCommemorationCount}
      />
      {prefaceTitle !== null && (
        <LabelledTitle type="small" tone="inkSoft" label="Préface :" title={prefaceTitle} />
      )}
      <YearNotice isVerified={heading.isVerifiedYear} />
      <PillButton
        label="Changer de date"
        icon="calendar"
        accessibilityLabel="Changer de date, ouvrir le calendrier"
        onPress={() => router.navigate('/calendrier')}
        style={styles.dateButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  outerFrame: { padding: FRAME.gap, borderWidth: STROKE.hair, borderRadius: FRAME.radius },
  innerFrame: {
    gap: SPACE[1],
    padding: FRAME.padding,
    borderWidth: STROKE.hair,
    borderRadius: FRAME.radius - FRAME.gap - STROKE.hair,
  },
  picture: { marginBottom: SPACE[2], borderRadius: RADIUS.medium },
  colorLine: { flexDirection: 'row', gap: SPACE[2], marginTop: SPACE[1] },
  dot: { justifyContent: 'center' },
  words: { flexGrow: 1, flexShrink: 1 },
  details: { gap: SPACE[1], paddingHorizontal: SPACE[1], paddingTop: SPACE[3] },
  dateButton: { alignSelf: 'flex-start', marginTop: SPACE[2], paddingHorizontal: SPACE[4] },
});
