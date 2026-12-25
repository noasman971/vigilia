import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusIfChosen, useNoteChosenPage } from '../../accessibility/chosen-page';
import { useSettings } from '../../preferences/settings-context';
import { preferences } from '../../preferences/store';
import { useReadingColumn, useTitleFit } from '../../reading/use-reading-column';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { ThreadDate, TitlePageDate } from '../../ui/date-button';
import { ColorLineRow, LabelledTitle, MemoryLines } from '../../ui/day-lines';
import { DoubleRule } from '../../ui/double-rule';
import { Touchable } from '../../ui/touchable';
import { resolvePageTitle } from '../../ui/title-size';
import { YearNotice } from '../../ui/year-notice';
import { useMassActions } from './mass-actions';
import type { MassChoice, MassHeading } from './mass-heading';
import { findPlaceInMass, formatMassKey } from './mass-place';
import { resolveHeaderTitle } from './mass-sizes';

/** Largeur du titre sur tablette, en corps. */
const TABLET_TITLE_EM = 13;

type HeadingProps = { readonly heading: MassHeading };

/** Tête de la page : une page de titre, ou, s'il y a plusieurs messes, un en-tête et le choix. */
export function MassHeadingView({ heading }: HeadingProps) {
  return heading.choices.length > 0 ? <ChoiceHeader heading={heading} /> : <TitlePage heading={heading} />;
}

function TitlePage({ heading }: HeadingProps) {
  const { shape } = useAppTheme();
  const titleSize = resolvePageTitle(shape, useTitleFit(heading.title));
  return (
    <View>
      <TitlePageDate date={heading.date} />
      <DoubleRule />
      <View style={styles.titlePage}>
        <AppText type="part" heading language="la" style={[styles.centered, titleSize]}>
          {heading.title}
        </AppText>
        <HeadingLines heading={heading} isCentered />
      </View>
      <DoubleRule isEnd />
    </View>
  );
}

function ChoiceHeader({ heading }: HeadingProps) {
  const { shape } = useAppTheme();
  const titleSize = resolveHeaderTitle(shape, useTitleFit(heading.title));
  const titleRef = useFocusIfChosen(formatMassKey(heading));
  return (
    <View style={styles.header}>
      <ThreadDate date={heading.date} type="ui" />
      <AppText
        ref={titleRef}
        type="mass"
        heading
        language="la"
        style={[
          styles.headerTitle,
          titleSize,
          shape.isTablet && { maxWidth: titleSize.fontSize * TABLET_TITLE_EM },
        ]}
      >
        {heading.title}
      </AppText>
      <View style={styles.headerLines}>
        <HeadingLines heading={heading} isCentered={false} />
      </View>
      <ChoiceList>
        {heading.choices.map((choice, index) => (
          <ChoiceButton key={choice.massNumber} date={heading.date} choice={choice} place={index + 1} />
        ))}
      </ChoiceList>
    </View>
  );
}

/** Couleur et classe, mémoires, préface : ce que cette messe a de particulier. */
function HeadingLines({ heading, isCentered }: HeadingProps & { readonly isCentered: boolean }) {
  const { colorLine, classNumber, prefaceTitle } = heading;
  return (
    <>
      {colorLine === null ? (
        <AppText
          type="ui"
          family={isCentered ? FONT.text : FONT.textMedium}
          style={isCentered && styles.centered}
        >
          Couleur non déterminée.
        </AppText>
      ) : (
        <ColorLineRow line={colorLine} classNumber={classNumber} isCentered={isCentered} />
      )}
      <MemoryLines
        titles={heading.commemorationTitles}
        untitledCount={heading.untitledCommemorationCount}
        tone={isCentered ? 'inkSoft' : 'ink'}
        isCentered={isCentered}
      />
      {prefaceTitle !== null && (
        <LabelledTitle label="Préface :" title={prefaceTitle} tone="inkSoft" isCentered={isCentered} />
      )}
      <YearNotice isVerified={heading.isVerifiedYear} isCentered={isCentered} />
    </>
  );
}

/** Messes du jour, posées comme les blocs d'Aujourd'hui : jusqu'au bord de l'écran, du côté de la main. */
function ChoiceList({ children }: { readonly children: ReactNode }) {
  const { margins } = useAppTheme();
  const { settings } = useSettings();
  const { paddingLeft, paddingRight } = useReadingColumn();
  const place =
    settings.hand === 'left'
      ? { marginLeft: -paddingLeft, marginRight: -margins.margin }
      : { marginLeft: -margins.margin, marginRight: -paddingRight };
  return (
    <View
      // Sans style visible, Android ôterait cette vue de l'écran, et le nom du groupe avec elle.
      collapsable={false}
      accessibilityRole="radiogroup"
      accessibilityLabel="Messes de ce jour"
      style={[styles.choices, place]}
    >
      {children}
    </View>
  );
}

type ChoiceButtonProps = {
  readonly date: string;
  readonly choice: MassChoice;
  /** Rang dans la liste, compté à partir de 1. */
  readonly place: number;
};

function ChoiceButton({ date, choice, place }: ChoiceButtonProps) {
  const { colors, margins, shape } = useAppTheme();
  const { settings } = useSettings();
  const { chooseMass } = useMassActions();
  const noteChosenPage = useNoteChosenPage();
  const { paddingLeft, paddingRight } = useReadingColumn();
  const { massNumber, title, form, isShown } = choice;
  const family = isShown ? FONT.textSemiBold : FONT.textMedium;
  const isLeftHand = settings.hand === 'left';
  const sides = isLeftHand
    ? { paddingLeft, paddingRight: margins.margin }
    : { paddingLeft: margins.margin, paddingRight };
  const choose = () => {
    // La messe déjà montrée ne change rien : le lecteur d'écran reste sur son bouton.
    const opensAtTop = findPlaceInMass(preferences, { date, massNumber }, new Date()) === null;
    if (!isShown && opensAtTop) noteChosenPage(formatMassKey({ date, massNumber }));
    chooseMass(massNumber);
  };
  return (
    <Touchable
      accessibilityRole="radio"
      accessibilityState={{ checked: isShown }}
      onPress={choose}
      style={[
        styles.choice,
        shape.isVeryNarrow && styles.stackedChoice,
        isLeftHand ? styles.roundRight : styles.roundLeft,
        sides,
        { backgroundColor: isShown ? colors.selected : colors.block },
      ]}
    >
      <AppText type="ui" family={family} numerals="lining">{`${place}.`}</AppText>
      <View style={!shape.isVeryNarrow && styles.choiceTitle}>
        <AppText type="ui" family={family} language="la">
          {title}
        </AppText>
        {form !== null && (
          <AppText type="small" tone={isShown ? 'ink' : 'inkSoft'} language="la">
            {form}
          </AppText>
        )}
      </View>
      {isShown && <AppText type="small">ici</AppText>}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  titlePage: { gap: SPACE[3], paddingVertical: SPACE[4] },
  header: { paddingTop: SPACE[7] },
  headerTitle: { marginTop: SPACE[1], marginBottom: SPACE[2] },
  headerLines: { gap: SPACE[1] },
  choices: { gap: SPACE[1], marginTop: SPACE[4] },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[2],
    paddingVertical: SPACE[2],
  },
  choiceTitle: { flex: 1 },
  // Très grand texte : le titre prend toute la largeur, son mot le plus long en a besoin.
  stackedChoice: { flexDirection: 'column', alignItems: 'stretch', gap: SPACE[1] },
  roundLeft: { borderTopLeftRadius: RADIUS.small, borderBottomLeftRadius: RADIUS.small },
  roundRight: { borderTopRightRadius: RADIUS.small, borderBottomRightRadius: RADIUS.small },
});
